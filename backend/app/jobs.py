"""Scheduled work. Run from a scheduler, never from a web request.

uv run python -m app.jobs refresh      daily: new numbers for creators that are due (see due_days). Never uses the LLM.
uv run python -m app.jobs benchmarks   daily is fine: rebuilds the size benchmarks once a week, from live creators' measured numbers.
uv run python -m app.jobs classify     daily: fills creators the LLM missed, and asks again about any not asked for 29 days. Stays within the monthly budget.
uv run python -m app.jobs recalculate  after a formula change: works the numbers out again from stored snapshots.
"""

import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import Integer, case, cast, delete, func, or_, select, union
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import intake, metrics
from app.auth import self_managed
from app.db import SessionLocal
from app.models import Benchmark, Creator, CreatorSnapshot, Deal, JobRun, LookupReading, SavedLookup, ShortlistItem, Unlock
from app.rules import canonical_category
from app.platforms import ADAPTERS, Unavailable
from app.views import alert, move


def _ids(db: Session, *where) -> list[str]:
    """Longest without new numbers first, so a run cut short by a platform limit carries on where it stopped."""
    return list(db.scalars(select(Creator.id).where(Creator.external_id.is_not(None), Creator.status.not_in(("rejected", "inactive")), *where).order_by(Creator.stats_at.nulls_first())))


def _lookup(c: Creator) -> str:
    # A YouTube id never changes. Instagram can only be asked by handle.
    return c.external_id if c.platform == "youtube" else c.handle


def due_days():
    """How often a creator's numbers are read: daily in a live campaign, every 3 days when shortlisted or unlocked, else every 14."""
    live = select(Deal.creator_id).where(Deal.status.in_(("agreed", "posted")))
    watched = union(select(ShortlistItem.creator_id), select(Unlock.creator_id))
    return case((Creator.id.in_(live), 1), (Creator.id.in_(watched), 3), else_=14)


def is_due():
    now = func.now() + timedelta(hours=4)  # A run a little earlier than yesterday's still counts as a day later.
    # After a failure, wait 1, 2, 4, 8 then 14 days before asking again.
    waited = or_(Creator.refresh_failures == 0, Creator.refresh_tried_at.is_(None),
                 Creator.refresh_tried_at < now - func.make_interval(0, 0, 0, cast(func.least(func.power(2, Creator.refresh_failures - 1), 14), Integer)))
    return or_(Creator.page.is_(None), Creator.stats_at.is_(None), Creator.stats_at < now - func.make_interval(0, 0, 0, due_days())) & waited


def refresh(db: Session, run: JobRun) -> None:
    cfg = intake.config(db)
    for platform in ADAPTERS:
        for cid in _ids(db, Creator.platform == platform, is_due()):
            c = db.get(Creator, cid)
            try:
                p = intake.fetch(db, platform, _lookup(c))
                if p.external_id != c.external_id:
                    raise Unavailable("not_found", "This handle now belongs to someone else.")
                intake.apply_stats(db, c, p, cfg)
                c.refresh_failures, c.refresh_tried_at = 0, datetime.now(timezone.utc)
                run.done += 1
                db.commit()
            except Unavailable as e:
                if e.kind == "blocked":  # Every other creator would fail the same way.
                    alert(db, f"{ADAPTERS[platform].LABEL} is refusing our connection", "No new numbers until this is fixed. Check the app and its keys.")
                    db.commit()
                if e.kind in ("rate_limited", "blocked"):
                    run.note += f"{ADAPTERS[platform].LABEL}: {e.message} "
                    break
                c.stats_unavailable = e.message[:200]
                c.refresh_failures, c.refresh_tried_at = c.refresh_failures + 1, datetime.now(timezone.utc)
                run.failed += 1
                db.commit()
            except IntegrityError:  # Their new handle is still on another record.
                db.rollback()
                run.failed += 1
                db.commit()
    _forget_old_youtube(db)


def _forget_old_youtube(db: Session) -> None:
    """YouTube statistics may not be kept for more than 30 days. Creators we couldn't refresh in that time are archived without numbers."""
    youtube = select(Creator.id).where(Creator.platform == "youtube", Creator.external_id.is_not(None))
    db.execute(delete(CreatorSnapshot).where(CreatorSnapshot.creator_id.in_(youtube), CreatorSnapshot.day < intake.keep_until()))
    db.execute(delete(LookupReading).where(LookupReading.platform == "youtube", LookupReading.day < intake.keep_until()))
    db.execute(delete(SavedLookup).where(SavedLookup.read_at < datetime.now(timezone.utc) - timedelta(days=29)))
    stale = datetime.now(timezone.utc) - timedelta(days=29)
    for c in db.scalars(select(Creator).where(Creator.id.in_(youtube), Creator.stats_at < stale)):
        c.followers, c.posts, c.avg_reel_views, c.engagement_rate, c.metrics, c.recent_posts, c.page, c.stats_at = 0, 0, None, None, None, [], None, None
        if c.status != "inactive":
            c.archived_at = datetime.now(timezone.utc)
            move(db, c, "inactive", "system", "No YouTube data for 29 days")
    db.commit()


def classify(db: Session, run: JobRun) -> None:
    """Refreshes the summary and insights from the page stored at the last refresh, so it costs no platform calls. A set category is never changed here: a different answer is flagged for the admin."""
    cfg = intake.config(db)
    month_ago = (datetime.now(timezone.utc) - timedelta(days=29)).isoformat()
    for cid in _ids(db):
        c = db.get(Creator, cid)
        if c.ai and c.ai["at"] > month_ago and "insights" in c.ai:  # Asked before we wanted insights: ask again.
            continue
        if not c.page:  # Nothing to read until the next refresh.
            continue
        p = intake.saved_profile(c)
        answer, problem = intake.sort_into_category(db, cfg, p)
        if not answer:
            run.failed += 1
            if problem != "AI sorting didn't work":  # No budget or no key: the rest would fail too.
                run.note = problem or ""
                break
            continue
        if not c.ai:  # The AI was down when this creator was added.
            intake.fill(c, p, answer)
        intake.apply_ai(c, answer)
        if not c.category and self_managed(db, c.id):  # Pre-filled for creators in the portal, who confirm it there.
            c.category = answer.category
        c.flags = [f for f in c.flags if not f.startswith("AI now suggests")]
        if c.category and answer.category and answer.category != c.category and answer.confidence >= 0.6:
            c.flags = [*c.flags, f"AI now suggests {answer.category}"]
        run.done += 1
        db.commit()


def recalculate(db: Session, run: JobRun) -> None:
    cfg = intake.config(db)
    for cid in _ids(db):
        intake.recalculate(db, db.get(Creator, cid), cfg)
        run.done += 1
    db.commit()


def benchmarks(db: Session, run: JobRun, force: bool = False) -> None:
    """Replaces every benchmark at once, so a size that dropped below 30 creators stops being shown."""
    last = db.scalar(select(func.max(Benchmark.calculated_at)))
    if last and not force and last > datetime.now(timezone.utc) - timedelta(days=6):
        run.note = "Benchmarks are less than a week old."
        return
    rows = []
    for c in db.scalars(select(Creator).where(Creator.status == "live", Creator.archived_at.is_(None), Creator.external_id.is_not(None))):
        m = c.metrics or {}
        views = m.get("medianViews")
        rows.append((c.platform, canonical_category(c.category), c.followers, {
            "engagement": c.engagement_rate, "median_views": views, "views_per_follower": views / c.followers if views and c.followers else None,
            "comments_per_like": (m.get("report") or {}).get("commentsPer100Likes")}))
    out = metrics.benchmark_rows(rows)
    db.execute(delete(Benchmark))
    db.add_all(Benchmark(**r) for r in out)
    run.done = len(out)
    run.note = f"From {len(rows)} creators."
    db.commit()


JOBS = {"refresh": refresh, "classify": classify, "recalculate": recalculate, "benchmarks": benchmarks}


def run_job(name: str) -> JobRun:
    with SessionLocal() as db:
        run = JobRun(job=name, done=0, failed=0, note="")
        db.add(run)
        db.commit()
        JOBS[name](db, run)
        run.finished_at = datetime.now(timezone.utc)
        if run.failed and run.failed >= run.done:
            alert(db, f"Job {name} mostly failed", f"{run.done} done, {run.failed} failed. {run.note}")
        db.commit()
        return run


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in JOBS:
        sys.exit(f"Usage: python -m app.jobs {'|'.join(JOBS)}")
    r = run_job(sys.argv[1])
    print(f"{r.job}: {r.done} done, {r.failed} failed. {r.note}")
