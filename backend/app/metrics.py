"""Creator metrics from recent posts. Pure functions; every formula is explained in docs/logic/creator-metrics.md."""

from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from statistics import mean, median, quantiles

from app.platforms import Post

WINDOW_POSTS, WINDOW_DAYS, MIN_POSTS, SETTLED_DAYS = 12, 90, 5, 7
PACE_DAYS = 60  # Posts a week counts this far back.
MIN_EACH = 3  # Paid and normal videos each, before comparing them.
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
    """Median views of paid videos and of the rest, over the last 90 days. Both None with fewer than 3 of either."""
    views: dict[bool, list[int]] = {True: [], False: []}
    for p in posts:
        if p.is_video and p.views is not None and now - timedelta(days=WINDOW_DAYS) <= p.at <= now:
            views[is_ad(p.caption)].append(p.views)
    enough = len(views[True]) >= MIN_EACH and len(views[False]) >= MIN_EACH
    return {"adViews": round(median(views[True])) if enough else None, "normalViews": round(median(views[False])) if enough else None}


def compute(posts: list[Post], followers: int | None, *, complete: bool, now: datetime | None = None) -> dict:
    """Numbers are None when there isn't enough to work them out."""
    now = now or datetime.now(timezone.utc)
    used = window(posts, now)
    views = [p.views for p in used if p.views is not None]
    engaged = [(p.likes + p.comments) / followers * 100 for p in used if followers and p.likes is not None and p.comments is not None]
    mid = median(views) if len(views) >= MIN_POSTS else None
    by_views = [(p.likes + p.comments) / p.views * 100 for p in used if p.views and p.likes is not None and p.comments is not None]
    quarters = quantiles(views, n=4, method="inclusive") if mid is not None else None
    dates = [p.at for p in posts if p.at <= now]
    last = max(dates, default=None)
    in_window = [d for d in dates if d >= now - timedelta(days=PACE_DAYS)]
    # If the newest page doesn't reach back 60 days, measure over the days it does cover.
    days = PACE_DAYS if complete or len(in_window) < len(dates) else max((now - min(dates)).days, 1) if dates else PACE_DAYS
    return {
        "postsUsed": len(used),
        "enough": len(used) >= MIN_POSTS,
        "medianViews": None if mid is None else round(mid),
        "averageViews": None if mid is None else round(mean(views)),
        "engagementRate": round(median(engaged), 2) if len(engaged) >= MIN_POSTS else None,
        "engagementByViews": round(median(by_views), 2) if len(by_views) >= MIN_POSTS else None,
        "viewRange": None if quarters is None else [round(quarters[0]), round(quarters[2])],  # 25th to 75th percentile.
        # Where the figures above come from, so a screen can say how many posts and which dates.
        "basis": {"type": "measured", "sampleSize": len(used), "fetchedAt": now.astimezone(timezone.utc).isoformat(),
                  "periodStart": used[-1].at.isoformat() if used else None, "periodEnd": used[0].at.isoformat() if used else None},
        "outliers": [{"url": p.url, "views": p.views, "at": p.at.isoformat()} for p in used if mid and p.views is not None and p.views > OUTLIER_TIMES * mid],
        "lastPostedAt": last and last.isoformat(),
        "postsPerWeek": round(len(in_window) / (days / 7), 1),
    }


# Follower size bands. Each includes its lower limit and excludes the next one's.
SIZES = (("nano", 1_000), ("micro", 10_000), ("macro", 100_000), ("mega", 500_000), ("celebrity", 1_000_000))
MIN_SAMPLE = 30  # A benchmark from fewer creators isn't published.


def size(followers: int | None) -> str | None:
    """nano 1K-10K, micro 10K-1L, macro 1L-5L, mega 5L-10L, celebrity 10L+. None under 1K."""
    return next((name for name, low in reversed(SIZES) if (followers or 0) >= low), None)


def benchmark_rows(creators: list[tuple[str, str, int, dict[str, float | None]]]) -> list[dict]:
    """creators: (platform, category, followers, {metric: value}). Returns p5, p10, p25, p50, p75 and p95 per platform, category, size and metric,
    and per platform, size and metric across categories ("All"), only where at least MIN_SAMPLE creators have a value."""
    groups: dict[tuple[str, str, str, str], list[float]] = {}
    for platform, category, followers, values in creators:
        if not (band := size(followers)):
            continue
        for metric, v in values.items():
            if v is not None:
                for cat in {category or "All", "All"}:
                    groups.setdefault((platform, cat, band, metric), []).append(v)
    out = []
    for (platform, category, band, metric), vs in sorted(groups.items()):
        if len(vs) >= MIN_SAMPLE:
            q = quantiles(vs, n=20, method="inclusive")  # 5% steps: q[0] is the 5th percentile, q[18] the 95th.
            out.append({"platform": platform, "category": category, "size": band, "metric": metric, "sample_size": len(vs),
                        **{f"p{k}": round(q[k // 5 - 1], 4) for k in (5, 10, 25, 50, 75, 95)}})
    return out
