"""A link a creator opens without an account, to share their own price, audience and contact. Design: docs/logic/creator-link.md.

The token is the only key. It travels in request bodies, never in a path, so it doesn't end up in logs, and only its hash is stored.
"""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, StringConstraints, field_validator, model_validator
from sqlalchemy import update

from app import contacts as vault, estimate
from app.auth import AdminMe, AnalystMe, Db, require, self_managed
from app.config import SITE_URL
from app.creator_input import In
from app.models import Creator, CreatorLink, Profile
from app.routers.analyst import _own
from app.views import IST, audit, ms

router = APIRouter(tags=["creator links"])
DAYS = 14
AGES = ("13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+")
Percent = Annotated[float, Field(ge=0, le=100)]
Price = Annotated[int, Field(ge=1, le=100_000_000)]
CLOSED = "This link has expired or was already used. Ask the person who sent it for a new one."


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _make(db: Db, creator: Creator, me: Profile, request: Request) -> dict:
    if creator.status in ("rejected", "inactive"):
        raise HTTPException(409, "This creator was rejected or archived, so there's nothing to share.")
    if self_managed(db, creator.id):
        raise HTTPException(409, "This creator has their own login and changes these details themselves.")
    now = datetime.now(timezone.utc)
    # Only the newest link works.
    db.execute(update(CreatorLink).where(CreatorLink.creator_id == creator.id, CreatorLink.used_at.is_(None), CreatorLink.expires_at > now).values(expires_at=now))
    token, until = secrets.token_urlsafe(32), now + timedelta(days=DAYS)
    db.add(CreatorLink(token_hash=_hash(token), creator_id=creator.id, created_by=me.uid, expires_at=until))
    audit(db, me.name or me.uid, me.role, "Creator link made", f"@{creator.handle}", request=request, actor_id=me.uid)
    db.commit()
    # After the #, so browsers never send it to a server or in a Referer header.
    return {"url": f"{SITE_URL}/share#{token}", "expiresAt": ms(until)}


@router.post("/analyst/entries/{creator_id}/link")
def analyst_link(creator_id: str, me: AnalystMe, db: Db, request: Request):
    require(db, "Add creators", "analyst")
    return _make(db, _own(db, me, creator_id), me, request)


@router.post("/admin/creators/{creator_id}/link")
def admin_link(creator_id: str, me: AdminMe, db: Db, request: Request):
    if not (creator := db.get(Creator, creator_id)):
        raise HTTPException(404, "This creator doesn't exist.")
    return _make(db, creator, me, request)


# The creator's side: no account, only the token. ------------------------------------------------------------------------


class TokenIn(In):
    token: str = Field(min_length=20, max_length=100)


class City(In):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    pct: Percent


class Audience(In):
    women: Percent | None = None
    men: Percent | None = None
    ages: dict[Literal[AGES], Percent] = {}  # type: ignore[valid-type]
    cities: list[City] = Field(default=[], max_length=5)

    @model_validator(mode="after")
    def adds_up(self):
        # Platforms round each number, so a total can land a little over 100.
        for what, total in (("Women and men", (self.women or 0) + (self.men or 0)), ("The ages", sum(self.ages.values())), ("The cities", sum(c.pct for c in self.cities))):
            if total > 102:
                raise ValueError(f"{what} add up to more than 100%.")
        return self


class ShareIn(TokenIn):
    rates: dict[Literal["reel", "story", "youtube"], Price] = {}
    audience: Audience = Audience()
    email: str = Field(default="", max_length=320)
    phone: str = Field(default="", max_length=30)
    agreed: bool

    @field_validator("agreed")
    @classmethod
    def must_agree(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Tick the box to agree first.")
        return v


def _open(db: Db, token: str, lock: bool = False) -> tuple[CreatorLink, Creator]:
    link = db.get(CreatorLink, _hash(token), with_for_update=lock)
    creator = link and db.get(Creator, link.creator_id)
    # One answer for every kind of dead link, so guessing teaches nothing.
    if not link or link.used_at or link.expires_at <= datetime.now(timezone.utc) or creator.status in ("rejected", "inactive"):
        raise HTTPException(410, CLOSED)
    return link, creator


@router.post("/creator-link/open")
def open_link(body: TokenIn, db: Db):
    """Only what is already public. Our estimates, score and the contacts we hold are never shown here."""
    link, c = _open(db, body.token)
    return {"name": c.name, "handle": c.handle, "platform": c.platform, "expiresAt": ms(link.expires_at)}


def save_shared(db: Db, c: Creator, *, rates: dict[str, int], audience: dict, contacts: dict[str, str], method: str, actor: str, source: str | None = None) -> None:
    """What a creator tells us about themselves, on their link or in their portal. Empty parts leave what we had."""
    for kind, value in contacts.items():
        if why := vault.valid(kind, value):
            raise HTTPException(422, why)
    now = datetime.now(timezone.utc)
    before = c.shared or {}
    if before.get("source") in ("instagram", "youtube") and source != before.get("source"):
        audience = {}  # A manual share link cannot replace provider-reported demographics.
    c.shared = {**before, "at": now.isoformat(), "rates": {**before.get("rates", {}), **rates}, **({"audience": audience, "source": source} if audience else {"audience": before.get("audience", {})})}
    c.rate_card = {**(c.rate_card or {}), **{k: {"min": v, "max": v} for k, v in rates.items()}}
    c.estimated = [k for k in c.estimated or [] if k.removeprefix("rate.") not in rates]
    estimate.sync_rates(c)
    c.consent = {"given": True, "date": now.astimezone(IST).date().isoformat(), "method": method}
    for kind, value in contacts.items():
        vault.put(db, c.id, kind, value, "creator", actor)


@router.post("/creator-link/share", status_code=204)
def share(body: ShareIn, db: Db, request: Request):
    link, c = _open(db, body.token, lock=True)
    rates = {k: v for k, v in body.rates.items() if k in estimate.KEYS[c.platform]}
    audience = body.audience.model_dump(exclude_none=True)
    audience = {k: v for k, v in audience.items() if v not in ({}, [])}
    contacts = {k: v.strip() for k, v in (("email", body.email), ("phone", body.phone)) if v.strip()}
    if not rates and not audience:
        raise HTTPException(422, "Add your price or your audience numbers first.")
    save_shared(db, c, rates=rates, audience=audience, contacts=contacts, method="The creator agreed on their own link", actor="creator-link")
    link.used_at = datetime.now(timezone.utc)
    shared = [*(f"{k} price" for k in rates), *(["audience"] if audience else []), *contacts]
    audit(db, f"@{c.handle}", "system", "Creator shared details", f"@{c.handle}: {', '.join(shared)}", request=request, actor_id="creator-link")
    db.commit()
