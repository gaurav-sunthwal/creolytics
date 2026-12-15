"""What analysts and admins may write to a creator, and the checks before an entry can be submitted.

Anything not declared here is ignored. Analysts send EntryIn; stats are fetched, never typed. Admins send CreatorPatch.
"""

import re
import datetime as dt
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import contacts as vault
from app.models import Creator, CreatorContact

Short = Field(default=None, min_length=1, max_length=200)
CONTENT_TYPES = ("reels", "static", "carousels", "long_video", "stories")
PAYMENT_TYPES = ("barter", "performance", "paid")
RATE_KEYS = ("reel", "story", "post", "youtube")
HANDLE = re.compile(r"^[a-z0-9._]{1,30}$")


def parse_handle(url_or_handle: str) -> str | None:
    """instagram.com/Some.One/, @some.one or some.one → "some.one". None if it isn't an Instagram profile."""
    s = url_or_handle.strip()
    if m := re.match(r"^(?:https?://)?(?:www\.|m\.)?instagram\.com/([^/?#]+)/?(?:[?#].*)?$", s, re.I):
        s = m.group(1)
    elif "/" in s:
        return None
    s = s.lstrip("@").lower()
    return s if HANDLE.match(s) and s not in ("p", "reel", "reels", "explore", "stories") else None


class In(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore")


class ContactIn(In):
    value: str = Field(max_length=320)
    source: Literal["creator", "agency", "bio", "other"] = "creator"


class Range(In):
    min: int | None = Field(default=None, ge=0, le=100_000_000)
    max: int | None = Field(default=None, ge=0, le=100_000_000)


class Collab(In):
    brand: str = Field(min_length=1, max_length=200)
    link: str = Field(default="", max_length=500)


class Consent(In):
    given: bool
    date: dt.date | None = None
    method: str = Field(default="", max_length=200)


class EntryIn(In):
    """The analyst's form. Every field is optional so a draft can be saved half-filled; submit checks the rest."""

    instagram_url: str | None = Field(default=None, max_length=300)
    name: str | None = Short
    youtube_url: str | None = Field(default=None, max_length=300)
    niches: list[str] | None = Field(default=None, max_length=8)
    sub_niche: str | None = Field(default=None, max_length=100)
    content_types: list[Literal[CONTENT_TYPES]] | None = None  # type: ignore[valid-type]
    languages: list[str] | None = Field(default=None, max_length=12)
    city: str | None = Field(default=None, max_length=60)
    state: str | None = Field(default=None, max_length=60)
    gender: str | None = Field(default=None, max_length=12)
    payment_types: list[Literal[PAYMENT_TYPES]] | None = None  # type: ignore[valid-type]
    rate_card: dict[Literal[RATE_KEYS], Range] | None = None  # type: ignore[valid-type]
    collabs: list[Collab] | None = Field(default=None, max_length=30)
    contacts: dict[Literal[vault.TYPES], ContactIn] | None = None  # type: ignore[valid-type]
    consent: Consent | None = None
    notes: str | None = Field(default=None, max_length=4000)


class CreatorPatch(EntryIn):
    """An admin edit: the analyst's fields plus the numbers and labels only admins set."""

    handle: str | None = Field(default=None, pattern=r"^@?[A-Za-z0-9._]{1,30}$")
    category: str | None = Short
    tier: str | None = Short
    followers: int | None = Field(default=None, ge=0)
    posts: int | None = Field(default=None, ge=0)
    avg_reel_views: int | None = Field(default=None, ge=0)
    engagement_rate: float | None = Field(default=None, ge=0, le=100)
    fake_follower_pct: float | None = Field(default=None, ge=0, le=100)
    quality_score: int | None = Field(default=None, ge=0, le=100)
    follower_growth_30d: float | None = Field(default=None, alias="followerGrowth30d")
    rate_per_reel: int | None = Field(default=None, ge=0)
    rate_per_story: int | None = Field(default=None, ge=0)
    is_rising: bool | None = None
    email: str | None = Field(default=None, max_length=320)  # Older admin screens send these two directly.
    phone: str | None = Field(default=None, max_length=30)
    dm_proof: str | None = Field(default=None, max_length=4000)


# Plain columns either form may set as sent.
PLAIN = {
    "name", "youtube_url", "niches", "sub_niche", "content_types", "languages", "city", "state", "gender", "payment_types",
    "category", "tier", "followers", "posts", "avg_reel_views", "engagement_rate", "fake_follower_pct", "quality_score",
    "follower_growth_30d", "rate_per_reel", "rate_per_story", "is_rising",
}


def apply(db: Session, creator: Creator, body: EntryIn, actor_id: str) -> None:
    """Writes only the fields the request sent. Contacts are encrypted; notes go to their own table."""
    sent = body.model_dump(exclude_unset=True)
    if (url := sent.pop("instagram_url", None)) is not None or (url := sent.pop("handle", None)) is not None:
        if not (handle := parse_handle(url)):
            raise HTTPException(422, "This isn't a valid Instagram profile link.")
        creator.handle, creator.instagram_url = handle, f"https://www.instagram.com/{handle}/"
    for key in PLAIN & sent.keys():
        if sent[key] is not None:
            setattr(creator, key, sent[key].strip() if isinstance(sent[key], str) else sent[key])
    if sent.get("niches"):
        creator.category = sent["niches"][0]  # Brands still filter on one category.
    if "rate_card" in sent:
        creator.rate_card = {k: v for k, v in (sent["rate_card"] or {}).items() if v.get("min") is not None or v.get("max") is not None}
        reel = creator.rate_card.get("reel") or {}
        creator.rate_per_reel = reel.get("min") or reel.get("max") or creator.rate_per_reel or 0
    if "collabs" in sent:
        creator.collabs = sent["collabs"] or []
    if "consent" in sent:
        c = sent["consent"]
        creator.consent = c and {"given": c["given"], "date": c["date"].isoformat() if c.get("date") else None, "method": c.get("method", "")}
    db.add(creator)
    db.flush()  # The contact rows need the creator to exist.
    legacy = {k: {"value": sent[k], "source": vault.sources(db, creator.id).get(k, "other")} for k in ("email", "phone") if sent.get(k)}
    for kind, c in {**(sent.get("contacts") or {}), **legacy}.items():
        if "•" in c["value"]:  # A masked value sent back would overwrite the real one.
            raise HTTPException(422, "Type the full contact value, not the hidden one.")
        if c["value"].strip() and (why := vault.valid(kind, c["value"])):
            raise HTTPException(422, why)
        vault.put(db, creator.id, kind, c["value"], c.get("source", "creator"), actor_id)
    if {"notes", "dm_proof"} & sent.keys():
        row = db.get(CreatorContact, creator.id) or CreatorContact(creator_id=creator.id)
        for key in ("notes", "dm_proof"):
            if sent.get(key) is not None:
                setattr(row, key, sent[key])
        db.add(row)


def handle_taken(db: Session, handle: str, exclude: str | None = None) -> bool:
    q = select(Creator.id).where(func.lower(Creator.handle) == handle.lower(), Creator.status != "rejected")
    return db.scalar((q.where(Creator.id != exclude) if exclude else q).limit(1)) is not None


def submit_errors(db: Session, creator: Creator) -> list[str]:
    """Why this entry can't be submitted yet. Empty when it can."""
    errors = []
    if not creator.handle:
        errors.append("Add the creator's Instagram profile link.")
    elif creator.stats_unavailable and creator.stats_unavailable.startswith("not_found"):
        errors.append("This Instagram account doesn't exist.")
    if not creator.niches:
        errors.append("Pick at least one niche.")
    if not creator.city:
        errors.append("Add the city.")
    have = vault.masked(db, [creator.id])[creator.id]
    if not {"email", "phone", "whatsapp", "manager_email", "manager_phone"} & have.keys():
        errors.append("Add at least one contact.")
    if not creator.consent or creator.consent.get("given") is None:
        errors.append("Answer whether the creator agreed to be listed.")
    if creator.handle and handle_taken(db, creator.handle, exclude=creator.id):
        errors.append(DUPLICATE)
    return errors


DUPLICATE = "Already in database — do not add."


def quality_flags(creator: Creator, settings: dict, contact_sources: dict[str, str]) -> list[str]:
    """Warnings for the reviewer. They never block a submit. Thresholds: docs/logic/quality-flags.md."""
    q = {"minFollowers": 5000, "minEngagement": 0.5, "maxEngagement": 15.0, **settings.get("quality", {})}
    flags = []
    if creator.stats_unavailable:
        flags.append("Stats unavailable: " + creator.stats_unavailable.split(":", 1)[-1].strip())
    elif creator.followers < q["minFollowers"]:
        flags.append(f"Under {q['minFollowers']:,} followers")
    if creator.engagement_rate is not None and not creator.stats_unavailable:
        if creator.engagement_rate < q["minEngagement"]:
            flags.append(f"Engagement unusually low ({creator.engagement_rate}%)")
        elif creator.engagement_rate > q["maxEngagement"]:
            flags.append(f"Engagement unusually high ({creator.engagement_rate}%), possible bought followers")
    if "other" in contact_sources.values():
        flags.append("A contact's source is \"other\"")
    if creator.consent and not creator.consent.get("given"):
        flags.append("Creator did not agree to be listed")
    return flags
