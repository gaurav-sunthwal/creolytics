"""What analysts and admins may write to a creator. Anything else in a request body is ignored."""

from typing import Any

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from sqlalchemy.orm import Session

from app.models import Creator, CreatorContact

CONTACT = {"email", "phone", "notes", "dm_proof"}
Short = Field(default=None, min_length=1, max_length=200)


class CreatorPatch(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    name: str | None = Short
    handle: str | None = Field(default=None, pattern=r"^[A-Za-z0-9._]{1,30}$")
    category: str | None = Short
    city: str | None = Short
    tier: str | None = Short
    languages: list[str] | None = Field(default=None, max_length=12)
    gender: str | None = Short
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
    recent_posts: list[dict[str, Any]] | None = Field(default=None, max_length=24)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=30)
    notes: str | None = Field(default=None, max_length=4000)
    dm_proof: str | None = Field(default=None, max_length=4000)


# Numbers that can honestly be unknown may be sent as null; everything else must be there for a new creator.
REQUIRED = {"name", "handle", "category", "city", "tier", "languages", "gender", "followers", "posts", "rate_per_reel"}


def check_new(body: CreatorPatch) -> None:
    if missing := REQUIRED - {k for k in body.model_fields_set if getattr(body, k) is not None}:
        raise HTTPException(422, f"Fill in: {', '.join(sorted(missing))}.")


def apply(db: Session, creator: Creator, body: CreatorPatch) -> None:
    """Writes only the fields the request sent. Contact details go to their own table."""
    sent = body.model_dump(exclude_unset=True)
    if "handle" in sent:
        sent["handle"] = sent["handle"].lstrip("@").lower()
    with db.no_autoflush:  # A new creator isn't complete yet, so it must not be saved by this lookup.
        contact = db.get(CreatorContact, creator.id) or CreatorContact(creator_id=creator.id)
    for key, value in sent.items():
        if key in CONTACT:
            setattr(contact, key, value or "")
        elif key in REQUIRED and value is None:
            continue  # Required fields can't be cleared.
        else:
            setattr(creator, key, value)
    db.add(contact)
