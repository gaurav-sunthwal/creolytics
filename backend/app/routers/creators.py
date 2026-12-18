import math
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import and_, case, func, literal, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import current_client, load_settings, require
from app.db import get_db
from app.models import AuditEvent, Client, Creator, CreatorAccount, CreatorContact, ListRequest, Profile, SearchEvent, Shortlist, Unlock
from app.contacts import CLIENT_FIELDS, decrypt_contacts, masked, sellable
from app.public_contacts import hide
from app.rules import benchmark, for_client, unlock_blocker
from app.schemas import ContactValue, CreatorDetail, CreatorPage, Dashboard, UnlockedCreator, UnlockResult
from app.views import client_ip

router = APIRouter(prefix="/creators", tags=["creators"])
Db = Annotated[Session, Depends(get_db)]
Me = Annotated[tuple[Profile, Client], Depends(current_client)]


class Filters(BaseModel):
    """The discovery checklist. No free-text search: the launch plan dropped it."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    category: str = ""
    city: str = ""
    tier: str = ""
    language: str = ""
    gender: str = ""
    min_followers: int | None = None
    max_followers: int | None = None
    min_views: int | None = None
    min_engagement: float | None = None
    max_fake: float | None = None
    min_quality: int | None = None
    min_price: int | None = None
    max_price: int | None = None
    rising: bool = False
    recent: bool = False
    clear: bool = False
    joined: bool = False
    sort: Literal["relevance", "followers", "engagement", "quality", "price", "newest"] = "relevance"
    page: int = Field(1, ge=1)
    page_size: int = Field(24, ge=1, le=100)


def _where(f: Filters):
    # A null number never passes a filter on it: SQL comparisons with NULL are false.
    c = Creator
    conds = [c.status == "live"]
    if f.joined:
        conds.append(joined_creators([]).where(CreatorAccount.creator_id == c.id).exists())
    for value, col in [(f.category, c.category), (f.city, c.city), (f.tier, c.tier), (f.gender, c.gender)]:
        if value:
            conds.append(col == value)
    if f.language:
        conds.append(c.languages.contains([f.language]))
    for value, cond in [
        (f.min_followers, lambda v: c.followers >= v), (f.max_followers, lambda v: c.followers <= v),
        (f.min_views, lambda v: c.avg_reel_views >= v), (f.min_engagement, lambda v: c.engagement_rate >= v),
        (f.max_fake, lambda v: c.fake_follower_pct <= v), (f.min_quality, lambda v: c.quality_score >= v),
        (f.min_price, lambda v: c.rate_per_reel >= v), (f.max_price, lambda v: and_(c.rate_per_reel <= v, c.rate_per_reel > 0)),  # 0 means no rate yet.
    ]:
        if value is not None:
            conds.append(cond(value))
    if f.rising:
        conds.append(c.is_rising)
    if f.clear:
        conds.append(c.metrics["audience"].astext == "clear")
    if f.recent:
        conds.append(c.last_verified_at >= datetime.now(timezone.utc) - timedelta(days=30))
    return and_(*conds)


def joined_creators(ids: list[str]):
    """Creators who run their own profile here and take offers. Pass ids to look only among those."""
    q = select(CreatorAccount.creator_id).join(Profile, Profile.uid == CreatorAccount.uid)
    q = q.where(CreatorAccount.creator_id.is_not(None), CreatorAccount.paused_at.is_(None), Profile.status == "active")
    return q.where(CreatorAccount.creator_id.in_(ids)) if ids else q


c = Creator
SORTS = {
    # Good records first, with a nudge for recently checked and rising creators. No score counts as average (60).
    "relevance": (func.coalesce(c.quality_score, 60) + func.extract("epoch", c.last_verified_at) / 86400 / 4 + case((c.is_rising, 6), else_=0)).desc(),
    "followers": c.followers.desc(),
    "engagement": c.engagement_rate.desc().nulls_last(),
    "quality": c.quality_score.desc().nulls_last(),
    "price": func.nullif(c.rate_per_reel, 0).asc().nulls_last(),
    "newest": c.added_at.desc(),
}


def _shown(db: Session, client_id: str, creators: list[Creator]):
    """Masks a batch of creators for this client. Contact values never come this way: see reveal_contact."""
    ids = [x.id for x in creators]
    unlocked = set(db.scalars(select(Unlock.creator_id).where(Unlock.client_id == client_id, Unlock.creator_id.in_(ids))))
    notes = dict(db.execute(select(CreatorContact.creator_id, CreatorContact.notes).where(CreatorContact.creator_id.in_(unlocked))).all()) if unlocked else {}
    contacts = masked(db, unlocked)
    joined = set(db.scalars(joined_creators(ids))) if ids else set()
    return [for_client(x, contacts.get(x.id), x.id in unlocked, notes.get(x.id), joined=x.id in joined) for x in creators]


@router.get("", response_model=CreatorPage)
def search(f: Annotated[Filters, Query()], me: Me, db: Db):
    _, client = me
    require(db, "Search creators", "client")
    where = _where(f)
    total = db.scalar(select(func.count()).select_from(Creator).where(where))
    rows = list(db.scalars(select(Creator).where(where).order_by(SORTS[f.sort], Creator.id).offset((f.page - 1) * f.page_size).limit(f.page_size)))
    if f.page == 1:  # Counts a search once, not once per page.
        used = f.model_dump(exclude={"sort", "page", "page_size"}, exclude_defaults=True)
        db.add(SearchEvent(client_id=client.id, filters=used, results=total))
        db.commit()
    return CreatorPage(total=total, items=_shown(db, client.id, rows))


@router.get("/categories", response_model=list[str])
def categories(_: Me, db: Db):
    """The categories that have live creators, for the filter."""
    return db.scalars(select(Creator.category).where(Creator.status == "live", Creator.category != "").distinct().order_by(Creator.category)).all()


@router.get("/unlocked", response_model=list[UnlockedCreator])
def unlocked(me: Me, db: Db):
    _, client = me
    rows = db.execute(select(Unlock, Creator).join(Creator, Creator.id == Unlock.creator_id).where(Unlock.client_id == client.id).order_by(Unlock.at.desc())).all()
    shown = _shown(db, client.id, [c for _, c in rows])
    return [UnlockedCreator(**s.model_dump(), unlocked_at=u.at, via=u.via) for s, (u, _) in zip(shown, rows)]


@router.get("/dashboard", response_model=Dashboard)
def dashboard(me: Me, db: Db):
    _, client = me
    now = datetime.now(timezone.utc)
    plan = next((p for p in load_settings(db)["plans"] if p["name"] == client.plan), {"credits": 0})
    # "Your categories" are the ones this client unlocks most.
    categories = list(db.scalars(
        select(Creator.category).join(Unlock, Unlock.creator_id == Creator.id).where(Unlock.client_id == client.id)
        .group_by(Creator.category).order_by(func.count().desc()).limit(4)
    ))
    live = select(Creator).where(Creator.status == "live")
    fresh = list(db.scalars(live.where(Creator.added_at >= now - timedelta(days=7)).order_by(Creator.added_at.desc())))
    mine_first = case((Creator.category.in_(categories), 0), else_=1) if categories else literal(0)
    rising = list(db.scalars(live.where(Creator.is_rising).order_by(mine_first, Creator.follower_growth_30d.desc()).limit(5)))
    shown = _shown(db, client.id, fresh + rising)
    count = lambda model, *where: select(func.count()).select_from(model).where(model.client_id == client.id, *where).scalar_subquery()  # noqa: E731
    month, lists, pending = db.execute(select(  # One round trip for all three counts.
        count(Unlock, Unlock.at >= now - timedelta(days=30)), count(Shortlist), count(ListRequest, ListRequest.status == "pending"),
    )).one()
    return Dashboard(
        client=client,
        plan_credits=plan["credits"],
        unlocked_this_month=month,
        lists=lists,
        pending=pending,
        fresh=shown[: len(fresh)],
        rising=shown[len(fresh):],
        categories=categories,
    )


@router.get("/{creator_id}", response_model=CreatorDetail)
def get(creator_id: str, me: Me, db: Db):
    _, client = me
    creator = db.get(Creator, creator_id)
    # An unlocked creator stays visible to the client who paid for it, even after it is deactivated.
    if not creator or (creator.status != "live" and not db.get(Unlock, (client.id, creator_id))):
        raise HTTPException(404, "This creator is no longer listed.")
    peers = list(db.scalars(select(Creator).where(Creator.status == "live", Creator.category == creator.category)))
    similar = sorted((x for x in peers if x.id != creator.id), key=lambda x: abs(_log(x.followers) - _log(creator.followers)))[:3]
    me_and_similar = _shown(db, client.id, [creator, *similar])
    page = None
    if me_and_similar[0].unlocked and creator.page:
        page = {"bio": hide(creator.page["bio"] or ""), "posts": [p | {"text": hide(p.get("text") or "")} for p in creator.page["posts"]]}
    return CreatorDetail(creator=me_and_similar[0], page=page, reported=bool(creator.report), benchmark=benchmark(peers, creator), similar=me_and_similar[1:])


def _log(n: int) -> float:
    return math.log(max(n, 1))


def charge(db: Session, client: Client, creator: Creator, request: Request) -> int:
    """Takes one credit and opens the creator to this client. The caller commits. Returns the credits left."""
    hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    # shortcut: two unlocks in the same instant can both pass the hourly count, so the limit can be overshot by one. Fine as an abuse brake; lock the client row if it must be exact.
    last_hour = db.scalar(select(func.count()).select_from(Unlock).where(Unlock.client_id == client.id, Unlock.via == "single", Unlock.at >= hour_ago))
    if blocker := unlock_blocker(client, load_settings(db), last_hour):
        raise HTTPException(402 if "credits" in blocker else 403, blocker)

    # Deducts only if a credit is still there, so two clicks can't spend the same credit.
    credits = db.scalar(
        update(Client).where(Client.id == client.id, Client.credits >= 1, Client.status == "active")
        .values(credits=Client.credits - 1, last_active_at=func.now()).returning(Client.credits)
    )
    if credits is None:
        db.rollback()
        raise HTTPException(402, "You're out of credits. Top up or move to a bigger plan.")
    db.add(Unlock(client_id=client.id, creator_id=creator.id, via="single"))
    db.add(AuditEvent(actor=client.company, role="client", action="Creator unlocked", detail=f"@{creator.handle} for 1 credit", ip=request.client.host if request.client else ""))
    return credits


@router.post("/{creator_id}/unlock", response_model=UnlockResult)
def unlock(creator_id: str, me: Me, db: Db, request: Request):
    _profile, client = me
    # Off for now: the client app has no screen to add a number yet. Turn back on with that screen.
    # if not _profile.phone:
    #     raise HTTPException(403, "Verify your mobile number before unlocking creators.")
    creator = db.get(Creator, creator_id)
    if not creator or creator.status != "live" or db.get(Unlock, (client.id, creator_id)):
        raise HTTPException(409, "This creator is already unlocked or no longer listed.")
    if not sellable(db, [creator_id]):
        raise HTTPException(409, "We don't have this creator's contact details yet, so there is nothing to unlock. You weren't charged.")
    credits = charge(db, client, creator, request)
    try:
        db.commit()
    except IntegrityError:  # Unlocked by a parallel request; the rollback puts the credit back.
        db.rollback()
        raise HTTPException(409, "This creator is already unlocked or no longer listed.")
    return UnlockResult(name=creator.name, credits=credits)


REVEALS_PER_HOUR = 60  # For one person. Enough for a day's outreach, too slow for copying the database.


class ContactIn(BaseModel):
    field: Literal["email", "phone"]


@router.post("/{creator_id}/contact", response_model=ContactValue)
def reveal_contact(creator_id: str, body: ContactIn, me: Me, db: Db, request: Request):
    """One email or phone of one unlocked creator. The only route that gives a client a contact value, and each call is in the audit log."""
    # shortcut: a plain hourly count per person, with no bot protection. Add a bot check and per-address limits when scraping is seen.
    profile, client = me
    if client.status == "suspended":
        raise HTTPException(403, "Your account is suspended. Contact support to restore it.")
    if not db.get(Unlock, (client.id, creator_id)):  # The same answer for a creator that doesn't exist.
        raise HTTPException(403, "Unlock this creator to see their contact.")
    hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    shown = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.actor_id == profile.uid, AuditEvent.action == "Contacts decrypted", AuditEvent.at >= hour_ago))
    if shown >= REVEALS_PER_HOUR:
        raise HTTPException(429, f"You've viewed {REVEALS_PER_HOUR} contacts in the last hour. Try again later.")
    types = CLIENT_FIELDS[body.field]
    on_file = masked(db, [creator_id])[creator_id]
    kind = next((t for t in types if t in on_file), None)
    if not kind:
        raise HTTPException(404, f"We don't have this creator's {body.field}.")
    ask = [kind, "manager_name"] if kind.startswith("manager_") else [kind]
    values = decrypt_contacts(db, [creator_id], actor=f"{profile.name or profile.email or profile.uid} ({client.company})"[:200], role="client", reason=f"{body.field} viewed by client",
                              ip=client_ip(request), actor_id=profile.uid, only=ask)[creator_id]
    db.commit()
    return ContactValue(value=values[kind], manager=(values.get("manager_name") or "Their manager") if len(ask) > 1 else None)


class ReportIn(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)


@router.post("/{creator_id}/report", status_code=204)
def report(creator_id: str, body: ReportIn, me: Me, db: Db):
    _, client = me
    creator = db.get(Creator, creator_id)
    if not creator or creator.status != "live" or creator.report:
        raise HTTPException(409, "This creator is already being checked again.")
    # Sends the creator to the analysts' re-verify queue.
    creator.report = {"reason": body.reason, "at": int(datetime.now(timezone.utc).timestamp() * 1000)}
    db.add(AuditEvent(actor=client.company, role="client", action="Incorrect data reported", detail=f"@{creator.handle}"))
    db.commit()
