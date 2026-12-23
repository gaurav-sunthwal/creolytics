"""What people may write to a creator. Anything not declared here is ignored, so an analyst can't set a number or a status."""

import datetime as dt
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import contacts as vault, estimate, intake
from app.db import elevated
from app.models import Creator, CreatorContact
from app.platforms.instagram import parse as parse_handle
from app.rules import canonical_category

Short = Field(default=None, min_length=1, max_length=200)
CONTENT_TYPES = ("reels", "static", "carousels", "long_video", "stories")
PAYMENT_TYPES = ("barter", "performance", "paid")
RATE_KEYS = ("reel", "story", "post", "youtube")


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
    """The creator form. Only the fields sent are changed. Numbers aren't here: they come from the platform."""

    name: str | None = Short
    category: str | None = Short
    summary: str | None = Field(default=None, max_length=1000)
    instagram_url: str | None = Field(default=None, max_length=300)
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
    """An admin edit: the form plus the numbers and labels only admins set."""

    handle: str | None = Field(default=None, pattern=r"^@?[A-Za-z0-9._]{1,30}$")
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
    "name", "summary", "youtube_url", "niches", "sub_niche", "content_types", "languages", "city", "state", "gender", "payment_types",
    "tier", "followers", "posts", "avg_reel_views", "engagement_rate", "fake_follower_pct", "quality_score",
    "follower_growth_30d", "rate_per_reel", "rate_per_story", "is_rising",
}


def set_category(db: Session, creator: Creator, category: str) -> None:
    """For a creator added from a link: the category must be on the list and have room."""
    if not creator.external_id:
        creator.category = canonical_category(category)
        return
    cfg = intake.config(db)
    if category not in cfg["categories"]:
        raise HTTPException(422, "Pick a category from the list.")
    with elevated(db):  # Counting needs every analyst's creators.
        # Its own place counts already if it is in this category and not archived.
        mine = creator.category == category and creator.status not in ("rejected", "inactive")
        full = None if mine else intake.quota_full(db, cfg, creator.platform, category)
    if full:
        raise HTTPException(409, full.split(" — ")[0] + ". Pick another category, or ask the admin to raise its limit in Settings.")
    creator.niches = [category, *(n for n in creator.niches if n not in (category, creator.category))]
    creator.category = category


def apply(db: Session, creator: Creator, body: CreatorPatch, actor_id: str) -> None:
    """Writes only the fields the request sent. Contacts are encrypted; notes go to their own table."""
    sent = body.model_dump(exclude_unset=True)
    before, rates_before = estimate.values(creator), (creator.rate_per_reel, creator.rate_per_story)
    if (category := sent.pop("category", None)) and category != creator.category:
        set_category(db, creator, category)
        creator.flags = [f for f in creator.flags if not f.startswith("AI now suggests")]
    if (url := sent.pop("instagram_url", None)) is not None or (url := sent.pop("handle", None)) is not None:
        if creator.external_id:
            raise HTTPException(422, "The handle comes from the platform and can't be edited.")
        if not (handle := parse_handle(url)):
            raise HTTPException(422, "This isn't a valid Instagram profile link.")
        creator.handle, creator.instagram_url = handle, f"https://www.instagram.com/{handle}/"
    for key in PLAIN & sent.keys():
        if sent[key] is not None:
            setattr(creator, key, sent[key].strip() if isinstance(sent[key], str) else sent[key])
    if sent.get("niches") and not creator.external_id:
        creator.category = canonical_category(sent["niches"][0])  # Brands still filter on one category.
    if "niches" in sent and creator.external_id:  # The main category always comes first.
        creator.niches = list(dict.fromkeys(n for n in (creator.category, *(sent["niches"] or [])) if n))
    if "rate_card" in sent:
        creator.rate_card = {k: v for k, v in (sent["rate_card"] or {}).items() if v.get("min") is not None or v.get("max") is not None}
    if "collabs" in sent:
        creator.collabs = sent["collabs"] or []
    if "consent" in sent:
        c = sent["consent"]
        creator.consent = c and {"given": c["given"], "date": c["date"].isoformat() if c.get("date") else None, "method": c.get("method", "")}
    if creator.external_id:  # The admin screen edits one number per rate. Keep the rate card in step with it.
        for key, column, old in ((estimate.main_rate(creator), "rate_per_reel", rates_before[0]), ("story", "rate_per_story", rates_before[1])):
            new = getattr(creator, column)
            if column in sent and new != old:
                creator.rate_card = {**{k: v for k, v in creator.rate_card.items() if k != key}, **({key: {"min": new, "max": new}} if new else {})}
    after = estimate.values(creator)
    creator.estimated = [k for k in creator.estimated or [] if after.get(k) == before.get(k)]  # A person has changed the others.
    estimate.sync_rates(creator)
    db.add(creator)
    db.flush()  # The contact rows need the creator to exist.
    legacy = {k: {"value": sent[k], "source": vault.sources(db, creator.id).get(k, "other")} for k in ("email", "phone") if sent.get(k)}
    for kind, c in {**(sent.get("contacts") or {}), **legacy}.items():
        if "•" in c["value"]:  # A masked value sent back would overwrite the real one.
            raise HTTPException(422, "Type the full contact value, not the hidden one.")
        if not c["value"].strip() and creator.external_id:
            continue  # Contacts on a saved creator can be replaced, not removed.
        if c["value"].strip() and (why := vault.valid(kind, c["value"])):
            raise HTTPException(422, why)
        vault.put(db, creator.id, kind, c["value"], c.get("source", "creator"), actor_id)
    if {"notes", "dm_proof"} & sent.keys():
        row = db.get(CreatorContact, creator.id) or CreatorContact(creator_id=creator.id)
        for key in ("notes", "dm_proof"):
            if sent.get(key) is not None:
                setattr(row, key, sent[key])
        db.add(row)


def handle_taken(db: Session, platform: str, handle: str, exclude: str) -> bool:
    q = select(Creator.id).where(Creator.platform == platform, Creator.id != exclude, func.lower(Creator.handle) == handle.lower(), Creator.status != "rejected")
    return db.scalar(q.limit(1)) is not None
