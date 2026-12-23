"""Tracked links, reported orders and the campaign report. Formulas: app.reports and docs/logic/campaign-report.md."""

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app import reports
from app.auth import ClientMe, Db
from app.models import Campaign, Conversion, Creator, Deal, LinkClick, ReportShare, TrackingLink
from app.views import IST, client_ip

router = APIRouter(tags=["campaign tracking"])
SPENT = ("agreed", "posted", "done")  # Deals whose fee is committed.


class In(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class LinkIn(In):
    deal_id: str
    destination: Annotated[str, Field(max_length=1000)]


class OrderIn(In):
    code: str
    order_ref: Annotated[str, Field(min_length=1, max_length=100)]
    value: Annotated[int, Field(ge=0, le=100_000_000)]
    occurred_at: datetime
    returned: bool = False


class ShareIn(In):
    days: Annotated[int, Field(ge=1, le=90)] = 14


def _campaign(db: Db, client_id: str, campaign_id: str) -> Campaign:
    c = db.get(Campaign, campaign_id)
    if not c or c.client_id != client_id:
        raise HTTPException(404, "This campaign doesn't exist.")
    return c


@router.post("/campaigns/{campaign_id}/links")
def make_link(campaign_id: str, body: LinkIn, me: ClientMe, db: Db, request: Request):
    """One link per creator in the campaign. Setting it again changes where it goes; the short code stays."""
    _, client = me
    _campaign(db, client.id, campaign_id)
    deal = db.get(Deal, body.deal_id)
    if not deal or deal.campaign_id != campaign_id or deal.client_id != client.id:
        raise HTTPException(404, "This creator isn't in the campaign.")
    if not reports.safe_destination(body.destination):
        raise HTTPException(422, "Use a full web address starting with https:// or http://.")
    link = db.scalar(select(TrackingLink).where(TrackingLink.deal_id == deal.id))
    if link:
        link.destination = body.destination.strip()
    else:
        link = TrackingLink(code=secrets.token_urlsafe(6), deal_id=deal.id, campaign_id=campaign_id, client_id=client.id, destination=body.destination.strip())
        db.add(link)
    db.commit()
    return {"code": link.code, "url": f"{str(request.base_url).rstrip('/')}/r/{link.code}", "destination": link.destination}


@router.get("/r/{code}", include_in_schema=False)
def follow(code: str, db: Db, request: Request):
    """A 302 to the brand's page with our UTM tags. Bots are counted apart; the IP is used for today's visitor hash and dropped."""
    link = db.get(TrackingLink, code)
    if not link:
        raise HTTPException(404, "This link doesn't exist.")
    agent = request.headers.get("user-agent", "")[:400]
    creator = db.scalar(select(Creator.handle).join(Deal, Deal.creator_id == Creator.id).where(Deal.id == link.deal_id)) or ""
    db.add(LinkClick(code=code, visitor=reports.visitor(os.environ.get("BLIND_INDEX_KEY", "dev"), datetime.now(IST).date(), client_ip(request), agent),
                     is_bot=bool(reports.BOT.search(agent)) or not agent, device=reports.device(agent)))
    db.commit()
    return RedirectResponse(reports.with_utm(link.destination, link.campaign_id, creator), status_code=302)


@router.post("/campaigns/{campaign_id}/orders", status_code=204)
def add_order(campaign_id: str, body: OrderIn, me: ClientMe, db: Db):
    """An order the brand saw come through a creator's link. The same order sent twice is kept once."""
    _, client = me
    _campaign(db, client.id, campaign_id)
    link = db.get(TrackingLink, body.code)
    if not link or link.campaign_id != campaign_id:
        raise HTTPException(404, "This link isn't in the campaign.")
    existing = db.scalar(select(Conversion).where(Conversion.code == body.code, Conversion.order_ref == body.order_ref))
    if existing:
        existing.value, existing.occurred_at, existing.is_returned = body.value, body.occurred_at, body.returned
    else:
        db.add(Conversion(code=body.code, order_ref=body.order_ref, value=body.value, occurred_at=body.occurred_at, is_returned=body.returned))
    try:
        db.commit()
    except IntegrityError:  # Sent twice at once.
        db.rollback()


def build_report(db: Db, c: Campaign) -> dict:
    deals = db.execute(select(Deal, Creator).join(Creator, Creator.id == Deal.creator_id).where(Deal.campaign_id == c.id, Deal.status.in_(SPENT))).all()
    links = {x.deal_id: x for x in db.scalars(select(TrackingLink).where(TrackingLink.campaign_id == c.id))}
    codes = [x.code for x in links.values()]
    clicks = dict(db.execute(select(LinkClick.code, func.count()).where(LinkClick.code.in_(codes), LinkClick.is_bot.is_(False)).group_by(LinkClick.code)).all()) if codes else {}
    unique = dict(db.execute(select(LinkClick.code, func.count(func.distinct(func.concat(LinkClick.visitor, func.date(LinkClick.at))))).where(
        LinkClick.code.in_(codes), LinkClick.is_bot.is_(False)).group_by(LinkClick.code)).all()) if codes else {}
    orders = list(db.scalars(select(Conversion).where(Conversion.code.in_(codes)))) if codes else []
    rows, all_posts, by_day = [], [], {}
    for d, cr in deals:
        # Delivered posts, matched to the creator's latest public numbers, read daily while the campaign is live.
        public = {p.get("url"): p for p in (cr.page or {}).get("posts", [])}
        posts = [{"url": u, "video": (public.get(u) or {}).get("views") is not None, **{k: (public.get(u) or {}).get(k) for k in ("views", "likes", "comments")}} for u in d.post_urls]
        all_posts += posts
        code = links.get(d.id).code if d.id in links else None
        mine = [{"value": o.value, "returned": o.is_returned} for o in orders if o.code == code]
        for o in orders:
            if o.code == code and not o.is_returned:
                by_day[o.occurred_at.astimezone(IST).date().isoformat()] = by_day.get(o.occurred_at.astimezone(IST).date().isoformat(), 0) + o.value
        rows.append({"dealId": d.id, "creator": {"id": cr.id, "name": cr.name, "handle": f"@{cr.handle}", "followers": cr.followers}, "status": d.status,
                     "fee": d.price, "postsAgreed": max(1, len(c.deliverables or [])), "postsDelivered": len(d.post_urls),
                     "link": code and {"code": code, "destination": links[d.id].destination}, "clicks": clicks.get(code, 0), "visitors": unique.get(code, 0),
                     **reports.summary(d.price, posts, mine)})
    spend = sum(d.price for d, _ in deals)
    total = reports.summary(spend, all_posts, [{"value": o.value, "returned": o.is_returned} for o in orders])
    return {"campaign": {"id": c.id, "title": c.title}, "total": {**total, "clicks": sum(clicks.values()), "visitors": sum(unique.values())},
            "creators": sorted(rows, key=lambda r: -(r["views"] or 0)), "ordersByDay": sorted(by_day.items()),
            "readAt": datetime.now(timezone.utc).isoformat()}


@router.get("/campaigns/{campaign_id}/report")
def report(campaign_id: str, me: ClientMe, db: Db):
    _, client = me
    return build_report(db, _campaign(db, client.id, campaign_id))


@router.post("/campaigns/{campaign_id}/report/share")
def share(campaign_id: str, body: ShareIn, me: ClientMe, db: Db):
    """A read-only link that stops working after the chosen days. Only its hash is stored."""
    _, client = me
    _campaign(db, client.id, campaign_id)
    token = secrets.token_urlsafe(24)
    expires = datetime.now(timezone.utc) + timedelta(days=body.days)
    db.add(ReportShare(token_hash=hashlib.sha256(token.encode()).hexdigest(), campaign_id=campaign_id, client_id=client.id, expires_at=expires))
    db.commit()
    return {"token": token, "expiresAt": expires.isoformat()}


@router.get("/shared/reports/{token}")
def shared_report(token: str, db: Db):
    s = db.get(ReportShare, hashlib.sha256(token.encode()).hexdigest())
    if not s or s.expires_at < datetime.now(timezone.utc):
        raise HTTPException(404, "This report link has expired or doesn't exist.")
    out = build_report(db, db.get(Campaign, s.campaign_id))
    for r in out["creators"]:
        r["link"] = r["dealId"] = None  # The brand's own destinations stay private.
    return out
