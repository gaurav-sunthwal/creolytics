"""Creator metrics from recent posts. Pure functions; every formula is explained in docs/logic/creator-metrics.md."""

from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from statistics import mean, median

from app.platforms import Post

WINDOW_POSTS, WINDOW_DAYS, MIN_POSTS, SETTLED_DAYS = 8, 90, 4, 7
OUTLIER_TIMES = 3


def window(posts: list[Post], now: datetime) -> list[Post]:
    """The newest videos by publish date. The order the platform sent (pinned posts first) is ignored."""
    return settled([p for p in posts if p.is_video and now - timedelta(days=WINDOW_DAYS) <= p.at <= now], now)[:WINDOW_POSTS]


def settled(posts: list[Post], now: datetime) -> list[Post]:
    """Newest first, without posts under a week old, which are still collecting views and likes. Keeps them when too few others exist."""
    newest = sorted(posts, key=lambda p: p.at, reverse=True)
    old = [p for p in newest if now - p.at >= timedelta(days=SETTLED_DAYS)]
    return old if len(old) >= MIN_POSTS else newest


def ads_against_rest(posts: list[Post], is_ad: Callable[[str], bool], now: datetime) -> dict:
    """Median views of sponsored videos and of the rest, over the last 90 days. Both None with fewer than 2 ads or 3 others."""
    views: dict[bool, list[int]] = {True: [], False: []}
    for p in posts:
        if p.is_video and p.views is not None and now - timedelta(days=WINDOW_DAYS) <= p.at <= now:
            views[is_ad(p.caption)].append(p.views)
    enough = len(views[True]) >= 2 and len(views[False]) >= 3
    return {"adViews": round(median(views[True])) if enough else None, "normalViews": round(median(views[False])) if enough else None}


def compute(posts: list[Post], followers: int | None, *, complete: bool, now: datetime | None = None) -> dict:
    """Numbers are None when there isn't enough to work them out."""
    now = now or datetime.now(timezone.utc)
    used = window(posts, now)
    views = [p.views for p in used if p.views is not None]
    engaged = [(p.likes + p.comments) / followers * 100 for p in used if followers and p.likes is not None and p.comments is not None]
    mid = median(views) if len(views) >= MIN_POSTS else None
    dates = [p.at for p in posts if p.at <= now]
    last = max(dates, default=None)
    in_window = [d for d in dates if d >= now - timedelta(days=WINDOW_DAYS)]
    # If the newest page doesn't reach back 90 days, measure over the days it does cover.
    days = WINDOW_DAYS if complete or len(in_window) < len(dates) else max((now - min(dates)).days, 1) if dates else WINDOW_DAYS
    return {
        "postsUsed": len(used),
        "enough": len(used) >= MIN_POSTS,
        "medianViews": None if mid is None else round(mid),
        "averageViews": None if mid is None else round(mean(views)),
        "engagementRate": round(median(engaged), 2) if len(engaged) >= MIN_POSTS else None,
        "outliers": [{"url": p.url, "views": p.views, "at": p.at.isoformat()} for p in used if mid and p.views is not None and p.views > OUTLIER_TIMES * mid],
        "lastPostedAt": last and last.isoformat(),
        "postsPerWeek": round(len(in_window) / (days / 7), 1),
    }
