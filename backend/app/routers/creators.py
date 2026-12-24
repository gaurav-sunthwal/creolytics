import math
import re
from collections.abc import Sequence
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import Text, and_, case, cast, func, literal, or_, select, update
from sqlalchemy.dialects.postgresql import JSONB, array
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import intake, media_kit, signs
from app.auth import current_client, load_settings, require
from app.db import get_db
from app.models import AuditEvent, Client, ContactItem, Creator, CreatorAccount, CreatorContact, ListRequest, Member, Profile, SearchEvent, Shortlist, Unlock
from app.contacts import CLIENT_FIELDS, decrypt_contacts, masked, sellable
from app.public_contacts import hide
from app.rules import benchmark, category_names, close_names, for_client, unlock_blocker
from app.schemas import ClientCreator, ContactValue, CreatorDetail, CreatorPage, CreatorSuggestion, Dashboard, UnlockedCreator, UnlockResult
from app.views import IST, client_ip

router = APIRouter(prefix="/creators", tags=["creators"])
Db = Annotated[Session, Depends(get_db)]
Me = Annotated[tuple[Profile, Client], Depends(current_client)]


class Filters(BaseModel):
    """Discover by public name, handle or topic and the selected filters."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    q: str = Field(default="", max_length=200)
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
    platform: Literal["", "instagram", "youtube"] = ""
    caption: str = Field(default="", max_length=60)  # A word in their recent captions; "#tag" for a hashtag.
    bio: str = Field(default="", max_length=60)
    posted_within: int | None = Field(default=None, ge=1, le=365)  # Days.
    has_email: bool = False
    has_phone: bool = False
    min_growth: float | None = None  # 30-day follower growth, %.
    brand: str = Field(default="", max_length=60)  # Worked with, from their paid posts.
    no_brand: str = Field(default="", max_length=60)  # Never worked with.
    barter: bool = False
    sort: Literal["relevance", "followers", "engagement", "quality", "price", "newest"] = "relevance"
    page: int = Field(1, ge=1)
    page_size: int = Field(24, ge=1, le=100)


def linked_accounts():
    """Only verified, active, visible channels on the same login represent one creator."""
    return (select(CreatorAccount.creator_id.label("id"), CreatorAccount.uid.label("owner"))
            .join(Profile, Profile.uid == CreatorAccount.uid).join(Creator, Creator.id == CreatorAccount.creator_id)
            .where(Profile.status == "active", CreatorAccount.verified_at.is_not(None), CreatorAccount.paused_at.is_(None),
                   Creator.status == "live", Creator.archived_at.is_(None)).subquery())


def access_pairs(client_ids):
    """Expand paid ledger entries only to the owner's current, verified live channels."""
    paid = select(Unlock.client_id, Unlock.creator_id).where(Unlock.client_id.in_(client_ids))
    a = linked_accounts()
    other = a.alias()
    linked = (select(Unlock.client_id, other.c.id.label("creator_id")).select_from(Unlock)
              .join(a, a.c.id == Unlock.creator_id).join(other, other.c.owner == a.c.owner)
              .where(Unlock.client_id.in_(client_ids)))
    return paid.union(linked).subquery()


def access_ids(client_id: str):
    return select(access_pairs([client_id]).c.creator_id)


def owners(db, ids):
    a = linked_accounts()
    return dict(db.execute(select(a.c.id, a.c.owner).where(a.c.id.in_(ids))).all()) if ids else {}


def unique_ids(ids, by_owner):
    """Keep the first matching channel and keep all unlinked records distinct."""
    found = {}
    for cid in ids:
        found.setdefault((cid in by_owner, by_owner.get(cid, cid)), cid)
    return list(found.values())


def has_access(db, client_id, creator_id):
    return db.scalar(select(literal(creator_id).in_(access_ids(client_id))))


def distinct_creators(where):
    # Match either handle, then choose a single stable profile *before* counting or paginating.
    # Legacy records have no owner. Never guess identity from names, emails or similar handles.
    account = linked_accounts()
    partition = (account.c.owner, case((account.c.owner.is_(None), Creator.id)))
    matches = (select(Creator.id, func.bool_or(where).over(partition_by=partition).label("matched"),
                      func.row_number().over(partition_by=partition, order_by=(Creator.platform, Creator.id)).label("position"))
               .outerjoin(account, Creator.id == account.c.id).where(Creator.status == "live", Creator.archived_at.is_(None)).subquery())
    return Creator.id.in_(select(matches.c.id).where(matches.c.matched, matches.c.position == 1))


def _named(q: str):
    q = q.strip().lstrip("@").lower()
    return or_(func.lower(Creator.name).contains(q, autoescape=True), func.lower(Creator.handle).contains(q, autoescape=True))


def _about(q: str):
    """Creators whose niche, summary, bio or recent captions hold every word of `q` in any form: "cook" finds "cooking"."""
    return Creator.id.in_(select(Creator.id).where(Creator.search_words.bool_op("@@")(func.plainto_tsquery("english", q))))


def _where(f: Filters, client_id: str, similar: Sequence[str] = (), *, names_only: bool = False):
    # `similar`: creators whose name is a close spelling of `q`.
    # A null number never passes a filter on it: SQL comparisons with NULL are false.
    c = Creator
    conds = [c.status == "live"]
    if f.q.strip(" @"):
        found = [_named(f.q), c.id.in_(similar)]
        # A handle, number or address is never a topic. This also stops a search confirming a contact we hide in a bio.
        if not names_only and not re.search(r"[\d@_.]", f.q):
            found.append(_about(f.q))
        conds.append(or_(*found))
    # A price filter or sorting by exact price must not reveal a private quote.
    if f.min_price is not None or f.max_price is not None or f.max_fake is not None:
        conds.append(c.id.in_(access_ids(client_id)))
    if f.joined:
        conds.append(joined_creators([]).where(CreatorAccount.creator_id == c.id).exists())
    if f.category:
        names = category_names(f.category)
        conds.append(or_(func.lower(c.category).in_(names), func.lower(c.secondary_category).in_(names),
                         cast(func.lower(cast(c.niches, Text)), JSONB).has_any(array(sorted(names)))))
    for value, col in [(f.city, c.city), (f.tier, c.tier), (f.gender, c.gender)]:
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
    if f.platform:
        conds.append(c.platform == f.platform)
    if word := f.caption.strip():
        conds.append(func.lower(cast(c.page["posts"], Text)).contains(word.lower(), autoescape=True))
    if word := f.bio.strip():
        conds.append(func.lower(c.page["bio"].astext).contains(word.lower(), autoescape=True))
    if f.posted_within:
        conds.append(c.metrics["lastPostedAt"].astext >= (datetime.now(timezone.utc) - timedelta(days=f.posted_within)).isoformat())
    for wanted, kinds in ((f.has_email, ("email", "manager_email")), (f.has_phone, ("phone", "whatsapp", "manager_phone"))):
        if wanted:  # Only that one exists; the value stays locked.
            conds.append(select(ContactItem.creator_id).where(ContactItem.creator_id == c.id, ContactItem.type.in_(kinds)).exists())
    if f.min_growth is not None:
        conds.append(c.follower_growth_30d >= f.min_growth)
    if f.brand.strip():
        conds.append(func.lower(cast(c.collabs, Text)).contains(f.brand.strip().lower(), autoescape=True))
    if f.no_brand.strip():
        conds.append(~func.lower(cast(c.collabs, Text)).contains(f.no_brand.strip().lower(), autoescape=True))
    if f.barter:
        conds.append(c.payment_types.contains(["barter"]))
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
    """Applies this client’s unlocks. Contact values only come from reveal_contact.

    A creator who runs Instagram and YouTube on one login brings the other along in `also`, so a brand sees both on one page.
    Its audience and overview show when either one is unlocked; contact values still require a separate audited request.
    """
    ids = [x.id for x in creators]
    mine = linked_accounts()
    theirs = mine.alias()
    pairs = db.execute(select(mine.c.id, theirs.c.id).join(theirs, and_(theirs.c.owner == mine.c.owner, theirs.c.id != mine.c.id))
                       .where(mine.c.id.in_(ids))).all() if ids else []
    others = {o.id: o for o in db.scalars(select(Creator).where(Creator.id.in_({b for _, b in pairs}), Creator.status == "live", Creator.archived_at.is_(None)))} if pairs else {}
    unlocked = set(db.scalars(select(Creator.id).where(Creator.id.in_(ids + list(others)), Creator.id.in_(access_ids(client_id)))))
    notes = dict(db.execute(select(CreatorContact.creator_id, CreatorContact.notes).where(CreatorContact.creator_id.in_(unlocked))).all()) if unlocked else {}
    contacts = masked(db, unlocked)
    joined = set(db.scalars(joined_creators(ids))) if ids else set()
    out = [for_client(x, contacts.get(x.id), x.id in unlocked, notes.get(x.id), joined=x.id in joined) for x in creators]
    for item in out:
        item.also = [for_client(others[b], None, a in unlocked or b in unlocked, joined=True) for a, b in pairs if a == item.id and b in others]
    return out


def _similar(db: Session, q: str) -> list[str]:
    # shortcut: reads every live name, and only when no exact match is left. Move to Postgres pg_trgm past about 20,000 creators.
    return close_names(q, db.execute(select(Creator.id, Creator.name, Creator.handle).where(Creator.status == "live", Creator.archived_at.is_(None))).all())


def _widen(db: Session, f: Filters, client_id: str, similar: Sequence[str]) -> dict | None:
    """With no results: the one filter whose removal shows the most creators, and how many."""
    best = None
    for name in f.model_dump(exclude={"sort", "page", "page_size"}, exclude_defaults=True):
        looser = f.model_copy(update={name: Filters.model_fields[name].default})
        n = db.scalar(select(func.count()).select_from(Creator).where(distinct_creators(_where(looser, client_id, similar))))
        if n and (best is None or n > best["total"]):
            best = {"field": to_camel(name), "total": n}
    return best


@router.get("", response_model=CreatorPage)
def search(f: Annotated[Filters, Query()], me: Me, db: Db):
    _, client = me
    require(db, "Search creators", "client")
    count = lambda where: db.scalar(select(func.count()).select_from(Creator).where(where))  # noqa: E731
    where, similar = distinct_creators(_where(f, client.id)), []
    total = count(where)
    if not total and f.q.strip() and (similar := _similar(db, f.q)):
        where = distinct_creators(_where(f, client.id, similar))
        total = count(where)
    order = [SORTS[f.sort]]
    if f.sort == "relevance":  # People with that name, then people whose main category it is, then the rest.
        if f.category:
            order.insert(0, case((func.lower(Creator.category).in_(category_names(f.category)), 0), else_=1))
        if f.q.strip(" @"):
            order.insert(0, case((_named(f.q), 0), else_=1))
    if f.sort == "price":
        opened = Creator.id.in_(access_ids(client.id))
        order = [case((opened, func.nullif(Creator.rate_per_reel, 0))).asc().nulls_last()]
    widen = _widen(db, f, client.id, similar) if not total else None
    rows = list(db.scalars(select(Creator).where(where).order_by(*order, Creator.id).offset((f.page - 1) * f.page_size).limit(f.page_size)))
    if f.page == 1:  # Counts a search once, not once per page.
        used = f.model_dump(exclude={"sort", "page", "page_size"}, exclude_defaults=True)
        db.add(SearchEvent(client_id=client.id, filters=used, results=total))
        db.commit()
    return CreatorPage(total=total, items=_shown(db, client.id, rows), similar_names=bool(total and similar), widen=widen)


@router.get("/suggest", response_model=list[CreatorSuggestion])
def suggest(q: Annotated[str, Query(min_length=2, max_length=200)], me: Me, db: Db):
    """Creators to offer while a name is being typed. Not counted as a search."""
    _, client = me
    require(db, "Search creators", "client")
    if not q.strip(" @"):
        return []
    f = Filters(q=q)
    starts = func.lower(Creator.name).startswith(q.strip().lstrip("@").lower(), autoescape=True)
    find = lambda similar: db.scalars(select(Creator).where(distinct_creators(_where(f, client.id, similar, names_only=True)))  # noqa: E731
                                      .order_by(starts.desc(), SORTS["relevance"], Creator.id).limit(5)).all()
    rows = find([]) or ((similar := _similar(db, q)) and find(similar)) or []
    return [CreatorSuggestion(id=x.id, name=hide(x.name), handle=f"@{x.handle}" if x.handle else "", avatar=(x.page or {}).get("avatar"), category=x.category, city=x.city) for x in rows]


@router.get("/categories", response_model=list[str])
def categories(_: Me, db: Db):
    """The categories that have live creators, for the filter."""
    return db.scalars(select(Creator.category).where(Creator.status == "live", Creator.category != "").distinct().order_by(Creator.category)).all()


@router.get("/unlocked", response_model=list[UnlockedCreator])
def unlocked(me: Me, db: Db):
    _, client = me
    rows = db.execute(select(Unlock, Creator).join(Creator, Creator.id == Unlock.creator_id).where(Unlock.client_id == client.id).order_by(Unlock.at.desc())).all()
    ids = [c.id for _, c in rows]
    keep = set(unique_ids(ids, owners(db, ids)))
    rows = [(u, c) for u, c in rows if c.id in keep]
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
    live = select(Creator).where(distinct_creators(Creator.status == "live"))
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
    if not creator or (creator.status != "live" and not has_access(db, client.id, creator_id)):
        raise HTTPException(404, "This creator is no longer listed.")
    peers = list(db.scalars(select(Creator).where(Creator.status == "live", Creator.category == creator.category)))
    viewer = _shown(db, client.id, [creator])[0]
    related = {o.id for o in viewer.also}
    nearest = sorted((x for x in peers if x.id != creator.id and x.id not in related), key=lambda x: abs(_log(x.followers) - _log(creator.followers)))[:6]
    ids = [x.id for x in nearest]
    keep = set(unique_ids(ids, owners(db, ids))[:3])
    similar = [x for x in nearest if x.id in keep]
    return detail(db, creator, viewer, peers, _shown(db, client.id, similar))


def detail(db, creator: Creator, viewer: ClientCreator, peers: list[Creator], similar: list[ClientCreator]) -> CreatorDetail:
    """A creator's whole page for a brand. The creator's own "See as a brand" link uses it too, so both show the same."""
    page = public_page(creator) if viewer.unlocked and creator.page else None
    kit = None
    if viewer.unlocked and viewer.joined and creator.status == "live":
        channels = [creator, *(db.get(Creator, other.id) for other in viewer.also if other.joined and other.unlocked)]
        rates = {}
        for channel in sorted(channels, key=lambda x: x.platform):
            if channel.status != "live":
                continue
            account = db.scalar(select(CreatorAccount).where(CreatorAccount.creator_id == channel.id))
            if account and account.verified_at and not account.paused_at:
                kit = kit or media_kit.for_brand(account, channel)
                rates.update(media_kit.confirmed_rates(channel))
        if kit:
            kit["rates"] = rates
        elif rates:
            viewer.confirmed_rates = rates
    m = creator.metrics or {}
    views = m.get("medianViews")
    numbers = signs.key_numbers({"median_views": views, "engagement": creator.engagement_rate,
                                 "views_per_follower": round(views / creator.followers, 3) if views and creator.followers else None}, intake.benchmarks_for(db, creator))
    return CreatorDetail(creator=viewer, media_kit=kit, page=page, reported=bool(creator.report), benchmark=benchmark(peers, creator) if viewer.unlocked else None,
                         similar=similar, key_numbers=numbers, signs=m.get("signs") or [], new_score=m.get("newScore") if viewer.unlocked else None)


def public_page(creator: Creator) -> dict:
    """Their public page without the contact details written on it."""
    return {"bio": hide(creator.page["bio"] or ""), "posts": [p | {"text": hide(p.get("text") or "")} for p in creator.page["posts"]]}


def _log(n: int) -> float:
    return math.log(max(n, 1))


def spent_this_month(db: Session, uid: str) -> int:
    """Credits one person spent since the 1st of this month, Indian time."""
    start = datetime.now(IST).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Creator unlocked", AuditEvent.actor_id == uid, AuditEvent.at >= start)) or 0


def charge(db: Session, client: Client, creator: Creator, request: Request, by: Profile) -> int:
    """Takes one credit and opens the creator to this client. The caller commits. Returns the credits left."""
    # Serialize concurrent clicks on different channels of the same profile.
    db.refresh(client, with_for_update=True)
    if has_access(db, client.id, creator.id):
        raise HTTPException(409, "This creator is already unlocked.")
    hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    last_hour = db.scalar(select(func.count()).select_from(Unlock).where(Unlock.client_id == client.id, Unlock.via == "single", Unlock.at >= hour_ago))
    if blocker := unlock_blocker(client, load_settings(db), last_hour):
        raise HTTPException(402 if "credits" in blocker else 403, blocker)
    member = db.scalar(select(Member).where(Member.client_id == client.id, Member.email == (by.email or "").lower()))
    if member and member.monthly_credits is not None and spent_this_month(db, by.uid) >= member.monthly_credits:
        raise HTTPException(403, f"You've used your {member.monthly_credits} credits for this month. Ask your account owner to raise your limit.")

    # Deducts only if a credit is still there, so two clicks can't spend the same credit.
    credits = db.scalar(
        update(Client).where(Client.id == client.id, Client.credits >= 1, Client.status == "active")
        .values(credits=Client.credits - 1, last_active_at=func.now()).returning(Client.credits)
    )
    if credits is None:
        db.rollback()
        raise HTTPException(402, "You're out of credits. Top up or move to a bigger plan.")
    db.add(Unlock(client_id=client.id, creator_id=creator.id, via="single"))
    db.add(AuditEvent(actor=client.company, role="client", action="Creator unlocked", detail=f"@{creator.handle} for 1 credit", ip=request.client.host if request.client else "", actor_id=by.uid))
    return credits


@router.post("/{creator_id}/unlock", response_model=UnlockResult)
def unlock(creator_id: str, me: Me, db: Db, request: Request):
    _profile, client = me
    # Off for now: the client app has no screen to add a number yet. Turn back on with that screen.
    # if not _profile.phone:
    #     raise HTTPException(403, "Verify your mobile number before unlocking creators.")
    creator = db.get(Creator, creator_id)
    if not creator or creator.status != "live" or has_access(db, client.id, creator_id):
        raise HTTPException(409, "This creator is already unlocked or no longer listed.")
    if not sellable(db, [creator_id]):
        raise HTTPException(409, "We don't have this creator's contact details yet, so there is nothing to unlock. You weren't charged.")
    credits = charge(db, client, creator, request, _profile)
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
    if not has_access(db, client.id, creator_id):  # The same answer for a creator that doesn't exist.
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
