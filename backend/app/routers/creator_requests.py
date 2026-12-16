"""A client asks us to add someone they looked up. Free to ask: they pay the usual credit if they unlock the creator later."""

from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import case, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import AnalystMe, ClientMe, Db
from app.db import elevated
from app.models import Creator, CreatorRequest, LookupReading
from app.views import log

router = APIRouter(tags=["creator requests"])
PER_DAY = 20
ASK_AGAIN = timedelta(days=30)  # A creator who was too small last month may not be now.
REFUSED = ("below_minimum", "idle", "not_found")  # intake results that another try today won't change.


class CreatorRequestIn(BaseModel):
    platform: Literal["instagram", "youtube"]
    handle: Annotated[str, Field(min_length=1, max_length=60)]


def _state(db: Session, client_id: str, platform: str, handle: str) -> dict:
    """none | requested | listed (with creatorId) | declined (with reason)"""
    found = db.execute(
        select(Creator.id, Creator.status).where(Creator.platform == platform, func.lower(Creator.handle) == handle)
        .order_by(case((Creator.status == "live", 0), (Creator.status.in_(("rejected", "inactive")), 2), else_=1)).limit(1)
    ).first()
    if found and found.status == "live":
        return {"state": "listed", "creatorId": found.id}
    if found and found.status in ("rejected", "inactive"):
        return {"state": "declined", "reason": "We've checked this creator before and can't offer them."}
    asked = db.get(CreatorRequest, (platform, handle, client_id))
    if not asked or (asked.closed_at and asked.closed_at < datetime.now(timezone.utc) - ASK_AGAIN):
        return {"state": "none"}
    return {"state": "declined", "reason": asked.reason} if asked.closed_at else {"state": "requested"}


@router.get("/creator-requests/{platform}/{handle}")
def state(platform: str, handle: str, me: ClientMe, db: Db):
    return _state(db, me[1].id, platform, handle.lower())


@router.post("/creator-requests")
def ask(body: CreatorRequestIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    handle = body.handle.lower()
    if client.status == "suspended":
        raise HTTPException(403, "Your account is suspended.")
    now = _state(db, client.id, body.platform, handle)
    if now["state"] == "declined":
        raise HTTPException(409, now["reason"])
    if now["state"] != "none":
        return now
    # Only people someone really looked up, so nobody can fill the analysts' list with made-up handles.
    if not db.scalar(select(LookupReading.day).where(LookupReading.platform == body.platform, LookupReading.handle == handle).limit(1)):
        raise HTTPException(409, "We couldn't read this profile's followers, so we can't add it. Reload the page and try again.")
    day_ago = datetime.now(timezone.utc) - timedelta(days=1)
    if db.scalar(select(func.count()).select_from(CreatorRequest).where(CreatorRequest.client_id == client.id, CreatorRequest.at >= day_ago)) >= PER_DAY:
        raise HTTPException(429, f"You can ask for {PER_DAY} creators a day. Try again tomorrow.")
    row = insert(CreatorRequest).values(platform=body.platform, handle=handle, client_id=client.id)
    db.execute(row.on_conflict_do_update(index_elements=["platform", "handle", "client_id"], set_={"at": func.now(), "closed_at": None, "reason": None}))
    log(db, client.company, "client", "Creator requested", f"@{handle} on {body.platform}", request)
    db.commit()
    return {"state": "requested"}


def close(db: Session, platform: str, handles: set[str], result: str, message: str) -> None:
    """Tells the clients who asked when a creator can't be added."""
    if result in REFUSED:
        db.execute(update(CreatorRequest).where(CreatorRequest.platform == platform, CreatorRequest.handle.in_({h.lower() for h in handles}), CreatorRequest.closed_at.is_(None))
                   .values(closed_at=func.now(), reason=message[:300]))


@router.get("/analyst/requested")
def requested(_: AnalystMe, db: Db):
    """Creators clients want who aren't in our database, most wanted first. Never says which client asked."""
    r = CreatorRequest
    with elevated(db):  # An analyst may not see other analysts' creators, but these only leave the list.
        known = select(Creator.id).where(Creator.platform == r.platform, func.lower(Creator.handle) == r.handle).exists()
        rows = db.execute(
            select(r.platform, r.handle, func.count().label("clients"), func.max(r.at).label("at")).where(r.closed_at.is_(None), ~known)
            .group_by(r.platform, r.handle).order_by(func.count().desc(), func.max(r.at).desc()).limit(100)
        ).all()
    readings: dict[tuple[str, str], list[int]] = {}
    for p, h, n in db.execute(select(LookupReading.platform, LookupReading.handle, LookupReading.followers).where(LookupReading.handle.in_([x.handle for x in rows])).order_by(LookupReading.day)):
        readings.setdefault((p, h), []).append(n)
    out = []
    for x in rows:
        seen = readings.get((x.platform, x.handle)) or [None]
        out.append({"platform": x.platform, "handle": x.handle, "clients": x.clients, "at": int(x.at.timestamp() * 1000),
                    "followers": seen[-1], "gained": seen[-1] - seen[0] if len(seen) > 1 else None})
    return out
