"""One creator inbox across linked channels. The login determines which conversations are accessible."""

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import load_only

from app.auth import CurrentProfile, Db
from app.deals import allowed
from app.models import Campaign, Client, Creator, CreatorAccount, Deal, DealMessage
from app.routers.inbox import activity_summary, message_page, unread_condition
from app.views import ms

router = APIRouter(prefix="/creator/inbox", tags=["creator inbox"])


def _owned(profile):
    if profile.role != "creator":
        raise HTTPException(403, "Sign in as a creator to see brand messages.")
    return Deal.creator_id.in_(select(CreatorAccount.creator_id).where(
        CreatorAccount.uid == profile.uid, CreatorAccount.creator_id.is_not(None)))


def _threads(profile):
    return (select(Deal, Client.company, Client.type, Creator.platform, Campaign.title, Campaign.pay,
                   Campaign.commission, Campaign.deliverables, Campaign.go_live)
            .options(load_only(Deal.id, Deal.campaign_id, Deal.status, Deal.turn, Deal.price, Deal.agreed_at,
                               Deal.paid_at, Deal.report, Deal.creator_seen_at))
            .join(Client, Client.id == Deal.client_id)
            .join(Creator, Creator.id == Deal.creator_id)
            .join(Campaign, and_(Campaign.id == Deal.campaign_id, Campaign.client_id == Deal.client_id))
            .where(_owned(profile)))


def _info(row):
    d, company, kind, platform, title, pay, commission, deliverables, deadline = row
    return {
        "id": d.id, "brand": {"name": company, "type": kind}, "platform": platform,
        "campaign": {"id": d.campaign_id, "title": title, "pay": pay, "commission": commission,
                     "deliverables": deliverables, "goLive": deadline},
        "price": d.price, "status": d.status, "turn": d.turn, "acceptedAt": ms(d.agreed_at),
        "acceptedBy": d.turn if d.agreed_at else None, "canMessage": "message" in allowed(d, "creator", pay),
    }


@router.get("/activity")
def activity(profile: CurrentProfile, db: Db, active: str = ""):
    return activity_summary(db, _owned(profile), Deal.creator_seen_at, active)


@router.get("/unread")
def unread(profile: CurrentProfile, db: Db):
    return {"count": db.scalar(select(func.count()).select_from(Deal).where(_owned(profile), unread_condition("creator")))}


@router.get("")
def inbox(profile: CurrentProfile, db: Db, q: Annotated[str, Query(max_length=100)] = "",
          view: Literal["all", "unread", "review", "waiting", "accepted", "closed"] = "all",
          channel: Literal["instagram", "youtube", "all"] = "all",
          before: int | None = Query(default=None, gt=0), limit: int = Query(default=30, ge=1, le=50)):
    latest = select(func.max(DealMessage.id)).where(DealMessage.deal_id == Deal.id).correlate(Deal).scalar_subquery()
    new = unread_condition("creator")
    stmt = _threads(profile).join(DealMessage, DealMessage.id == latest).add_columns(DealMessage, new)
    if before:
        stmt = stmt.where(DealMessage.id < before)
    if channel != "all":
        stmt = stmt.where(Creator.platform == channel)
    if term := q.strip():
        stmt = stmt.where(or_(Client.company.icontains(term, autoescape=True), Campaign.title.icontains(term, autoescape=True)))
    if view != "all":
        stmt = stmt.where({
            "unread": new,
            "review": and_(Deal.status == "offered", Deal.turn == "creator"),
            "waiting": and_(Deal.status == "offered", Deal.turn == "brand"),
            "accepted": Deal.status.in_(("agreed", "posted", "done")),
            "closed": Deal.status.in_(("declined", "cancelled", "done")),
        }[view])
    rows = db.execute(stmt.order_by(DealMessage.id.desc()).limit(limit + 1)).all()
    items = [{**_info(fields), "lastId": m.id, "by": m.by, "at": ms(m.at), "unread": unseen,
              "preview": (m.text or m.event or "")[:160]} for *fields, m, unseen in rows[:limit]]
    return {"items": items, "next": items[-1]["lastId"] if len(rows) > limit else None}


@router.get("/{deal_id}")
def thread(deal_id: str, profile: CurrentProfile, db: Db, before: int | None = Query(default=None, gt=0)):
    row = db.execute(_threads(profile).where(Deal.id == deal_id)).one_or_none()
    if not row:
        raise HTTPException(404, "Conversation unavailable.")
    return {**_info(row), **message_page(db, row[0], "creator", before)}

