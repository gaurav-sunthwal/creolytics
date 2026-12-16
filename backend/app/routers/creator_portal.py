"""The creator's own side: prove an Instagram account, fill in a profile, publish it. Design: docs/creator-portal.md.

A creator reaches only the record their login is linked to. Row-level security repeats that in Postgres (migration 0008).
"""

import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from urllib.parse import parse_qs

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import Field, StringConstraints
from sqlalchemy import delete, func, or_, select

from app import contacts as vault, estimate, intake
from app.auth import CreatorMe, Db, sign_in_token
from app.config import CREATOR_URL
from app.creator_input import PAYMENT_TYPES, In
from app.db import SessionLocal, elevated
from app.deals import has_contact
from app.models import ContactItem, Creator, CreatorAccount, CreatorRequest, Deal, Profile, Shortlist, ShortlistItem, Unlock
from app.platforms import PublicProfile, Unavailable, instagram, instagram_login
from app.routers.creator_links import Audience, Price, save_shared
from app.routers.deals import end_all
from app.rules import for_client
from app.views import alert, audit, log, move, ms

router = APIRouter(prefix="/creator", tags=["creator portal"])
WAIT = timedelta(seconds=15)  # Between checks: each one uses up our hourly allowance with Instagram.
LEFT = "The creator asked to be removed"
WRITE_TO_US = "Write to us and we'll look at it."
TAKEN = "This Instagram account is already connected to another login. Log in with that one, or write to us."


def _say(a: CreatorAccount, problem: str | None) -> None:
    a.problem = problem and problem[:300]


# Proving the account ----------------------------------------------------------------------------------------------------


def _read(db: Db, a: CreatorAccount) -> PublicProfile:
    now = datetime.now(timezone.utc)
    if a.tried_at and now - a.tried_at < WAIT:
        raise HTTPException(429, "We just checked. Wait a few seconds and try again.")
    a.tried_at = now
    return intake.fetch(db, "instagram", a.handle)  # Commits first.


def _prove(db: Db, a: CreatorAccount, proof: str, ig_user_id: str) -> None:
    with elevated(db):
        if db.scalar(select(CreatorAccount.uid).where(CreatorAccount.ig_user_id == ig_user_id, CreatorAccount.uid != a.uid)):
            raise HTTPException(409, TAKEN)
    if a.creator_id and a.ig_user_id not in (None, ig_user_id):
        raise HTTPException(409, f"This login already runs @{a.handle}. Delete that profile in Settings first, or use another login.")
    a.ig_user_id, a.proof, a.verified_at, a.code = ig_user_id, proof, datetime.now(timezone.utc), None


def _list(db: Db, me: Profile, a: CreatorAccount, p: PublicProfile, request: Request) -> None:
    """Gives a proven account its record: the one we already have, or a new draft. Says why in a.problem when it can't."""
    cfg = intake.config(db)
    _say(a, None)
    a.handle = p.handle
    with elevated(db):  # A record an analyst added isn't theirs to see until it is linked.
        same = or_(Creator.external_id == p.external_id, func.lower(Creator.handle) == p.handle.lower())
        found = list(db.scalars(select(Creator).where(Creator.platform == "instagram", same)))
        # The platform's id decides. A record typed by hand has none, so its handle does.
        c = next((x for x in found if x.external_id == p.external_id), None) or next((x for x in found if not x.external_id and x.status != "rejected"), None)
        came_back = bool(c and c.status == "inactive" and (c.consent or {}).get("method") == LEFT)
        if c and (c.status == "rejected" or c.status == "inactive" and not came_back and c.id != a.creator_id):
            _say(a, f"We've looked at this account before and can't list it. {WRITE_TO_US}")
            db.commit()
            return
        if c is None or came_back:
            if no := intake.refusal(p, cfg, "instagram"):
                _say(a, no.message)
                db.commit()
                return
        if c is None:
            made = intake.save(db, me, "instagram", p, cfg, themselves=True)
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
        audit(db, f"@{c.handle}", "creator", "Creator connected", f"@{c.handle}, proved with {a.proof}", request=request, actor_id=me.uid)
        db.commit()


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


def _log_in(code: str) -> instagram_login.Login:
    if not instagram_login.configured():
        raise HTTPException(503, "Instagram login isn't switched on yet. Use a code in your bio instead.")
    try:
        return instagram_login.log_in(code)
    except Unavailable as e:
        raise HTTPException(409, e.message)


@router.get("/instagram/url")
def instagram_url():
    """Public: the sign-in page reads it. Null hides the Instagram button."""
    return {"url": instagram_login.authorize_url()}


@router.post("/instagram/login")
def instagram_sign_in(body: CodeIn, tasks: BackgroundTasks, db: Db, request: Request):
    """Public: signs up or signs in with Instagram alone. The same account always opens the same login."""
    got = _log_in(body.code)
    a = db.scalar(select(CreatorAccount).where(CreatorAccount.ig_user_id == got.user_id))
    uid = a.uid if a else f"ig_{got.user_id}"
    me = db.get(Profile, uid)
    if not me:
        db.add(me := Profile(uid=uid, name=got.name[:200] or got.handle, role="creator"))
        db.flush()
    if me.status == "suspended":
        raise HTTPException(403, "Your account is suspended.")
    if not a:
        a = db.get(CreatorAccount, uid) or CreatorAccount(uid=uid, handle="")
        db.add(a)
    _keep_login(db, a, got)
    db.commit()
    if not a.creator_id:
        _connect(db, me, a, request)
    tasks.add_task(refresh_audience, uid)
    return {"token": sign_in_token(uid)}


@router.post("/instagram/connect", status_code=204)
def instagram_connect(body: CodeIn, me: CreatorMe, tasks: BackgroundTasks, db: Db, request: Request):
    """Adds Instagram to a login made with an email address."""
    profile, a = me
    _keep_login(db, a, _log_in(body.code))
    db.commit()
    if not a.creator_id:
        _connect(db, profile, a, request)
    tasks.add_task(refresh_audience, a.uid)


class HandleIn(In):
    handle: str = Field(min_length=1, max_length=300)


@router.post("/bio-code")
def bio_code(body: HandleIn, me: CreatorMe, db: Db):
    _, a = me
    if a.creator_id:
        raise HTTPException(409, f"This login already runs @{a.handle}.")
    if not (handle := instagram.parse(body.handle)):
        raise HTTPException(422, "Type your Instagram name, like riddhi.styles, or paste the link to your profile.")
    if handle != a.handle or not a.code:
        a.handle, a.code = handle, f"creo-{secrets.token_hex(4)}"
        a.ig_user_id = a.proof = a.verified_at = a.token = None  # A new name needs its own proof.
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
        raise HTTPException(409, f"The code isn't in @{a.handle}'s bio yet. Save your bio, wait a minute and check again.")
    _prove(db, a, "bio", p.external_id)
    _list(db, profile, a, p, request)


@router.post("/recheck", status_code=204)
def recheck(me: CreatorMe, db: Db, request: Request):
    """For someone who was too small, or whose numbers we couldn't read."""
    profile, a = me
    if not a.verified_at or a.creator_id:
        raise HTTPException(409, "There is nothing to check.")
    _connect(db, profile, a, request)


def refresh_audience(uid: str) -> None:
    """Their followers' age, gender and cities, read with their own permission. Runs after the response."""
    # shortcut: runs only when the creator signs in or opens the portal, so it can be weeks old. The date is shown to brands. Move it to app.jobs once CONTACT_KEY may live where jobs run.
    with SessionLocal() as db:
        a = db.get(CreatorAccount, uid)
        if not a or not a.token or not a.creator_id:
            return
        now = datetime.now(timezone.utc)
        try:
            token = vault.decrypt_value(uid, "ig_token", a.token)
            if a.token_expires_at and a.token_expires_at - now < timedelta(days=40):  # It lasts 60 days.
                token, a.token_expires_at = instagram_login.renew(token)
                a.token = vault.encrypt(uid, "ig_token", token)
            got = instagram_login.audience(token, a.ig_user_id)
        except Unavailable as e:
            if e.kind == "blocked":  # They took the permission back, or the token ran out.
                a.token = None
            db.commit()
            return
        a.audience_at = now
        if got:
            c = db.get(Creator, a.creator_id, with_for_update=True)
            c.shared = {"rates": {}, **(c.shared or {}), "at": now.isoformat(), "audience": got, "source": "instagram"}
        db.commit()


# Home and profile -------------------------------------------------------------------------------------------------------


@router.post("/join")
def join(me: CreatorMe, db: Db):
    """The portal's first call after signing in. A person we don't know becomes a creator here, not a brand."""
    profile, _ = me
    return {"uid": profile.uid, "email": profile.email, "name": profile.name, "role": profile.role}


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
    if a.token and c and (not a.audience_at or a.audience_at < datetime.now(timezone.utc) - timedelta(days=7)):
        tasks.add_task(refresh_audience, a.uid)
    out = {
        "state": _state(a, c), "handle": a.handle, "code": a.code, "proof": a.proof, "problem": a.problem or (c.review_comment if c and c.status in ("changes", "rejected", "inactive") else None),
        "instagramConnected": bool(a.token), "minFollowers": intake.config(db)["minFollowers"]["instagram"], "name": c and c.name, "followers": c and c.followers, "score": c and c.quality_score,
        "agreed": bool(c and (c.consent or {}).get("given")), "statsAt": c and ms(c.stats_at), "interest": None, "deals": {},
    }
    if c:
        month = datetime.now(timezone.utc) - timedelta(days=30)
        n = lambda q: db.scalar(q) or 0  # noqa: E731
        out["interest"] = {  # Counts only: a brand's plans are its own.
            "unlocked": n(select(func.count()).select_from(Unlock).where(Unlock.creator_id == c.id)),
            "unlockedThisMonth": n(select(func.count()).select_from(Unlock).where(Unlock.creator_id == c.id, Unlock.at >= month)),
            "shortlisted": n(select(func.count(Shortlist.client_id.distinct())).join(ShortlistItem, ShortlistItem.list_id == Shortlist.id).where(ShortlistItem.creator_id == c.id)),
            "asked": n(select(func.count()).select_from(CreatorRequest).where(CreatorRequest.platform == "instagram", CreatorRequest.handle == c.handle.lower())),
        }
        out["deals"] = dict(db.execute(select(Deal.status, func.count()).where(Deal.creator_id == c.id).group_by(Deal.status)).all())
    return out


def _mine(db: Db, a: CreatorAccount, lock: bool = False) -> Creator:
    c = a.creator_id and db.get(Creator, a.creator_id, with_for_update=lock)
    if not c:
        raise HTTPException(409, "Connect your Instagram account first.")
    return c


@router.get("/profile")
def profile(me: CreatorMe, db: Db):
    _, a = me
    c = _mine(db, a)
    guess = set(c.estimated or [])
    rates = {k: (c.rate_card or {}).get(k, {}).get("min") for k in estimate.KEYS["instagram"] if f"rate.{k}" not in guess}
    return {
        "state": _state(a, c), "handle": c.handle, "name": c.name, "category": c.category, "categories": intake.config(db)["categories"], "city": c.city, "stateName": c.state, "gender": c.gender, "languages": c.languages or [],
        "about": c.summary, "paymentTypes": c.payment_types or [], "rates": rates, "typicalRates": estimate.typical_rates("instagram", c.followers) if c.followers else {},
        "contacts": vault.masked(db, [c.id])[c.id], "audience": (c.shared or {}).get("audience") or {}, "audienceSource": (c.shared or {}).get("source"),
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
    rates: dict[Literal["reel", "story", "post"], Price] = {}
    email: str = Field(default="", max_length=320)  # Empty keeps the one we have.
    phone: str = Field(default="", max_length=30)
    audience: Audience | None = None
    agreed: bool


@router.put("/profile")
def save(body: ProfileIn, me: CreatorMe, db: Db, request: Request):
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
    audience = {} if (c.shared or {}).get("source") == "instagram" else {k: v for k, v in audience.items() if v not in ({}, [])}  # Instagram's own numbers stay.
    save_shared(db, c, rates=body.rates, audience=audience, contacts=contacts, method="The creator agreed in their own portal", actor=profile.uid)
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
    log(db, f"@{c.handle}", "creator", "Creator profile saved", f"@{c.handle}: {', '.join([*(f'{k} price' for k in body.rates), *contacts]) or 'details'}", request)
    db.commit()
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
    """What a brand sees after unlocking them, without the contacts, which are their own."""
    c = _mine(db, me[1])
    return for_client(c, None, True, joined=True)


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
            c.summary, c.ai = "", None
            if before != "rejected":
                c.archived_at = datetime.now(timezone.utc)
                move(db, c, "inactive", a.uid, LEFT)
            alert(db, "Creator left", f"@{c.handle}: {why}. Their contacts and what they told us are deleted.", request=request)
        uid = a.uid
        db.delete(a)
        audit(db, uid, "creator", "Creator account deleted", why, request=request, actor_id=uid)
        db.commit()


@router.delete("/account", status_code=204)
def leave(me: CreatorMe, db: Db, request: Request):
    _leave(db, me[1], "Deleted in the portal", request)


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
