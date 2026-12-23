"""The creator's own side: prove an Instagram account or YouTube channel, fill in a profile, publish it. Design: docs/creator-portal.md.

One login can run one record on each platform. Every call here is about the platform the portal shows (?platform=, see auth.current_creator).
A creator reaches only the records their login is linked to. Row-level security repeats that in Postgres (migrations 0008 and 0015).
"""

import json
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from urllib.parse import parse_qs

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import Field, StringConstraints
from sqlalchemy import delete, func, or_, select, update

from app import classify, contacts as vault, estimate, intake, media_kit, onboarding
from app.auth import CreatorMe, Db, sign_in_token
from app.channel_insights import performance
from app.config import CREATOR_URL, SITE_URL
from app.creator_input import PAYMENT_TYPES, In
from app.db import SessionLocal, elevated
from app.deals import has_contact
from app.models import ContactItem, Creator, CreatorAccount, CreatorSnapshot, CreatorRequest, Deal, Profile, Shortlist, ShortlistItem, Unlock
from app.platforms import PublicProfile, Unavailable, instagram, instagram_login, youtube, youtube_login
from app.routers.creator_links import Audience, Price, save_shared
from app.routers.deals import end_all
from app.routers import creators
from app.rules import for_client
from app.views import IST, alert, audit, log, move, ms

router = APIRouter(prefix="/creator", tags=["creator portal"])
WAIT = timedelta(seconds=15)  # Between checks: each one uses up our hourly allowance with Instagram.
LEFT = "The creator asked to be removed"
WRITE_TO_US = "Write to us and we'll look at it."
LABEL = {"instagram": "Instagram account", "youtube": "YouTube channel"}
WHERE = {"instagram": "bio", "youtube": "channel description"}
PROOF_COLUMN = {"instagram": CreatorAccount.ig_user_id, "youtube": CreatorAccount.channel_id}


def _taken(platform: str) -> str:
    return f"This {LABEL[platform]} is already connected to another login. Log in with that one, or write to us."


def _account(db: Db, uid: str, platform: str) -> CreatorAccount:
    """The login's row for a platform, made the first time they open it."""
    if not (a := db.get(CreatorAccount, (uid, platform))):
        db.add(a := CreatorAccount(uid=uid, platform=platform, handle=""))
        db.flush()
    return a


def _others(db: Db, a: CreatorAccount) -> list[Creator]:
    """The records the same login runs on its other platforms."""
    ids = db.scalars(select(CreatorAccount.creator_id).where(CreatorAccount.uid == a.uid, CreatorAccount.platform != a.platform, CreatorAccount.creator_id.is_not(None)))
    return [c for i in ids if (c := db.get(Creator, i))]


def _say(a: CreatorAccount, problem: str | None) -> None:
    a.problem = problem and problem[:300]


# Proving the account ----------------------------------------------------------------------------------------------------


def _read(db: Db, a: CreatorAccount) -> PublicProfile:
    now = datetime.now(timezone.utc)
    if a.tried_at and now - a.tried_at < WAIT:
        raise HTTPException(429, "We just checked. Wait a few seconds and try again.")
    a.tried_at = now
    try:
        return intake.fetch(db, a.platform, a.handle)  # Commits first.
    except Unavailable:
        if a.platform != "instagram" or not a.token or not a.ig_user_id:
            raise
        return instagram_login.owned_profile(vault.decrypt_value(a.uid, "ig_token", a.token), a.ig_user_id)


def _prove(db: Db, a: CreatorAccount, proof: str, account_id: str) -> None:
    """account_id: the platform's own id for the account, Instagram's user id or YouTube's channel id."""
    column = PROOF_COLUMN[a.platform]
    with elevated(db):
        if db.scalar(select(CreatorAccount.uid).where(column == account_id, CreatorAccount.uid != a.uid)):
            raise HTTPException(409, _taken(a.platform))
    if a.creator_id and getattr(a, column.key) not in (None, account_id):
        raise HTTPException(409, f"This login already runs @{a.handle}. Delete that profile in Settings first, or use another login.")
    setattr(a, column.key, account_id)
    a.proof, a.verified_at, a.code = proof, datetime.now(timezone.utc), None


def _list(db: Db, me: Profile, a: CreatorAccount, p: PublicProfile, request: Request) -> None:
    """Gives a proven account its record: the one we already have, or a new draft. Says why in a.problem when it can't."""
    if getattr(a, PROOF_COLUMN[a.platform].key) != p.external_id:
        raise Unavailable("error", "The channel ID has changed. Reconnect the account to confirm ownership.")
    cfg, platform = intake.config(db), a.platform
    _say(a, None)
    a.handle = p.handle
    with elevated(db):  # A record an analyst added isn't theirs to see until it is linked.
        same = or_(Creator.external_id == p.external_id, func.lower(Creator.handle) == p.handle.lower())
        found = list(db.scalars(select(Creator).where(Creator.platform == platform, same)))
        # The platform's id decides. A record typed by hand has none, so its handle does.
        c = next((x for x in found if x.external_id == p.external_id), None) or next((x for x in found if not x.external_id and x.status != "rejected"), None)
        came_back = bool(c and c.status == "inactive" and (c.consent or {}).get("method") == LEFT)
        if c and (c.status == "rejected" or c.status == "inactive" and not came_back and c.id != a.creator_id):
            _say(a, f"We've looked at this account before and can't list it. {WRITE_TO_US}")
            db.commit()
            return
        if c is None or came_back:
            if no := intake.refusal(p, cfg, platform):
                _say(a, no.message)
                db.commit()
                return
        if c is None:
            made = intake.save(db, me, platform, p, cfg, themselves=True)
            if not made.creator_id:  # An old record still holds their name.
                _say(a, f"We already have another record called @{p.handle}. {WRITE_TO_US}")
                db.commit()
                return
            c = db.get(Creator, made.creator_id)
        else:
            c.external_id = c.external_id or p.external_id
            if came_back:
                move(db, c, "draft", me.uid, "Came back")
                c.archived_at = None
            intake.apply_stats(db, c, p, cfg)
        a.creator_id = c.id
        _join_up(db, c, _others(db, a), me.uid)
        audit(db, f"@{c.handle}", "creator", "Creator connected", f"@{c.handle} on {platform}, proved with {a.proof}", request=request, actor_id=me.uid)
        db.commit()


PERSONAL = ("city", "state", "gender", "languages", "payment_types")


def _join_up(db: Db, c: Creator, others: list[Creator], actor: str) -> None:
    """A second platform of the same person: each record links the other, and the new one starts with what they told us on the first."""
    for o in others:
        url = lambda x: x.profile_url or x.instagram_url or x.youtube_url  # noqa: E731
        setattr(c, f"{o.platform}_url", url(o))
        setattr(o, f"{c.platform}_url", url(c))
        for key in PERSONAL:
            if not getattr(c, key) and getattr(o, key):
                setattr(c, key, getattr(o, key))
                c.estimated = [k for k in c.estimated or [] if k not in ("city", "state", "gender", "paymentTypes")]
        if not vault.masked(db, [c.id])[c.id]:
            own = vault.decrypt_contacts(db, [o.id], actor=actor, role="creator", reason="Copied to their other platform", only=("email", "phone"))[o.id]
            for kind, value in own.items():
                vault.put(db, c.id, kind, value, "creator", actor)


def _connect(db: Db, me: Profile, a: CreatorAccount, request: Request) -> None:
    """Reads a proven account and lists it. A failed reading is kept as a message: the proof still counts."""
    try:
        _list(db, me, a, _read(db, a), request)
    except Unavailable as e:
        _say(a, e.message)
        db.commit()


def _keep_login(db: Db, a: CreatorAccount, got: instagram_login.Login) -> None:
    _prove(db, a, "instagram", got.user_id)
    a.handle, a.ig_scoped_id = got.handle, got.scoped_id
    a.token, a.token_expires_at, a.audience_at = vault.encrypt(a.uid, "ig_token", got.token), got.expires_at, None


class CodeIn(In):
    code: str = Field(min_length=5, max_length=1000)


PICK_TTL = timedelta(minutes=15)
PICK = ("instagram", "pick")  # What the ticket's encryption is bound to, so no other encrypted value passes as one.


class PickIn(In):
    ticket: str = Field(min_length=10, max_length=20_000)
    id: str = Field(min_length=1, max_length=64)


@router.post("/instagram/accounts")
def instagram_accounts(body: CodeIn):
    """Public: after Facebook, the Instagram accounts it shared. Connects nothing: the creator picks one, sent back with the ticket.

    The ticket holds Facebook's token, encrypted with our key, so it never reaches the page readable and is only good for 15 minutes.
    """
    if not instagram_login.configured():
        raise HTTPException(503, "Connecting Instagram isn't switched on yet. Please try again later.")
    try:
        logins = instagram_login.log_in(body.code)
    except Unavailable as e:
        raise HTTPException(409, e.message)
    first = logins[0]
    ticket = {"at": datetime.now(timezone.utc).isoformat(), "token": first.token, "expires": first.expires_at.isoformat(), "scoped": first.scoped_id,
              "accounts": [{"id": x.user_id, "handle": x.handle, "name": x.name, "picture": x.picture} for x in logins]}
    return {"ticket": vault.encrypt(*PICK, json.dumps(ticket)), "accounts": ticket["accounts"]}


def _picked(body: PickIn) -> instagram_login.Login:
    try:
        t = json.loads(vault.decrypt_value(*PICK, body.ticket))
    except Exception:  # A changed or made-up ticket fails decryption.
        raise HTTPException(409, "This link has expired. Connect again.")
    if datetime.fromisoformat(t["at"]) < datetime.now(timezone.utc) - PICK_TTL:
        raise HTTPException(409, "This took too long. Connect again.")
    x = next((x for x in t["accounts"] if x["id"] == body.id), None)
    if not x:
        raise HTTPException(409, "Facebook didn't share that account. Connect again and tick its Page.")
    return instagram_login.Login(x["id"], t["scoped"], x["handle"], x["name"], t["token"], datetime.fromisoformat(t["expires"]), x["picture"])


@router.get("/instagram/url")
def instagram_url():
    """Public: the sign-in page reads it. Null hides the Instagram button."""
    return {"url": instagram_login.authorize_url()}


@router.post("/instagram/login")
def instagram_sign_in(body: PickIn, tasks: BackgroundTasks, db: Db, request: Request):
    """Public: signs up or signs in with the Instagram account picked. The same account always opens the same login."""
    got = _picked(body)
    a = db.scalar(select(CreatorAccount).where(CreatorAccount.ig_user_id == got.user_id))
    uid = a.uid if a else f"ig_{got.user_id}"
    me = db.get(Profile, uid)
    if not me:
        db.add(me := Profile(uid=uid, name=got.name[:200] or got.handle, role="creator"))
        db.flush()
    if me.status == "suspended":
        raise HTTPException(403, "Your account is suspended.")
    if not a:
        a = _account(db, uid, "instagram")
    _keep_login(db, a, got)
    db.commit()
    if not a.creator_id:
        _connect(db, me, a, request)
    schedule_sync(db, a, tasks)
    return {"token": sign_in_token(uid)}


@router.post("/instagram/connect", status_code=204)
def instagram_connect(body: PickIn, me: CreatorMe, tasks: BackgroundTasks, db: Db, request: Request):
    """Adds the Instagram account picked to a login made with an email address, or with Google."""
    profile, _ = me
    got = _picked(body)
    a = _account(db, profile.uid, "instagram")
    _keep_login(db, a, got)
    db.commit()
    if not a.creator_id:
        _connect(db, profile, a, request)
    schedule_sync(db, a, tasks)


@router.get("/youtube/url")
def youtube_url():
    """Public: the portal reads it. Null hides the Google button for YouTube."""
    return {"url": youtube_login.authorize_url()}


@router.post("/youtube/connect", status_code=204)
def youtube_connect(body: CodeIn, me: CreatorMe, tasks: BackgroundTasks, db: Db, request: Request):
    """Adds a YouTube channel, proved by signing in to Google with the account that owns it."""
    if not youtube_login.configured():
        raise HTTPException(503, "Connecting with Google isn't switched on yet. Use a code in your channel description instead.")
    profile, _ = me
    a = _account(db, profile.uid, "youtube")
    try:
        got = youtube_login.log_in(body.code)
    except Unavailable as e:
        raise HTTPException(409, e.message)
    _prove(db, a, "google", got.channel_id)
    if not a.creator_id:
        a.handle = got.channel_id  # The channel's id finds it even before we know its handle.
    a.token, a.audience_at = vault.encrypt(a.uid, "yt_token", got.token), None
    db.commit()
    if not a.creator_id:
        _connect(db, profile, a, request)
    schedule_sync(db, a, tasks)


class HandleIn(In):
    handle: str = Field(min_length=1, max_length=300)


@router.post("/bio-code")
def bio_code(body: HandleIn, me: CreatorMe, db: Db):
    _, a = me
    if a.creator_id:
        raise HTTPException(409, f"This login already runs @{a.handle}.")
    if not (handle := (instagram if a.platform == "instagram" else youtube).parse(body.handle)):
        raise HTTPException(422, "Type your Instagram name, like riddhi.styles, or paste the link to your profile." if a.platform == "instagram"
                            else "Type your channel's handle, like @riddhistyles, or paste the link to your channel.")
    if handle != a.handle or not a.code:
        a.handle, a.code = handle, f"creo-{secrets.token_hex(4)}"
        a.ig_user_id = a.channel_id = a.proof = a.verified_at = a.token = None  # A new name needs its own proof.
    _say(a, None)
    db.commit()
    return {"handle": a.handle, "code": a.code}


@router.post("/bio-check", status_code=204)
def bio_check(me: CreatorMe, db: Db, request: Request):
    profile, a = me
    if not a.code:
        raise HTTPException(409, "Get a code first.")
    try:
        p = _read(db, a)
    except Unavailable as e:
        raise HTTPException(409, e.message)
    if a.code not in p.bio.lower():
        raise HTTPException(409, f"The code isn't in @{a.handle}'s {WHERE[a.platform]} yet. Save it, wait a minute and check again.")
    _prove(db, a, "bio", p.external_id)
    _list(db, profile, a, p, request)


@router.post("/recheck", status_code=204)
def recheck(me: CreatorMe, db: Db, request: Request):
    """For someone who was too small, or whose numbers we couldn't read."""
    profile, a = me
    if not a.verified_at or a.creator_id:
        raise HTTPException(409, "There is nothing to check.")
    _connect(db, profile, a, request)


def _fill_history(db, c: Creator, net: dict) -> None:
    """Past days we weren't watching yet, from YouTube's own daily subscriber changes, so growth shows from the first day. Days we saw stay."""
    have = set(db.scalars(select(CreatorSnapshot.day).where(CreatorSnapshot.creator_id == c.id)))
    for d, n in youtube_login.history(c.followers, net, datetime.now(IST).date()).items():
        if d not in have:
            db.add(CreatorSnapshot(creator_id=c.id, day=d, followers=n))
    db.flush()
    intake.recalculate(db, c, intake.config(db))


def refresh_audience(uid: str, platform: str) -> None:
    """Refresh a verified channel. Discard results after a disconnect or a newer login."""
    # Refresh on portal visits or explicit request. Provider credentials stay on the API server.
    with SessionLocal() as db:
        a = db.get(CreatorAccount, (uid, platform))
        if not a or not a.token or not a.creator_id:
            return
        now = datetime.now(timezone.utc)
        cid, original, renewed = a.creator_id, a.token, None
        try:
            if platform == "youtube":
                token = vault.decrypt_value(uid, "yt_token", a.token)
                got, overview, net = youtube_login.dashboard(token)
            else:
                token = vault.decrypt_value(uid, "ig_token", a.token)
                if a.token_expires_at and a.token_expires_at - now < timedelta(days=40):  # It lasts 60 days.
                    token, expiry = instagram_login.renew(token)
                    renewed = (vault.encrypt(uid, "ig_token", token), expiry)
                got, overview, net = instagram_login.audience(token, a.ig_user_id), instagram_login.overview(token, a.ig_user_id), {}
        except Unavailable as e:
            # Do not invalidate a fresh login that arrived during this request.
            if e.kind == "blocked":
                db.execute(update(CreatorAccount).where(CreatorAccount.uid == uid, CreatorAccount.platform == platform,
                                                        CreatorAccount.token == original).values(token=None))
                db.commit()
            return
        c = db.get(Creator, cid, with_for_update=True)
        a = db.get(CreatorAccount, (uid, platform), with_for_update=True, populate_existing=True)
        if not c or not a or a.creator_id != cid or a.token != original or (a.audience_at and a.audience_at > now):
            return
        if renewed:
            a.token, a.token_expires_at = renewed
        a.audience_at = now
        if platform == "youtube" and net:
            _fill_history(db, c, net)
        data = {"rates": {}, **(c.shared or {})}
        if overview:
            observed = performance(overview)
            data["overview"] = {**overview, **observed, "days": 28, "at": now.isoformat()}
        if got:
            if platform == "youtube" and (cities := (data.get("audience") or {}).get("cities")):
                got["cities"] = cities  # Creator-entered only.
            data.update(at=now.isoformat(), audienceAt=now.isoformat(), audience=got, source=platform)
        c.shared = data
        db.commit()


def schedule_sync(db, a, tasks, *, manual=False):
    if not a.creator_id or not a.token:
        return False
    now = datetime.now(timezone.utc)
    if not manual and a.audience_at and now - a.audience_at < timedelta(days=1):
        return False
    c = db.get(Creator, a.creator_id, with_for_update=True, populate_existing=True)
    last = (c.shared or {}).get("requestedAt")
    if last and now - datetime.fromisoformat(last) < timedelta(minutes=5):
        return False
    c.shared = {**(c.shared or {}), "requestedAt": now.isoformat()}
    db.commit()
    tasks.add_task(refresh_audience, a.uid, a.platform)
    return True


@router.post("/insights/refresh")
def refresh_insights(me: CreatorMe, tasks: BackgroundTasks, db: Db):
    _, a = me
    _mine(db, a)
    if not a.token:
        raise HTTPException(409, "Reconnect this channel to import its dashboard.")
    if not schedule_sync(db, a, tasks, manual=True):
        raise HTTPException(429, "A refresh was requested recently. Try again in five minutes.")
    return {"queued": True}


# Home and profile -------------------------------------------------------------------------------------------------------


@router.post("/join")
def join(me: CreatorMe, db: Db):
    """The portal's first call after signing in. A person we don't know becomes a creator here, not a brand."""
    profile, _ = me
    preferred = me[1].platform if me[1].creator_id else db.scalar(select(CreatorAccount.platform).where(CreatorAccount.uid == profile.uid,
        CreatorAccount.creator_id.is_not(None), CreatorAccount.verified_at.is_not(None)).order_by(CreatorAccount.platform))
    return {"uid": profile.uid, "email": profile.email, "name": profile.name, "role": profile.role, "preferred": preferred}


def _state(a: CreatorAccount, c: Creator | None) -> str:
    """connect | unlisted | draft | checking | changes | live | hidden | closed"""
    if not a.verified_at:
        return "connect"
    if not c:
        return "unlisted"
    if a.paused_at:
        return "hidden"
    return {"draft": "draft", "pending": "checking", "review": "checking", "changes": "changes", "live": "live"}.get(c.status, "closed")


@router.get("/home")
def home(me: CreatorMe, tasks: BackgroundTasks, db: Db):
    _, a = me
    c = db.get(Creator, a.creator_id) if a.creator_id else None
    rows = {x.platform: x for x in db.scalars(select(CreatorAccount).where(CreatorAccount.uid == a.uid))}
    for channel in rows.values():
        schedule_sync(db, channel, tasks)
    out = {
        "platform": a.platform, "platforms": {p: {"state": _state(x, x.creator_id and db.get(Creator, x.creator_id)), "handle": x.handle} for p, x in rows.items()},
        "state": _state(a, c), "handle": a.handle, "code": a.code, "proof": a.proof, "problem": a.problem or (c.review_comment if c and c.status in ("changes", "rejected", "inactive") else None),
        "connected": bool(a.token), "minFollowers": (cfg := intake.config(db))["minFollowers"][a.platform], "maxIdleDays": cfg["maxIdleDays"], "name": c and c.name, "followers": c and c.followers, "score": c and c.quality_score,
        "agreed": bool(c and (c.consent or {}).get("given")), "statsAt": c and ms(c.stats_at), "interest": None, "deals": {},
    }
    if c:
        owned = [x for x in rows.values() if x.creator_id and x.verified_at]
        channels = [x.creator_id for x in owned]
        month = datetime.now(timezone.utc) - timedelta(days=30)
        n = lambda q: db.scalar(q) or 0  # noqa: E731
        out["interest"] = {  # Counts only: a brand's plans are its own.
            "unlocked": n(select(func.count(Unlock.client_id.distinct())).where(Unlock.creator_id.in_(channels))),
            "unlockedThisMonth": n(select(func.count(Unlock.client_id.distinct())).where(Unlock.creator_id.in_(channels), Unlock.at >= month)),
            "shortlisted": n(select(func.count(Shortlist.client_id.distinct())).join(ShortlistItem, ShortlistItem.list_id == Shortlist.id).where(ShortlistItem.creator_id.in_(channels))),
            "asked": n(select(func.count()).select_from(CreatorRequest).where(or_(*[(CreatorRequest.platform == x.platform) & (CreatorRequest.handle == x.handle.lower()) for x in owned]))),
        }
        out["deals"] = dict(db.execute(select(Deal.status, func.count()).where(Deal.creator_id.in_(channels)).group_by(Deal.status)).all())
    return out


def _mine(db: Db, a: CreatorAccount, lock: bool = False) -> Creator:
    c = a.creator_id and db.get(Creator, a.creator_id, with_for_update=lock)
    if not c:
        raise HTTPException(409, f"Connect your {LABEL[a.platform]} first.")
    return c


def kit_owner(db, account):
    """The same editor regardless of the selected channel. Keep an existing kit on its original record."""
    rows = db.execute(select(CreatorAccount, Creator).join(Creator, Creator.id == CreatorAccount.creator_id)
                      .where(CreatorAccount.uid == account.uid, CreatorAccount.verified_at.is_not(None))
                      .order_by(CreatorAccount.platform)).all()
    return next((a for a, c in rows if a.media_kit or c.media_kit), next((a for a, c in rows if c.status == "live"), rows[0][0] if rows else account))


@router.get("/media-kit")
def get_kit(me: CreatorMe, db: Db):
    a = kit_owner(db, me[1])
    c = _mine(db, a)
    return {"groups": media_kit.GROUPS, "name": c.name, "live": c.status == "live",
            **(a.media_kit or c.media_kit or {"version": 0, "values": {}, "published": False, "updated": None})}


@router.put("/media-kit")
def save_kit(body: media_kit.KitIn, me: CreatorMe, db: Db, request: Request):
    db.refresh(me[0], with_for_update=True)
    a = kit_owner(db, me[1])
    c = _mine(db, a, lock=True)
    db.refresh(a, with_for_update=True)
    if a.creator_id != c.id or not a.verified_at:
        raise HTTPException(409, "Verify your account first.")
    if (a.media_kit or c.media_kit or {}).get("version", 0) != body.version:
        raise HTTPException(409, "This kit changed in another window. Reload before saving.")
    if body.published and c.status != "live":
        raise HTTPException(409, "Publish your profile first, or save a private draft.")
    media_kit.validate(body)
    kit = {**body.model_dump(), "version": body.version + 1, "updated": datetime.now(timezone.utc).isoformat()}
    # Move, rather than copy, the values when publication changes.
    c.media_kit, a.media_kit = (kit, None) if body.published else (None, kit)
    audit(db, a.uid, "creator", "Media kit saved", "Published" if body.published else "Private", request=request, actor_id=a.uid)
    db.commit()
    return kit


@router.get("/profile")
def profile(me: CreatorMe, db: Db):
    _, a = me
    c = _mine(db, a)
    guess = set(c.estimated or [])
    rates = {k: (c.rate_card or {}).get(k, {}).get("min") for k in estimate.KEYS[c.platform] if f"rate.{k}" not in guess}
    return {
        "platform": c.platform, "state": _state(a, c), "handle": c.handle, "name": c.name, "category": c.category, "categories": intake.config(db)["categories"], "city": c.city, "stateName": c.state, "gender": c.gender, "languages": c.languages or [],
        "about": c.summary, "paymentTypes": c.payment_types or [], "rates": rates, "typicalRates": estimate.typical_rates(c.platform, c.followers) if c.followers else {},
        "contacts": vault.masked(db, [c.id])[c.id], "audience": (c.shared or {}).get("audience") or {}, "audienceSource": (c.shared or {}).get("source"),
        "connected": bool(a.token), "checkedAt": a.audience_at, "requestedAt": (c.shared or {}).get("requestedAt"),
        "avatar": (c.page or {}).get("avatar"), "bio": (c.page or {}).get("bio"), "posts": c.posts,
        "engagementRate": c.engagement_rate, "medianViews": (c.metrics or {}).get("medianViews"), "statsAt": ms(c.stats_at) if c.stats_at else None,
        "growth": c.follower_growth_30d, "recentPosts": c.recent_posts, "facts": (c.metrics or {}).get("facts") or {},
        "audienceChecked": bool(a.token and a.audience_at), "followers": c.followers, "overview": (c.shared or {}).get("overview"),
        "agreed": bool((c.consent or {}).get("given")), "comment": c.review_comment if c.status == "changes" else None,
    }


Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)]


class ProfileIn(In):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    category: Text
    city: Text
    state_name: Text = ""
    gender: Literal["", "Female", "Male", "Non-binary"] = ""
    languages: list[Text] = Field(default=[], max_length=12)
    about: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] = ""
    payment_types: list[Literal[PAYMENT_TYPES]] = Field(default=[], max_length=3)  # type: ignore[valid-type]
    rates: dict[Literal["reel", "story", "post", "youtube"], Price] = {}  # Only the platform's own kinds are kept.
    email: str = Field(default="", max_length=320)  # Empty keeps the one we have.
    phone: str = Field(default="", max_length=30)
    audience: Audience | None = None
    agreed: bool


class ChatLine(In):
    role: Literal["creator", "assistant"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class ChatIn(In):
    messages: list[ChatLine] = Field(default=[], max_length=40)
    draft: dict = {}  # What the chat has gathered and not yet saved. Only shown to the model, never saved from here.


@router.post("/onboarding")
def onboarding_chat(body: ChatIn, me: CreatorMe, db: Db):
    """One turn of the chat that finishes the profile. Proposes values; the creator saves them with PUT /profile."""
    _, a = me
    c = _mine(db, a)
    cfg = intake.config(db)
    before = intake.llm_spent(db)
    if not classify.configured() or before >= cfg["llm"]["monthlyCapInr"]:
        raise HTTPException(503, "The assistant is resting right now. Use the form instead.")
    shared = c.shared or {}
    from_platform = shared.get("source") == c.platform or bool(a.token)
    known = {
        "handle": c.handle, "platform": c.platform, "followers": c.followers, "name": c.name, "category": c.category, "city": c.city, "state": c.state,
        "gender": c.gender, "languages": c.languages or [], "about": c.summary, "payment_types": c.payment_types or [],
        "rates": {k: v.get("min") for k, v in (c.rate_card or {}).items() if f"rate.{k}" not in (c.estimated or []) and k in onboarding.RATES[c.platform]},
        "contacts_saved": list(vault.masked(db, [c.id])[c.id]), "audience": shared.get("audience") or {},
        "audience_from_platform": from_platform, "reviewer_asked_for": c.review_comment if c.status == "changes" else None,
        "typical_rates": estimate.typical_rates(c.platform, c.followers) if c.followers else {},
        "unsaved_from_this_chat": {k: v for k, v in body.draft.items() if k != "email" and k != "phone"} | {k: "given" for k in ("email", "phone") if body.draft.get(k)},
    }
    db.commit()  # Gives the connection back while the model thinks.
    turn = onboarding.chat([m.model_dump() for m in body.messages], known, c.platform, cfg["categories"], from_platform)
    intake.charge_llm(db, cfg, before, (turn.input_tokens, turn.output_tokens), turn.reply is None)
    if turn.reply is None:
        raise HTTPException(503, "The assistant didn't answer. Try again, or use the form instead.")
    return {"reply": turn.reply, "suggestions": turn.suggestions, "updates": turn.updates}


class ChannelInput(In):
    rates: dict[Literal["reel", "story", "post", "youtube"], Price] = {}
    audience: Audience | None = None


class CombinedProfile(ProfileIn):
    channels: dict[Literal["instagram", "youtube"], ChannelInput] = Field(min_length=1, max_length=2)


@router.put("/profile/all")
def save_profile(body: CombinedProfile, me: CreatorMe, db: Db, request: Request):
    """Validate and save every listed channel in one transaction. Never publish half a form."""
    user, _ = me
    db.refresh(user, with_for_update=True)
    results = []
    for platform, channel in sorted(body.channels.items()):
        account = db.get(CreatorAccount, (user.uid, platform))
        if not account or not account.verified_at or not account.creator_id:
            raise HTTPException(409, "Your connections changed. Reload your profile.")
        values = body.model_dump(exclude={"channels"}) | channel.model_dump()
        results.append(_save(ProfileIn(**values), (user, account), db, request)["state"])
        db.flush()
    db.commit()
    return {"state": "checking" if "checking" in results else results[0]}


@router.put("/profile")
def save(body: ProfileIn, me: CreatorMe, db: Db, request: Request):
    result = _save(body, me, db, request)
    db.commit()
    return result


def _save(body: ProfileIn, me, db: Db, request: Request):
    """Saves the form. The first time, it also publishes."""
    profile, a = me
    c = _mine(db, a, lock=True)
    if c.status in ("rejected", "inactive") and not a.paused_at:
        raise HTTPException(409, f"This profile is closed. {WRITE_TO_US}")
    if not body.agreed:
        raise HTTPException(422, "Tick the box to agree first.")
    if body.category not in intake.config(db)["categories"]:
        raise HTTPException(422, "Pick a category from the list.")
    if not body.city:
        raise HTTPException(422, "Type the city you live in. Brands search by it.")
    if has_contact(f"{body.name}\n{body.about}"):
        raise HTTPException(422, "Leave emails, phone numbers and links out of your name and about text. Brands get your contact after they unlock you.")
    contacts = {k: v.strip() for k, v in (("email", body.email), ("phone", body.phone)) if v.strip()}
    if any("•" in v for v in contacts.values()):
        raise HTTPException(422, "Type the full contact, not the hidden one.")
    if "email" not in contacts and "email" not in vault.masked(db, [c.id])[c.id]:
        raise HTTPException(422, "Add a work email, so brands can reach you.")
    audience = body.audience.model_dump(exclude_none=True) if body.audience else {}
    audience = {k: v for k, v in audience.items() if v not in ({}, [])}
    source = (c.shared or {}).get("source")
    if source == "instagram":  # Instagram's own numbers stay.
        audience = {}
    elif source == "youtube":  # YouTube's own numbers stay. It has no cities, so those are theirs to type.
        audience = {**c.shared["audience"], **({"cities": audience.get("cities", [])} if body.audience is not None else {})}
    elif a.token:  # Connected, but the platform hasn't shared it yet: only the platform may fill it in. YouTube never gives cities.
        audience = {"cities": audience["cities"]} if c.platform == "youtube" and audience.get("cities") else {}
    rates = {k: v for k, v in body.rates.items() if k in estimate.KEYS[c.platform]}
    save_shared(db, c, rates=rates, audience=audience, contacts=contacts, method="The creator agreed in their own portal", actor=profile.uid, source=source if audience else None)
    old = c.category
    c.name, c.category, c.city, c.state, c.gender, c.languages, c.summary = body.name, body.category, body.city, body.state_name, body.gender, body.languages, body.about
    c.niches = list(dict.fromkeys([body.category, *(n for n in c.niches or [] if n != old)]))
    c.payment_types = body.payment_types or c.payment_types
    c.estimated = [k for k in c.estimated or [] if k not in ("city", "state", "gender", "paymentTypes")]  # Their own word now.
    c.flags = [f for f in c.flags or [] if "brand account" in f]  # The rest asked an admin for a category, and they've picked one.
    if c.status in ("draft", "changes"):
        now = datetime.now(timezone.utc)
        to = "pending" if c.flags or c.status == "changes" else "live"
        c.field_comments, c.review_comment, c.added_at = {}, None, now
        if to == "live":
            c.approved_at = now
        move(db, c, to, profile.uid, "Published by the creator")
    for o in _others(db, a):  # The same person on their other platform.
        o.name, o.city, o.state, o.gender, o.languages = c.name, c.city, c.state, c.gender, c.languages
        o.payment_types = c.payment_types
        o.estimated = [k for k in o.estimated or [] if k not in ("city", "state", "gender", "paymentTypes")]
        for kind, value in contacts.items():
            vault.put(db, o.id, kind, value, "creator", profile.uid)
    log(db, f"@{c.handle}", "creator", "Creator profile saved", f"@{c.handle}: {', '.join([*(f'{k} price' for k in rates), *contacts]) or 'details'}", request)
    return {"state": _state(a, c)}


class VisibleIn(In):
    visible: bool


@router.post("/visibility", status_code=204)
def visibility(body: VisibleIn, me: CreatorMe, db: Db, request: Request):
    profile, a = me
    c = _mine(db, a, lock=True)
    if body.visible != bool(a.paused_at) or not body.visible and c.status != "live":
        raise HTTPException(409, "Refresh the page. This has already changed.")
    now = datetime.now(timezone.utc)
    a.paused_at, c.archived_at = (None, None) if body.visible else (now, now)
    move(db, c, "live" if body.visible else "inactive", profile.uid, "Shown again by the creator" if body.visible else "Hidden by the creator")
    log(db, f"@{c.handle}", "creator", "Creator profile shown" if body.visible else "Creator profile hidden", f"@{c.handle}", request)
    db.commit()


@router.get("/report")
def report(me: CreatorMe, db: Db):
    """What a brand sees after unlocking them, without the contacts, which are their own. Their other platform comes along, as for a brand."""
    c = _mine(db, me[1])
    out = for_client(c, None, True, joined=True)
    out.also = [for_client(o, None, True, joined=True) for o in _others(db, me[1])]
    return out


PREVIEW = ("preview", "brand view")  # What the ticket's encryption is bound to.
PREVIEW_TTL = timedelta(minutes=30)


class TicketIn(In):
    ticket: str = Field(min_length=10, max_length=2_000)


@router.post("/preview")
def preview_link(me: CreatorMe, db: Db):
    """A private link to their page on the brands' site, drawn by the same code a brand's copy is. It opens for 30 minutes."""
    ticket = vault.encrypt(*PREVIEW, json.dumps({"at": datetime.now(timezone.utc).isoformat(), "id": _mine(db, me[1]).id}))
    # After the #, so browsers never send it to a server or in a Referer header.
    return {"url": f"{SITE_URL}/preview#{ticket}"}


@router.post("/preview/open")
def open_preview(body: TicketIn, db: Db):
    """Their page as a brand sees it after unlocking, without the contacts. Nobody similar is suggested."""
    try:
        t = json.loads(vault.decrypt_value(*PREVIEW, body.ticket))
    except Exception:  # A changed or made-up ticket fails decryption.
        raise HTTPException(410, "This link has expired. Open it again from your profile.")
    c = db.get(Creator, t["id"])
    if not c or datetime.fromisoformat(t["at"]) < datetime.now(timezone.utc) - PREVIEW_TTL:
        raise HTTPException(410, "This link has expired. Open it again from your profile.")
    viewer = for_client(c, None, True, joined=True)
    a = db.scalar(select(CreatorAccount).where(CreatorAccount.creator_id == c.id))
    viewer.also = [for_client(o, None, True, joined=True) for o in (_others(db, a) if a else [])]
    peers = list(db.scalars(select(Creator).where(Creator.status == "live", Creator.category == c.category)))
    return creators.detail(db, c, viewer, peers, [])


# Leaving ----------------------------------------------------------------------------------------------------------------


def _leave(db: Db, a: CreatorAccount, why: str, request: Request) -> None:
    """Takes the creator out of Discover and deletes what they gave us. Public numbers stay, so nobody adds them again by mistake."""
    with elevated(db):
        if c := a.creator_id and db.get(Creator, a.creator_id, with_for_update=True):
            end_all(db, c, "They closed their Creolytics profile.")
            before, c.status = c.status, "changes"  # The database deletes contacts only from an entry that is open for changes.
            db.flush()
            db.execute(delete(ContactItem).where(ContactItem.creator_id == c.id))
            c.status = before
            c.shared, c.page, c.consent = None, None, {"given": False, "date": datetime.now(timezone.utc).date().isoformat(), "method": LEFT}
            c.summary, c.ai, c.media_kit = "", None, None
            if before != "rejected":
                c.archived_at = datetime.now(timezone.utc)
                move(db, c, "inactive", a.uid, LEFT)
            alert(db, "Creator left", f"@{c.handle}: {why}. Their contacts and what they told us are deleted.", request=request)
        uid = a.uid
        if a.platform == "youtube" and a.token:
            youtube_login.revoke(vault.decrypt_value(uid, "yt_token", a.token))
        db.delete(a)
        db.flush()
        if not db.scalar(select(CreatorAccount.uid).where(CreatorAccount.uid == uid).limit(1)):
            db.get(Profile, uid).whatsapp = None  # Nothing left to tell them about.
        audit(db, uid, "creator", "Creator account deleted", why, request=request, actor_id=uid)
        db.commit()


@router.delete("/platform", status_code=204)
def disconnect(me: CreatorMe, db: Db, request: Request):
    """Lets go of the account or channel on show (?platform=), so another can be connected. The login and its other platform stay."""
    _leave(db, me[1], "Disconnected in the portal", request)


@router.delete("/account", status_code=204)
def leave(me: CreatorMe, db: Db, request: Request):
    """Every platform of the login: deleting the profile means all of it."""
    for a in list(db.scalars(select(CreatorAccount).where(CreatorAccount.uid == me[0].uid))):
        _leave(db, a, "Deleted in the portal", request)


async def signed(request: Request) -> str:
    form = parse_qs((await request.body())[:10_000].decode("utf-8", "replace"))
    user = instagram_login.signed_user(form.get("signed_request", [""])[0])
    if not user:
        raise HTTPException(400, "Not signed by Meta.")
    return user


MetaUser = Annotated[str, Depends(signed)]


def _by_meta_id(db: Db, user: str) -> CreatorAccount | None:
    return db.scalar(select(CreatorAccount).where(or_(CreatorAccount.ig_scoped_id == user, CreatorAccount.ig_user_id == user)))


@router.post("/instagram/deauthorize")
def deauthorized(user: MetaUser, db: Db):
    """Meta calls this when someone removes our app in their Instagram settings. Their listing stays; our access ends."""
    if a := _by_meta_id(db, user):
        a.token = None
        db.commit()
    return {"ok": True}


@router.post("/instagram/delete")
def deletion(user: MetaUser, db: Db, request: Request):
    """Meta calls this when someone asks it to have their data deleted. It wants a page and a code to show them."""
    if a := _by_meta_id(db, user):
        _leave(db, a, "Deletion asked through Instagram", request)
    code = secrets.token_hex(8)
    return {"url": f"{CREATOR_URL}/deleted?code={code}", "confirmation_code": code}
