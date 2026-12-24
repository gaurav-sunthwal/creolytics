"""A creator read from Instagram or YouTube while the client waits, shown like one of ours. Nobody is added to the database."""

from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from app import intake
from app.auth import require
from app.models import ApiUsage, Creator, LookupReading, SavedLookup
from app.platforms import ADAPTERS, Unavailable, instagram
from app.routers import creators
from app.rules import for_client
from app.schemas import CreatorDetail
from app.views import IST

router = APIRouter(tags=["live creators"])
FRESH = timedelta(days=1)
YOUTUBE_UNITS = 7000  # Of 10,000 a day. The rest is for adding and refreshing our own creators.


def leave_room(db, platform: str) -> None:
    """Stops before a platform's limit, because analysts and the daily refresh need it too."""
    if platform == "instagram":
        full = instagram.nearly_full()
    else:
        full = (db.scalar(select(ApiUsage.units).where(ApiUsage.day == datetime.now(IST).date(), ApiUsage.service == platform)) or 0) >= YOUTUBE_UNITS
    if full:
        raise HTTPException(503, f"{ADAPTERS[platform].LABEL} is busy. Try again in an hour.")


def _blank(**given) -> Creator:
    """A creator with the defaults the database would give, but never saved."""
    c = Creator(**given)
    for column in Creator.__mapper__.column_attrs:
        default = column.columns[0].default
        if default is not None and column.key not in given:
            setattr(c, column.key, default.arg(None) if default.is_callable else default.arg)
    return c


@router.get("/live/{platform}/{handle}", response_model=CreatorDetail)
def get(platform: Literal["instagram", "youtube"], handle: str, me: creators.Me, db: creators.Db):
    require(db, "Search creators", "client")
    if not (handle := ADAPTERS[platform].parse(f"@{handle}")):
        raise HTTPException(404, "That isn't a profile name.")
    ours = db.scalar(select(Creator.id).where(Creator.platform == platform, func.lower(Creator.handle) == handle, Creator.status == "live", Creator.archived_at.is_(None)).limit(1))
    if ours:
        return creators.get(ours, me, db)

    now, key = datetime.now(timezone.utc), (f"live:{platform}", handle)
    saved = db.get(SavedLookup, key)
    if saved and now - saved.read_at < FRESH:
        return saved.result
    leave_room(db, platform)
    try:
        p = intake.fetch(db, platform, handle, newest_only=True)
    except Unavailable as e:
        raise HTTPException(404 if e.kind == "not_found" else 503, e.message)

    c = _blank(id=f"live:{platform}:{handle}", platform=platform, status="live", verified_by="", added_at=now)
    cfg = intake.config(db)
    intake.rate_creator(db, c, p.posts, intake.read_stats(c, p, cfg, now), cfg, lambda x: intake.estimate.is_ad(x.caption), now)
    out = creators.detail(db, c, for_client(c, None, False), [], [])
    out.page = creators.public_page(c)
    result = jsonable_encoder(out, by_alias=True)

    row = insert(SavedLookup).values(platform=key[0], handle=handle, result=result, read_at=now)
    db.execute(row.on_conflict_do_update(index_elements=["platform", "handle"], set_={"result": row.excluded.result, "read_at": row.excluded.read_at}))
    if p.followers:  # Also what lets a client ask for them in Discover.
        reading = insert(LookupReading).values(platform=platform, handle=handle, day=now.astimezone(IST).date(), followers=p.followers)
        db.execute(reading.on_conflict_do_update(index_elements=["platform", "handle", "day"], set_={"followers": reading.excluded.followers}))
    db.commit()
    return result
