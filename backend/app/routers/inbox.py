"""The client inbox is a view of existing deals. One private thread per creator and campaign."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import Field, StringConstraints
from sqlalchemy import and_, func, or_, select, update

from sqlalchemy.orm import load_only

from app import classify
from app.auth import ClientMe, Db
from app.contacts import CLIENT_FIELDS, masked
from app.creator_input import In
from app.deals import allowed
from app.models import Campaign, Creator, Deal, DealMessage
from app.public_contacts import hide
from app.routers.creators import access_ids, owners, unique_ids
from app.routers.deals import _say
from app.rules import hide_name
from app.views import log, ms

router = APIRouter(prefix="/inbox", tags=["client inbox"])


# Only select public fields and the campaign label. Never fetch full profiles or decrypt contacts for the list.
def _threads(client_id: str):
    return (select(Deal, Creator.name, Creator.handle, Creator.page["avatar"].astext, Campaign.title, Campaign.pay,
                   Campaign.commission, Deal.creator_id.in_(access_ids(client_id)))
            .options(load_only(Deal.id, Deal.creator_id, Deal.campaign_id, Deal.price, Deal.turn, Deal.status,
                               Deal.paid_at, Deal.report, Deal.agreed_at, Deal.brand_seen_at))
            .join(Creator, Creator.id == Deal.creator_id)
            .join(Campaign, and_(Campaign.id == Deal.campaign_id, Campaign.client_id == client_id))
            .where(Deal.client_id == client_id))


def _info(row) -> dict:
    d, name, handle, avatar, title, pay, commission, unlocked = row
    return {
        "id": d.id, "creator": {"id": d.creator_id, "name": hide(name), "handle": f"@{handle}" if handle else "", "avatar": avatar},
        "campaign": {"id": d.campaign_id, "title": title, "pay": pay, "commission": commission},
        "status": d.status, "turn": d.turn, "price": d.price, "unlocked": unlocked,
        "canMessage": unlocked and "message" in allowed(d, "brand", pay),
        "acceptedBy": d.turn if d.agreed_at else None, "acceptedAt": ms(d.agreed_at),
    }


def unread_condition(side: Literal["creator", "brand"] = "brand"):
    seen = Deal.brand_seen_at if side == "brand" else Deal.creator_seen_at
    return (select(DealMessage.id).where(DealMessage.deal_id == Deal.id, DealMessage.by != side,
            or_(seen.is_(None), DealMessage.at > seen)).correlate(Deal).exists())


@router.get("/activity")
def activity(me: ClientMe, db: Db, active: str = ""):
    """Poll one small row instead of downloading every loaded page of messages on each tick."""
    return activity_summary(db, Deal.client_id == me[1].id, Deal.brand_seen_at, active)


def activity_summary(db: Db, scope, seen, active: str):
    count, latest, opened, current = db.execute(
        select(func.count(), func.max(Deal.updated_at), func.max(seen),
               func.max(Deal.updated_at).filter(Deal.id == active)).where(scope)
    ).one()
    return {"count": count, "latest": latest, "opened": opened, "current": current}


@router.get("/unread")
def unread(me: ClientMe, db: Db):
    return {"count": db.scalar(select(func.count()).select_from(Deal).where(Deal.client_id == me[1].id, unread_condition()))}


@router.get("")
def inbox(me: ClientMe, db: Db, q: Annotated[str, Query(max_length=100)] = "", campaign: str = "",
          view: Literal["all", "unread", "review", "waiting", "accepted", "closed"] = "all",
          before: int | None = Query(default=None, gt=0), limit: int = Query(default=30, ge=1, le=50)):
    # Sort by the latest message ID, including offer events. The cursor is stable if a newer thread arrives.
    latest = (select(func.max(DealMessage.id)).where(DealMessage.deal_id == Deal.id).correlate(Deal).scalar_subquery())
    stmt = _threads(me[1].id).join(DealMessage, DealMessage.id == latest).add_columns(DealMessage, unread_condition())
    if before:
        stmt = stmt.where(DealMessage.id < before)
    if campaign:
        stmt = stmt.where(Deal.campaign_id == campaign)
    if term := q.strip().lstrip("@"):
        stmt = stmt.where(or_(*(column.icontains(term, autoescape=True) for column in (Creator.name, Creator.handle, Campaign.title))))
    if view != "all":
        stmt = stmt.where({
            "unread": unread_condition(),
            "review": or_(and_(Deal.status == "offered", Deal.turn == "brand"), Deal.status == "posted"),
            "waiting": and_(Deal.status == "offered", Deal.turn == "creator"),
            "accepted": Deal.status.in_(("agreed", "posted", "done")),
            "closed": Deal.status.in_(("declined", "cancelled", "done")),
        }[view])
    rows = db.execute(stmt.order_by(DealMessage.id.desc()).limit(limit + 1)).all()
    contacts = masked(db, [row[0].creator_id for row in rows[:limit] if row[7]])
    items = []
    for *fields, msg, new in rows[:limit]:
        info = _info(fields)
        preview = msg.text or msg.event or ""
        if not info["unlocked"] and msg.by == "creator":
            preview = msg.event or "New message"
        kinds = contacts.get(info["creator"]["id"], {})
        items.append({**info, "unread": new, "lastId": msg.id, "by": msg.by, "at": ms(msg.at),
                      "preview": preview[:160], "hasEmail": any(k in kinds for k in CLIENT_FIELDS["email"])})
    return {"items": items, "next": items[-1]["lastId"] if len(rows) > limit else None}


@router.get("/{deal_id}")
def thread(deal_id: str, me: ClientMe, db: Db, before: int | None = Query(default=None, gt=0)):
    row = db.execute(_threads(me[1].id).where(Deal.id == deal_id)).one_or_none()
    if not row:
        raise HTTPException(404, "Conversation unavailable.")
    info = _info(row)
    creator = db.get(Creator, row[0].creator_id, options=[load_only(Creator.name, Creator.handle)]) if not info["unlocked"] else None
    return {**info, **message_page(db, row[0], "brand", before, creator)}


def message_page(db: Db, deal: Deal, side: Literal["brand", "creator"], before: int | None, creator: Creator | None = None):
    """Only pass a creator for locked client views, where identifying details must be redacted."""
    stmt = select(DealMessage).where(DealMessage.deal_id == deal.id)
    if before:
        stmt = stmt.where(DealMessage.id < before)
    rows = list(db.scalars(stmt.order_by(DealMessage.id.desc()).limit(51)))
    messages = [{"id": m.id, "by": m.by, "at": ms(m.at), "event": m.event,
                 "text": hide_name(classify.redact(m.text), creator) if creator and m.by == "creator" else m.text}
                for m in reversed(rows[:50])]
    seen = Deal.brand_seen_at if side == "brand" else Deal.creator_seen_at
    last_read = getattr(deal, seen.key)
    if not before and rows and (not last_read or last_read < rows[0].at):
        # A reply arriving after this page was selected must stay unread.
        db.execute(update(Deal).where(Deal.id == deal.id, or_(seen.is_(None), seen < rows[0].at)).values({seen: rows[0].at}))
        db.commit()
    return {"messages": messages, "next": messages[0]["id"] if len(rows) > 50 else None}


class Recipient(In):
    id: str = Field(min_length=1, max_length=40)
    last_id: int = Field(gt=0)


class FollowUp(In):
    recipients: list[Recipient] = Field(min_length=1, max_length=50)
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


@router.post("/send")
def follow_up(body: FollowUp, me: ClientMe, db: Db, request: Request):
    """One private message per reviewed conversation. No implicit credit purchase or status change."""
    client = me[1]
    if client.status != "active":
        raise HTTPException(403, "Your account must be active to send a follow-up.")
    versions = {r.id: r.last_id for r in body.recipients}
    deals = list(db.scalars(select(Deal).where(Deal.client_id == client.id, Deal.id.in_(versions)).order_by(Deal.id).with_for_update()))
    if len(deals) != len(body.recipients):
        raise HTTPException(409, "Check the selected conversations. Nothing was sent.")
    ids = [d.creator_id for d in deals]
    if len({d.campaign_id for d in deals}) > 1 or len(unique_ids(ids, owners(db, ids))) != len(ids):
        raise HTTPException(409, "Choose one campaign and just one conversation per creator.")
    opened = set(db.scalars(select(Creator.id).where(Creator.id.in_(ids), Creator.id.in_(access_ids(client.id)))))
    if any(d.creator_id not in opened for d in deals):
        raise HTTPException(402, "Unlock each creator first. No messages were sent.")
    latest = dict(db.execute(select(DealMessage.deal_id, func.max(DealMessage.id)).where(
        DealMessage.deal_id.in_(versions)).group_by(DealMessage.deal_id)).all())
    campaign = db.get(Campaign, deals[0].campaign_id)
    if latest != versions or any("message" not in allowed(d, "brand", campaign.pay) for d in deals):
        raise HTTPException(409, "A conversation changed. Review the latest messages before sending again.")
    for d in deals:
        _say(db, d, "brand", body.text)
    log(db, client.company, "client", "Campaign messages sent", f"{len(deals)} conversations in {campaign.title}", request)
    db.commit()
    return {"sent": len(deals)}

