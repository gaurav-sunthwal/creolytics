"""Look up: a profile our sites just read from its public page. Keeps one follower count a day and runs the audience checks."""

import os
import secrets
from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Path, Query
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import intake, score
from app.db import get_db
from app.metrics import WINDOW_DAYS, settled
from app.models import LookupReading, SavedLookup
from app.platforms import Post, Unavailable, youtube
from app.routers import live
from app.views import IST

router = APIRouter(tags=["lookups"])
Db = Annotated[Session, Depends(get_db)]
Count = Annotated[int, Field(ge=0, le=10**12)]


class PostIn(BaseModel):
    at: AwareDatetime
    views: Count | None  # None means the page didn't say, or it isn't a video.
    likes: Count | None
    comments: Count | None


class LookupIn(BaseModel):
    platform: Literal["instagram", "youtube", "x", "linkedin"]
    handle: str = Field(min_length=1, max_length=100)
    followers: int = Field(ge=1, le=10**12)
    follows: Count | None
    readAt: AwareDatetime
    posts: list[PostIn] = Field(max_length=50)


def _our_site(key: Annotated[str, Header(alias="X-Lookup-Key")] = "") -> None:
    """Only our own servers may add readings, or anyone could invent a creator's history."""
    ours = os.environ.get("LOOKUP_KEY", "")
    if not ours or not secrets.compare_digest(key.encode(), ours.encode()):
        raise HTTPException(401, "Only our own sites can do this.")


class SavedIn(BaseModel):
    result: dict
    readAt: AwareDatetime


@router.get("/lookups/{platform}/{handle}", dependencies=[Depends(_our_site)])
def saved(platform: str, handle: str, db: Db):
    row = db.get(SavedLookup, (platform, handle.lower()))
    return {"result": row.result, "readAt": row.read_at} if row else None


@router.put("/lookups/{platform}/{handle}", status_code=204, dependencies=[Depends(_our_site)])
def save(platform: Literal["instagram", "youtube", "x", "linkedin"], handle: Annotated[str, Path(max_length=100)], body: SavedIn, db: Db):
    row = insert(SavedLookup).values(platform=platform, handle=handle.lower(), result=body.result, read_at=body.readAt)
    db.execute(row.on_conflict_do_update(index_elements=["platform", "handle"], set_={"result": row.excluded.result, "read_at": row.excluded.read_at}))
    db.commit()


@router.get("/youtube-channels", dependencies=[Depends(_our_site)])
def youtube_channels(q: Annotated[str, Query(min_length=1, max_length=300)], db: Db):
    """Channels on YouTube itself, in our database or not. Our site keeps each answer for a day."""
    live.leave_room(db, "youtube")
    try:
        found = youtube.search(q)
    except Unavailable as e:
        intake.record(db, "youtube", units=youtube.SEARCH_UNITS, error=True)
        raise HTTPException(503, e.message)
    intake.record(db, "youtube", units=youtube.SEARCH_UNITS)
    return found


@router.post("/lookups", dependencies=[Depends(_our_site)])
def save_lookup(body: LookupIn, db: Db):
    day, handle = body.readAt.astimezone(IST).date(), body.handle.lower()
    row = insert(LookupReading).values(platform=body.platform, handle=handle, day=day, followers=body.followers)
    db.execute(row.on_conflict_do_update(index_elements=["platform", "handle", "day"], set_={"followers": row.excluded.followers}))
    db.commit()
    # YouTube numbers are kept for 30 days only; app.jobs deletes the older ones.
    since = day - timedelta(days=29 if body.platform == "youtube" else 365)
    history = [(d, n) for d, n in db.execute(
        select(LookupReading.day, LookupReading.followers)
        .where(LookupReading.platform == body.platform, LookupReading.handle == handle, LookupReading.day > since).order_by(LookupReading.day)
    )]
    return {"history": [{"day": d.isoformat(), "followers": n} for d, n in history], "checks": _checks(body, history)}


def _checks(body: LookupIn, history: list) -> list[dict]:
    # Our "usual" numbers are for Instagram only, and YouTube doesn't allow calculated ratings without approval.
    if body.platform != "instagram":
        return []
    now: datetime = body.readAt
    posts = [Post(at=p.at, is_video=p.views is not None, views=p.views, likes=p.likes, comments=p.comments) for p in body.posts]
    recent = [p for p in posts if now - timedelta(days=WINDOW_DAYS) <= p.at <= now]
    checks = score.audience_checks(settled(recent, now), body.followers, body.follows, [(d, n) for d, n in history if (history[-1][0] - d).days <= WINDOW_DAYS])
    too_big = body.followers > max(score.ENGAGEMENT)  # Nothing to compare with, so a warning would be a guess about a real person.
    for c in checks:
        if too_big and c["label"] in ("Followers react", "Followers watch"):
            c |= {"ok": None, "text": "We only have fair comparisons for accounts up to 3 crore followers."}
        elif c["ok"] is None and c["label"] == "No sudden follower jumps":
            c["text"] = "This needs follower readings that cover at least a week."
    return checks
