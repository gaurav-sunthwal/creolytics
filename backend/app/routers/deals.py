"""Campaigns and deals: brands and creators finding each other and working together. Design: docs/creator-portal.md.

One set of deal routes serves both sides. The side comes from the login, never from the request.
"""

import re
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, StringConstraints, model_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app import classify, whatsapp
from app.auth import AdminMe, ClientMe, CreatorMe, CurrentProfile, Db, load_settings
from app.creator_input import In
from app.deals import NEEDS_TEXT, OPEN, OTHER, STEPS, allowed, has_contact, mismatch, pay_text, result, rupees, terms
from app.models import Campaign, Client, Creator, CreatorAccount, Deal, DealMessage, Member, Profile, Unlock
from app.routers.creators import _shown, charge, joined_creators, access_ids, has_access, owners, unique_ids
from app.rules import for_client, hide_name
from app.views import IST, alert, log, ms

router = APIRouter(tags=["campaigns and deals"])
OPEN_CAMPAIGNS = 20  # A brand at once.
APPLY_PER_DAY = 20
Line = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Rupees = Annotated[int, Field(ge=1, le=100_000_000)]


def _today() -> date:
    return datetime.now(IST).date()


def _id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


# Campaigns ------------------------------------------------------------------------------------------------------------


class CampaignIn(In):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=100)]
    brief: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=3000)]
    product_url: str = Field(default="", max_length=500, pattern=r"^(https?://\S+)?$")
    deliverables: dict[Literal["reel", "story", "post"], Annotated[int, Field(ge=1, le=20)]] = Field(min_length=1)
    pay: Literal["paid", "barter", "commission"]
    commission: int | None = Field(default=None, ge=1, le=90)
    budget_min: Rupees | None = None
    budget_max: Rupees | None = None
    categories: list[Line] = Field(default=[], max_length=10)
    cities: list[Line] = Field(default=[], max_length=20)
    languages: list[Line] = Field(default=[], max_length=12)
    min_followers: int | None = Field(default=None, ge=0)
    max_followers: int | None = Field(default=None, ge=0)
    apply_by: date
    go_live: date | None = None
    status: Literal["open", "private"]

    @model_validator(mode="after")
    def makes_sense(self):
        if self.pay != "commission":
            self.commission = None
        elif not self.commission or not self.product_url:
            raise ValueError("A share of sales needs a percentage and a product link.")
        if self.pay != "paid":
            self.budget_min = self.budget_max = None
        elif not self.budget_max:
            raise ValueError("Say what you can pay one creator.")
        if self.budget_min and self.budget_max and self.budget_min > self.budget_max:
            raise ValueError("The lowest budget is above the highest.")
        if self.min_followers and self.max_followers and self.min_followers > self.max_followers:
            raise ValueError("The follower range is the wrong way round.")
        return self


def _check(body: CampaignIn) -> None:
    """The rules a person can get wrong, with messages for them. CampaignIn's own errors only stop a broken client."""
    if has_contact(f"{body.title}\n{body.brief}"):
        raise HTTPException(422, "Leave out emails, phone numbers and links. The product link has its own box, and you can message creators once they apply.")
    if body.apply_by < _today():
        raise HTTPException(422, "Pick today or a later date as the last day to apply.")
    if body.go_live and body.go_live < body.apply_by:
        raise HTTPException(422, "The posting date is before the last day to apply.")


def _campaign(c: Campaign) -> dict:
    return {
        "id": c.id, "title": c.title, "brief": c.brief, "productUrl": c.product_url, "deliverables": c.deliverables, "pay": c.pay, "commission": c.commission, "budgetMin": c.budget_min, "budgetMax": c.budget_max,
        "categories": c.categories, "cities": c.cities, "languages": c.languages, "minFollowers": c.min_followers, "maxFollowers": c.max_followers, "applyBy": c.apply_by.isoformat(),
        "goLive": c.go_live and c.go_live.isoformat(), "status": "ended" if c.status == "open" and c.apply_by < _today() else c.status, "closedReason": c.closed_reason, "createdAt": ms(c.created_at),
    }


def _own_campaign(db: Db, client: Client, campaign_id: str) -> Campaign:
    c = db.get(Campaign, campaign_id)
    if not c or c.client_id != client.id:
        raise HTTPException(404, "This campaign doesn't exist.")
    return c


def _may_post(db: Db, client: Client) -> None:
    """Creators' time is worth protecting: only a brand in good standing that can pay for at least one creator reaches them all."""
    if client.status != "active":
        raise HTTPException(403, "Your account is under review, so you can't post campaigns right now.")
    if client.credits < 1:
        raise HTTPException(402, "You need at least 1 credit to post an open campaign. Top up, or make it private.")
    if db.scalar(select(func.count()).select_from(Campaign).where(Campaign.client_id == client.id, Campaign.status == "open", Campaign.apply_by >= _today())) >= OPEN_CAMPAIGNS:
        raise HTTPException(409, f"You can have {OPEN_CAMPAIGNS} open campaigns at once. Close one first.")


@router.get("/campaigns")
def campaigns(me: ClientMe, db: Db):
    rows = list(db.scalars(select(Campaign).where(Campaign.client_id == me[1].id).order_by(Campaign.created_at.desc())))
    counts: dict[str, dict[str, int]] = {}
    for cid, status, n in db.execute(select(Deal.campaign_id, Deal.status, func.count()).where(Deal.client_id == me[1].id).group_by(Deal.campaign_id, Deal.status)):
        counts.setdefault(cid, {})[status] = n
    waiting = dict(db.execute(select(Deal.campaign_id, func.count()).where(Deal.client_id == me[1].id, Deal.status == "offered", Deal.turn == "brand").group_by(Deal.campaign_id)).all())
    return [{**_campaign(c), "deals": counts.get(c.id, {}), "waiting": waiting.get(c.id, 0)} for c in rows]


@router.post("/campaigns")
def create(body: CampaignIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    _check(body)
    if body.status == "open":
        _may_post(db, client)
    elif client.status != "active":
        raise HTTPException(403, "Your account is under review, so you can't make campaigns right now.")
    c = Campaign(id=_id("cmp"), client_id=client.id, **body.model_dump())
    db.add(c)
    if c.status == "open":
        whatsapp.campaign_opened(db, c, client)
    log(db, client.company, "client", "Campaign created", f"{c.title} ({c.status})", request)
    db.commit()
    return _campaign(c)


@router.put("/campaigns/{campaign_id}")
def change(campaign_id: str, body: CampaignIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    c = _own_campaign(db, client, campaign_id)
    if c.closed_reason:
        raise HTTPException(409, "Our team closed this campaign, so it can't be changed.")
    _check(body)
    # People agreed to these, so they can't change under them.
    fixed = body.deliverables != c.deliverables or body.pay != c.pay or body.commission != c.commission
    if fixed and db.scalar(select(Deal.id).where(Deal.campaign_id == c.id, Deal.status.in_((*OPEN, "done"))).limit(1)):
        raise HTTPException(409, "Creators have already answered this campaign, so what to post and how you pay can't change. Make a new campaign instead.")
    if opens := body.status == "open" and not (c.status == "open" and c.apply_by >= _today()):
        _may_post(db, client)
    for k, v in body.model_dump().items():
        setattr(c, k, v)
    if opens:
        whatsapp.campaign_opened(db, c, client)
    log(db, client.company, "client", "Campaign changed", c.title, request)
    db.commit()
    return _campaign(c)


@router.post("/campaigns/{campaign_id}/close", status_code=204)
def close(campaign_id: str, me: ClientMe, db: Db, request: Request):
    c = _own_campaign(db, me[1], campaign_id)
    c.status = "closed"
    log(db, me[1].company, "client", "Campaign closed", c.title, request)
    db.commit()


class OfferIn(In):
    creator_id: str = Field(max_length=40)
    price: int = Field(default=0, ge=0, le=100_000_000)
    note: str = Field(default="", max_length=2000)


def _price(c: Campaign, price: int) -> int:
    if c.pay != "paid":
        return 0
    if price < 1:
        raise HTTPException(422, "Type the price for everything in this campaign, in rupees.")
    return price


def _start(db: Db, c: Campaign, creator: Creator, side: str, price: int, note: str) -> Deal:
    if db.scalar(select(Deal.id).where(Deal.campaign_id == c.id, Deal.creator_id == creator.id)):
        raise HTTPException(409, "You already have a deal in this campaign. Open it to carry on." if side == "creator" else "This creator is already in this campaign. Open their deal to carry on.")
    d = Deal(id=_id("dl"), campaign_id=c.id, client_id=c.client_id, creator_id=creator.id, started_by=side, status="offered", turn=OTHER[side], price=price)
    db.add(d)
    db.flush()
    what = pay_text(c, price)
    _say(db, d, side, note, f"Offered {what}" if side == "brand" else f"Applied for {what}")
    return d


def _say(db: Db, d: Deal, side: str, text: str = "", event: str | None = None) -> None:
    now = datetime.now(timezone.utc)
    whatsapp.deal_moved(db, d, side, event)
    db.add(DealMessage(deal_id=d.id, by=side, event=event, text=text.strip(), at=now))
    d.updated_at = now
    setattr(d, f"{side}_seen_at", now)


def _unlocked(db: Db, client: Client, creator: Creator, request: Request, by: Profile) -> None:
    """One credit, the first time this brand deals with this creator."""
    if not has_access(db, client.id, creator.id):
        charge(db, client, creator, request, by)


def _commit(db: Db, message: str) -> None:
    try:
        db.commit()
    except IntegrityError:  # The same click twice, or the creator was unlocked in another tab. Nothing was charged.
        db.rollback()
        raise HTTPException(409, message)


@router.post("/campaigns/{campaign_id}/offers")
def offer(campaign_id: str, body: OfferIn, me: ClientMe, db: Db, request: Request):
    profile, client = me
    c = _own_campaign(db, client, campaign_id)
    if client.status != "active":
        raise HTTPException(403, "Your account is under review, so you can't send offers right now.")
    if c.status == "closed":
        raise HTTPException(409, "This campaign is closed.")
    creator = db.get(Creator, body.creator_id)
    if not creator or creator.status != "live" or not db.scalar(joined_creators([creator.id])):
        raise HTTPException(409, "This creator doesn't take offers here. Unlock them and write to them yourself.")
    d = _start(db, c, creator, "brand", _price(c, body.price), body.note)
    _unlocked(db, client, creator, request, profile)
    log(db, client.company, "client", "Offer sent", f"@{creator.handle} in {c.title}", request)
    _commit(db, "This offer was already sent.")
    return {"id": d.id}


BULK = 200  # Creators listed, and offers in one go.


@router.get("/campaigns/{campaign_id}/matches")
def matches(campaign_id: str, me: ClientMe, db: Db):
    """Creators who take offers here, fit the campaign and aren't in it yet. For a share of sales, the ones open to that come first."""
    _, client = me
    c = _own_campaign(db, client, campaign_id)
    asked = select(Deal.creator_id).where(Deal.campaign_id == c.id)
    # shortcut: every joined creator is read and checked here. Move the fit rules into SQL when thousands have joined.
    rows = [x for x in db.scalars(select(Creator).where(Creator.status == "live", Creator.id.in_(joined_creators([])), Creator.id.not_in(asked)).order_by(Creator.quality_score.desc().nulls_last(), Creator.id)) if not mismatch(c, x)]
    share = lambda x: "performance" in (x.payment_types or []) and "paymentTypes" not in (x.estimated or [])  # noqa: E731  Their own answer, not our guess.
    if c.pay == "commission":
        rows.sort(key=lambda x: not share(x))
    ids = [x.id for x in rows]
    keep = set(unique_ids(ids, owners(db, ids)))
    rows = [x for x in rows if x.id in keep]
    opened = set(db.scalars(access_ids(client.id)))
    return [{"creator": for_client(x, None, x.id in opened, joined=True), "share": share(x)} for x in rows[:BULK]]


class BulkIn(In):
    creator_ids: list[Annotated[str, StringConstraints(max_length=40)]] = Field(min_length=1, max_length=BULK)
    price: int = Field(default=0, ge=0, le=100_000_000)
    note: str = Field(default="", max_length=2000)


@router.post("/campaigns/{campaign_id}/offers/bulk")
def offer_many(campaign_id: str, body: BulkIn, me: ClientMe, db: Db, request: Request):
    """The same offer to many. All of them go, or none does: nobody should have to work out who was charged for."""
    profile, client = me
    c = _own_campaign(db, client, campaign_id)
    if client.status != "active":
        raise HTTPException(403, "Your account is under review, so you can't send offers right now.")
    if c.status == "closed":
        raise HTTPException(409, "This campaign is closed.")
    price = _price(c, body.price)
    ids = set(body.creator_ids)
    asked = select(Deal.creator_id).where(Deal.campaign_id == c.id)
    creators = list(db.scalars(select(Creator).where(Creator.id.in_(ids), Creator.status == "live", Creator.id.in_(joined_creators(list(ids))), Creator.id.not_in(asked))))
    if not creators:
        raise HTTPException(409, "These creators already have your offer, or don't take offers any more.")
    opened = set(db.scalars(select(Creator.id).where(Creator.id.in_(ids), Creator.id.in_(access_ids(client.id)))))
    keep = set(unique_ids([x.id for x in sorted(creators, key=lambda x: x.platform)], owners(db, ids)))
    creators = [x for x in creators if x.id in keep]
    cost = len(keep - opened)
    if cost > client.credits:
        raise HTTPException(402, f"This needs {cost} credits and you have {client.credits}. Pick fewer creators or top up.")
    hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    used = db.scalar(select(func.count()).select_from(Unlock).where(Unlock.client_id == client.id, Unlock.via == "single", Unlock.at >= hour_ago))
    if cost and used + cost > (limit := load_settings(db)["blockPerHour"]):
        raise HTTPException(403, f"You can open {limit} new creators an hour, and you have {max(0, limit - used)} left. Pick fewer, or send the rest later.")
    for creator in creators:
        _start(db, c, creator, "brand", price, body.note)
        _unlocked(db, client, creator, request, profile)
    log(db, client.company, "client", "Offers sent", f"{len(creators)} creators in {c.title}", request)
    _commit(db, "One of these creators just got an offer in another tab. Nothing was sent. Try again.")
    return {"sent": len(creators), "skipped": len(ids) - len(creators)}


# The creator's side of campaigns ----------------------------------------------------------------------------------------


def _my_creator(db: Db, account: CreatorAccount) -> Creator:
    c = account.creator_id and db.get(Creator, account.creator_id)
    if not c or c.status != "live":
        raise HTTPException(409, "Publish your profile first. Brands can only work with creators they can see.")
    return c


@router.get("/creator/campaigns")
def leads(me: CreatorMe, db: Db):
    """Open campaigns this creator fits, the one closing first at the top."""
    mine = db.get(Creator, me[1].creator_id) if me[1].creator_id else None
    if not mine or mine.status != "live":
        return []
    asked = set(db.scalars(select(Deal.campaign_id).where(Deal.creator_id == mine.id)))
    rows = db.execute(
        select(Campaign, Client).join(Client, Client.id == Campaign.client_id)
        .where(Campaign.status == "open", Campaign.apply_by >= _today(), Client.status == "active").order_by(Campaign.apply_by, Campaign.created_at.desc())
    )
    return [{**_campaign(c), "brand": {"name": b.company, "type": b.type}} for c, b in rows if c.id not in asked and not mismatch(c, mine)]


class ApplyIn(In):
    price: int = Field(default=0, ge=0, le=100_000_000)
    note: str = Field(default="", max_length=2000)


@router.post("/creator/campaigns/{campaign_id}/apply")
def apply_to(campaign_id: str, body: ApplyIn, me: CreatorMe, db: Db, request: Request):
    creator = _my_creator(db, me[1])
    c = db.get(Campaign, campaign_id)
    if not c or c.status != "open" or c.apply_by < _today() or db.get(Client, c.client_id).status != "active":
        raise HTTPException(409, "This campaign has closed.")
    if why := mismatch(c, creator):
        raise HTTPException(409, why)
    day = datetime.now(timezone.utc) - timedelta(days=1)
    if db.scalar(select(func.count()).select_from(Deal).where(Deal.creator_id == creator.id, Deal.started_by == "creator", Deal.created_at >= day)) >= APPLY_PER_DAY:
        raise HTTPException(429, f"You can apply to {APPLY_PER_DAY} campaigns a day. Try again tomorrow.")
    d = _start(db, c, creator, "creator", _price(c, body.price), body.note)
    log(db, f"@{creator.handle}", "creator", "Applied to a campaign", c.title, request)
    _commit(db, "You already applied to this campaign.")
    return {"id": d.id}


# Deals ------------------------------------------------------------------------------------------------------------------


def _side(db: Db, profile: Profile) -> tuple[str, list[str]]:
    """("brand", [client id]) or ("creator", [their record on each platform])."""
    if profile.role == "client" and profile.client_id:
        return "brand", [profile.client_id]
    if profile.role == "creator" and (ids := list(db.scalars(select(CreatorAccount.creator_id).where(CreatorAccount.uid == profile.uid, CreatorAccount.creator_id.is_not(None))))):
        return "creator", ids
    raise HTTPException(403, "Only brands and creators have deals.")


def _unread(db: Db, side: str, ids: list[str]) -> set[str]:
    seen = getattr(Deal, f"{side}_seen_at")
    return set(db.scalars(
        select(DealMessage.deal_id).join(Deal, Deal.id == DealMessage.deal_id)
        .where(DealMessage.deal_id.in_(ids), DealMessage.by == OTHER[side], (seen.is_(None)) | (DealMessage.at > seen)).distinct()
    )) if ids else set()


def _brief(d: Deal, c: Campaign, side: str) -> dict:
    return {
        "id": d.id, "status": d.status, "turn": d.turn, "startedBy": d.started_by, "price": d.price, "createdAt": ms(d.created_at), "updatedAt": ms(d.updated_at),
        "agreedAt": ms(d.agreed_at), "doneAt": ms(d.done_at), "paidAt": ms(d.paid_at), "reported": bool(d.report), "can": allowed(d, side, c.pay), "sales": d.sales,
    }


@router.get("/deals")
def deals(profile: CurrentProfile, db: Db, campaign: str | None = None):
    side, me = _side(db, profile)
    q = select(Deal, Campaign, Client, Creator).join(Campaign, Campaign.id == Deal.campaign_id).join(Client, Client.id == Deal.client_id).join(Creator, Creator.id == Deal.creator_id)
    q = q.where((Deal.client_id if side == "brand" else Deal.creator_id).in_(me))
    # shortcut: the newest 200. Add paging when a brand passes that.
    rows = db.execute((q.where(Deal.campaign_id == campaign) if campaign else q).order_by(Deal.updated_at.desc()).limit(200)).all()
    new = _unread(db, side, [d.id for d, *_ in rows])
    opened = set(db.scalars(access_ids(me[0]))) if side == "brand" else set()
    out = []
    for d, c, b, cr in rows:
        # No contacts in the list, so none are decrypted for it.
        other = {"creator": for_client(cr, None, cr.id in opened, joined=True)} if side == "brand" else {"brand": {"name": b.company, "type": b.type}, "platform": cr.platform}
        out.append({**_brief(d, c, side), **other, "campaign": {"id": c.id, "title": c.title, "pay": c.pay, "commission": c.commission, "deliverables": c.deliverables, "goLive": c.go_live and c.go_live.isoformat(), "budgetMin": c.budget_min, "budgetMax": c.budget_max}, "unread": d.id in new})
    return out


def _deal(db: Db, side: str, me: list[str], deal_id: str, lock: bool = False) -> Deal:
    d = db.get(Deal, deal_id, with_for_update=lock)
    if not d or (d.client_id if side == "brand" else d.creator_id) not in me:
        raise HTTPException(404, "This deal doesn't exist.")
    return d


@router.get("/deals/{deal_id}")
def deal(deal_id: str, profile: CurrentProfile, db: Db, summary: bool = False):
    side, me = _side(db, profile)
    d = _deal(db, side, me, deal_id)
    c, client, creator = db.get(Campaign, d.campaign_id), db.get(Client, d.client_id), db.get(Creator, d.creator_id)
    messages = [] if summary else list(db.scalars(select(DealMessage).where(DealMessage.deal_id == d.id).order_by(DealMessage.id)))
    out = {**_brief(d, c, side), "campaign": _campaign(c), "posts": [result(u, creator) for u in d.post_urls]}
    hide = False
    if side == "brand":
        shown = _shown(db, client.id, [creator])[0]
        hide = not shown.unlocked
        out |= {"creator": shown, "cost": int(hide)}
        if hide:  # Writing to them starts with the credit, like everything that names them.
            out["can"] = [a for a in out["can"] if a != "message"]
    else:
        owner = db.scalar(select(Member).where(Member.client_id == client.id, Member.role == "Owner")) if d.agreed_at else None
        out["brand"] = {"name": client.company, "type": client.type, "contact": {"name": owner.name, "email": owner.email} if owner else None}
        out["platform"] = creator.platform  # The channel the work goes on, as in the list.
    clean = lambda m: hide_name(classify.redact(m.text), creator) if hide and m.by == "creator" else m.text  # noqa: E731
    agreement = d.terms or (terms(d, c, client, creator) if d.status == "offered" else None)
    if agreement and hide:
        agreement = agreement | {"creator": "The creator", "handle": None}
    out["agreement"] = agreement
    out["messages"] = [{"id": m.id, "by": m.by, "event": m.event, "text": clean(m), "at": ms(m.at)} for m in messages]
    if not summary:
        setattr(d, f"{side}_seen_at", datetime.now(timezone.utc))
        db.commit()
    return out


class MoveIn(In):
    action: Literal[tuple(STEPS)]  # type: ignore[valid-type]
    text: str = Field(default="", max_length=2000)
    price: int = Field(default=0, ge=0, le=100_000_000)
    urls: list[Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]] = Field(default=[], max_length=20)


POST = {
    "instagram": (re.compile(r"^https://(?:www\.)?instagram\.com/(?:[\w.]+/)?(?:p|reel|reels|tv|stories)/[\w./-]+(?:\?\S*)?$", re.I), "https://www.instagram.com/"),
    "youtube": (re.compile(r"^https://(?:(?:www\.|m\.)?youtube\.com/(?:watch\?v=|shorts/|live/)|youtu\.be/)[\w-]{6,}\S*$", re.I), "https://www.youtube.com/"),
}
ASKS = {"message": "Type a message first.", "changes": "Say what needs to change.", "report": "Say what went wrong.", "cancel": "Say why you're cancelling. The other side sees it."}
EVENTS = {"accept": "Accepted", "decline": "Declined", "withdraw": "Took it back", "cancel": "Cancelled", "posted": "Sent the post", "changes": "Asked for changes", "approve": "Approved the work", "paid": "Confirmed the payment arrived"}


@router.post("/deals/{deal_id}", status_code=204)
def move(deal_id: str, body: MoveIn, profile: CurrentProfile, db: Db, request: Request):
    side, me = _side(db, profile)
    d = _deal(db, side, me, deal_id, lock=True)  # Both sides can press a button at once. The second one sees the first one's result.
    c, client, creator = db.get(Campaign, d.campaign_id), db.get(Client, d.client_id), db.get(Creator, d.creator_id)
    if body.action not in allowed(d, side, c.pay):
        raise HTTPException(409, "This deal has moved on. Refresh to see where it is.")
    if body.action in NEEDS_TEXT and not body.text.strip():
        raise HTTPException(422, ASKS[body.action])
    if side == "brand" and client.status == "suspended":
        raise HTTPException(403, "Your account is suspended. Contact support to restore it.")
    if side == "brand" and body.action in ("accept", "counter"):
        _unlocked(db, client, creator, request, profile)
    elif side == "brand" and body.action == "message" and not has_access(db, client.id, creator.id):
        raise HTTPException(402, "Accept or offer another price first. That uses 1 credit and opens their full profile.")

    now = datetime.now(timezone.utc)
    event = EVENTS.get(body.action)
    if body.action == "counter":
        d.price, d.turn = _price(c, body.price), OTHER[side]
        event = f"Asked for {rupees(d.price)}" if side == "creator" else f"Offered {rupees(d.price)}"
    elif body.action == "accept":
        d.agreed_at = now
        event = "Accepted" if c.pay == "barter" else f"Accepted {pay_text(c, d.price)}"
        d.terms = terms(d, c, client, creator)
    elif body.action == "sales":
        if body.price < 1:
            raise HTTPException(422, "Type the total sales so far, in rupees.")
        d.sales, d.price = body.price, max(1, (body.price * c.commission + 50) // 100)
        event = f"Reported sales of {rupees(d.sales)}, so {rupees(d.price)} for the creator"
    elif body.action == "posted":
        pattern, start = POST[creator.platform]
        if not body.urls or not all(pattern.match(u) for u in body.urls):
            raise HTTPException(422, f"Paste the full link of each post, starting with {start}")
        d.post_urls = list(dict.fromkeys(body.urls))
    elif body.action == "approve":
        d.done_at = now
    elif body.action == "paid":
        d.paid_at = now
    who = client.company if side == "brand" else f"@{creator.handle}"
    if body.action == "report":  # Goes to our team only. The other side isn't told.
        d.report = {"by": side, "text": body.text.strip(), "at": ms(now)}
        alert(db, "Problem in a deal", f"{who} in {c.title}: {body.text.strip()[:300]}", request=request)
    else:
        _say(db, d, side, body.text, event)
        d.status = STEPS[body.action][2] or d.status
    if event:
        log(db, who, profile.role, f"Deal: {event.split(' ₹')[0].lower()}", f"{c.title}, {client.company} and @{creator.handle}", request)
    _commit(db, "This creator was just unlocked in another tab. Try again.")


def end_all(db: Db, creator: Creator, why: str) -> None:
    """Cancels everything still open for a creator who left."""
    for d in db.scalars(select(Deal).where(Deal.creator_id == creator.id, Deal.status.in_(OPEN)).with_for_update()):
        _say(db, d, "creator", why, "Cancelled")
        d.status = "cancelled"


# Admin ------------------------------------------------------------------------------------------------------------------


@router.get("/admin/collaborations")
def overview(_: AdminMe, db: Db):
    """Who joined, what brands are asking for, and every deal someone reported."""
    joined = db.execute(
        select(CreatorAccount, Profile, Creator).join(Profile, Profile.uid == CreatorAccount.uid).outerjoin(Creator, Creator.id == CreatorAccount.creator_id)
        .order_by(CreatorAccount.created_at.desc()).limit(200)
    )
    counts = dict(db.execute(select(Deal.campaign_id, func.count()).group_by(Deal.campaign_id)).all())
    posted = db.execute(select(Campaign, Client.company).join(Client, Client.id == Campaign.client_id).order_by(Campaign.created_at.desc()).limit(200))
    reported = db.execute(
        select(Deal, Campaign.title, Client.company, Creator.handle).join(Campaign, Campaign.id == Deal.campaign_id).join(Client, Client.id == Deal.client_id).join(Creator, Creator.id == Deal.creator_id)
        .where(Deal.report.is_not(None)).order_by(Deal.updated_at.desc()).limit(100)
    )
    return {
        "deals": dict(db.execute(select(Deal.status, func.count()).group_by(Deal.status)).all()),
        "creators": [{
            "uid": a.uid, "platform": a.platform, "name": (c and c.name) or p.name or "", "handle": a.handle, "email": p.email, "followers": c and c.followers, "proof": a.proof, "listing": "hidden" if a.paused_at else c.status if c else None,
            "problem": a.problem, "joinedAt": ms(a.created_at), "suspended": p.status == "suspended",
        } for a, p, c in joined],
        "campaigns": [{**_campaign(c), "company": company, "total": counts.get(c.id, 0)} for c, company in posted],
        "reports": [{"id": d.id, "campaign": title, "company": company, "handle": handle, "status": d.status, **d.report} for d, title, company, handle in reported],
    }


class ReasonIn(In):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


@router.post("/admin/campaigns/{campaign_id}/close", status_code=204)
def admin_close(campaign_id: str, body: ReasonIn, me: AdminMe, db: Db, request: Request):
    if not (c := db.get(Campaign, campaign_id)):
        raise HTTPException(404, "This campaign doesn't exist.")
    c.status, c.closed_reason = "closed", body.reason
    log(db, me.name or "Admin", "admin", "Campaign closed", f"{c.title}: {body.reason}", request)
    db.commit()


@router.get("/admin/deals/{deal_id}/messages")
def admin_messages(deal_id: str, me: AdminMe, db: Db, request: Request):
    """For settling a report. Reading a private conversation is logged."""
    d = db.get(Deal, deal_id)
    if not d or not d.report:
        raise HTTPException(404, "This deal has no report.")
    log(db, me.name or "Admin", "admin", "Deal messages read", deal_id, request)
    rows = [{"id": m.id, "by": m.by, "event": m.event, "text": m.text, "at": ms(m.at)} for m in db.scalars(select(DealMessage).where(DealMessage.deal_id == d.id).order_by(DealMessage.id))]
    db.commit()
    return rows


class SettleIn(In):
    note: str = Field(default="", max_length=300)


@router.post("/admin/deals/{deal_id}/settle", status_code=204)
def settle(deal_id: str, body: SettleIn, me: AdminMe, db: Db, request: Request):
    d = db.get(Deal, deal_id)
    if not d or not d.report:
        raise HTTPException(409, "Someone else already settled this report.")
    log(db, me.name or "Admin", "admin", "Deal report settled", f"{deal_id}: {d.report['text'][:200]} {body.note}".strip(), request)
    d.report = None
    db.commit()


class SuspendIn(In):
    suspended: bool


@router.post("/admin/creator-accounts/{uid}/status", status_code=204)
def suspend(uid: str, body: SuspendIn, me: AdminMe, db: Db, request: Request):
    """Stops the login. Their listing stays; hide it from the Creators page if it should go too."""
    if not db.scalar(select(CreatorAccount.uid).where(CreatorAccount.uid == uid).limit(1)):
        raise HTTPException(404, "This creator login doesn't exist.")
    p = db.get(Profile, uid)
    p.status = "suspended" if body.suspended else "active"
    log(db, me.name or "Admin", "admin", "Creator login suspended" if body.suspended else "Creator login restored", p.email or uid, request)
    db.commit()
