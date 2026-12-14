"""Everything here is limited to the signed-in analyst's own entries."""

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError

from app.auth import AnalystMe, Db, load_settings, require
from app.creator_input import CreatorPatch, apply, check_new
from app.models import Analyst, Creator
from app.views import IST, fulls, log, per_day

router = APIRouter(prefix="/analyst", tags=["analyst"])
DUPLICATE = "This creator is already in the database."


# shortcut: entries belong to an analyst by display name, as the frontend shows it. Two analysts with the same name
# would share entries; store the analyst id on creators before hiring someone with a duplicate name.
def _mine(me: AnalystMe):
    return select(Creator).where(Creator.verified_by == me.name)


def _due(db: Db):
    """Live and either reported by a client or not checked for `reverifyDays`."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=load_settings(db)["reverifyDays"])
    return and_live(or_(Creator.report.is_not(None), Creator.last_verified_at <= cutoff))


def and_live(cond):
    return (Creator.status == "live") & cond


def _own(db: Db, me: AnalystMe, creator_id: str) -> Creator:
    creator = db.get(Creator, creator_id)
    if not creator or creator.verified_by != me.name:
        raise HTTPException(404, "This entry doesn't exist, or another analyst added it.")
    return creator


@router.get("/dashboard")
def dashboard(me: AnalystMe, db: Db):
    own = list(db.scalars(_mine(me)))
    today = datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    decided = [c for c in own if c.status in ("live", "inactive", "rejected")]
    approved = sum(c.status != "rejected" for c in decided)
    waiting = sorted((c for c in own if c.status in ("pending", "changes")), key=lambda c: c.added_at, reverse=True)
    return {
        "today": sum(c.added_at >= today for c in own),
        "week": sum(c.added_at >= today - timedelta(days=6) for c in own),
        "target": db.scalar(select(Analyst.weekly_target).where(Analyst.name == me.name)) or 10,
        "approved": approved,
        "rejected": len(decided) - approved,
        # Share of checked entries an admin accepted.
        "score": round(approved / len(decided) * 100) if decided else None,
        "perDay": per_day((c.added_at for c in own), 14),
        "waiting": fulls(db, waiting),
        "due": db.scalar(select(func.count()).select_from(Creator).where(Creator.verified_by == me.name, _due(db))),
    }


@router.get("/entries")
def entries(me: AnalystMe, db: Db):
    return fulls(db, list(db.scalars(_mine(me).order_by(Creator.added_at.desc()))))


@router.get("/entries/{creator_id}")
def entry(creator_id: str, me: AnalystMe, db: Db):
    return fulls(db, [_own(db, me, creator_id)])[0]


@router.get("/check-handle")
def check_handle(handle: str, me: AnalystMe, db: Db):
    twin = db.scalar(select(Creator).where(func.lower(Creator.handle) == handle.lstrip("@").lower(), Creator.status != "rejected"))
    return {"mine": twin.verified_by == me.name, "status": twin.status} if twin else None


def _commit(db: Db) -> None:
    try:
        db.commit()
    except IntegrityError:  # The unique handle index: someone added this creator first.
        db.rollback()
        raise HTTPException(409, DUPLICATE)


@router.post("/entries", status_code=204)
def add(body: CreatorPatch, me: AnalystMe, db: Db, request: Request):
    require(db, "Add creators", "analyst")
    check_new(body)
    now = datetime.now(timezone.utc)
    creator = Creator(id=f"cr_{uuid.uuid4().hex[:12]}", verified_by=me.name, status="pending", added_at=now, last_verified_at=now, is_rising=False, recent_posts=[], rate_per_story=0)
    db.add(creator)
    apply(db, creator, body)
    log(db, me.name, "analyst", "Creator added", f"@{creator.handle}", request)
    _commit(db)


@router.put("/entries/{creator_id}", status_code=204)
def resubmit(creator_id: str, body: CreatorPatch, me: AnalystMe, db: Db, request: Request):
    creator = _own(db, me, creator_id)
    if creator.status not in ("changes", "rejected"):
        raise HTTPException(409, "This entry can't be changed right now.")
    apply(db, creator, body)
    creator.status, creator.review_comment, creator.last_verified_at = "pending", None, datetime.now(timezone.utc)
    log(db, me.name, "analyst", "Creator resubmitted", f"@{creator.handle}", request)
    _commit(db)


@router.get("/queue")
def queue(me: AnalystMe, db: Db):
    due = db.scalars(_mine(me).where(_due(db)).order_by(Creator.report.is_(None), Creator.last_verified_at))
    return fulls(db, list(due))


@router.get("/reverify-days")
def reverify_days(_: AnalystMe, db: Db):
    return load_settings(db)["reverifyDays"]


@router.post("/entries/{creator_id}/reverify", status_code=204)
def reverify(creator_id: str, body: CreatorPatch, me: AnalystMe, db: Db, request: Request):
    creator = _own(db, me, creator_id)
    if creator.status != "live":
        raise HTTPException(409, "Only live creators can be re-verified.")
    apply(db, creator, body)
    creator.last_verified_at, creator.report = datetime.now(timezone.utc), None
    log(db, me.name, "analyst", "Creator re-verified", f"@{creator.handle}", request)
    _commit(db)
