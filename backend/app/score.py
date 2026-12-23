"""The creator score, the audience check and the paid report. Pure functions; formulas and sources: docs/logic/creator-score.md.

Platforms don't let us see who follows a creator, so nothing here claims a fake-follower percentage. It looks for the marks
that bought followers, likes and views leave on public numbers.
"""

import math
import re
from collections import Counter
from collections.abc import Callable
from datetime import date, datetime, timedelta
from statistics import mean, median, pstdev, quantiles
from zoneinfo import ZoneInfo

from app.estimate import typical_rates
from app.metrics import WINDOW_DAYS, settled
from app.platforms import Post

IST = ZoneInfo("Asia/Kolkata")
# followers: what is usual in India at that size. Review twice a year.
# 3 crore extends the 3 lakh to 30 lakh line one more step (x0.71 and x0.6), so the biggest accounts get checks too. No source measures it.
ENGAGEMENT = {30_000: 2.4, 300_000: 1.4, 3_000_000: 1.0, 30_000_000: 0.71}  # (likes + comments) / followers, %
REACH = {30_000: 0.5, 300_000: 0.3, 3_000_000: 0.18, 30_000_000: 0.11}  # reel views / followers
WEIGHTS = {"engagement": 30, "reach": 30, "audience": 20, "steady": 10, "active": 10}
MIN_VIDEOS, MIN_HISTORY_DAYS, RISING_PCT = 4, 7, 8
HASHTAG = re.compile(r"#(\w{3,40})")


def usual(table: dict[int, float], followers: int) -> float:
    """Straight line on a log scale between the two nearest sizes; flat past either end."""
    sizes = sorted(table)
    x = min(max(followers, sizes[0]), sizes[-1])
    hi = next(s for s in sizes if s >= x)
    lo = max(s for s in sizes if s <= x)
    t = 0 if hi == lo else math.log(x / lo) / math.log(hi / lo)
    return table[lo] * (table[hi] / table[lo]) ** t


def _points(times_usual: float) -> int:
    """Usual for the size is 65, twice that 82, four times 100, half 48."""
    return round(min(100, max(0, 65 + 17.5 * math.log2(times_usual)))) if times_usual > 0 else 0


def _recent(posts: list[Post], now: datetime) -> list[Post]:
    return sorted((p for p in posts if now - timedelta(days=WINDOW_DAYS) <= p.at <= now), key=lambda p: p.at, reverse=True)


def _month_ago(history: list[tuple[date, int]], today: date) -> int | None:
    """The reading nearest to 30 days old. None until there is one 25 to 35 days old."""
    old = [(d, n) for d, n in history if 25 <= (today - d).days <= 35 and n]
    return min(old, key=lambda x: abs((today - x[0]).days - 30))[1] if old else None


def growth(history: list[tuple[date, int]], today: date) -> float | None:
    """Percent change over about 30 days."""
    then = _month_ago(history, today)
    return round((history[-1][1] / then - 1) * 100, 1) if then else None


def audience_checks(posts: list[Post], followers: int, follows: int | None, history: list[tuple[date, int]]) -> list[dict]:
    """Each check is ok (True), a warning (False) or not known yet (None). Thresholds are ours: see the docs."""
    out = []

    def check(label: str, ok: bool | None, good: str, bad: str, unknown: str = "Not enough posts with public numbers.") -> None:
        out.append({"label": label, "ok": ok, "text": unknown if ok is None else good if ok else bad})

    both = [p for p in posts if p.likes is not None and p.comments is not None]
    videos = [p for p in posts if p.is_video and p.views]
    enough = lambda xs: len(xs) >= MIN_VIDEOS  # noqa: E731
    reacts = median((p.likes + p.comments) / followers * 100 for p in both) / usual(ENGAGEMENT, followers) if enough(both) else None
    check("Followers react", None if reacts is None else reacts >= 1 / 3, "Likes and comments are in the normal range for this size.", "Far fewer likes and comments than other creators this size. Bought or inactive followers look like this.")
    watch = median(p.views for p in videos) / followers / usual(REACH, followers) if enough(videos) else None
    check("Followers watch", None if watch is None else watch >= 1 / 3, "Views are in the normal range for this size.", "Far fewer views than other creators this size. Many followers may be fake or inactive.")
    liked = [p.likes / p.views for p in videos if p.likes is not None]
    check("Views lead to likes", 0.01 <= median(liked) <= 0.3 if enough(liked) else None, "The share of viewers who like a video is normal.",
          "Very few viewers like the videos. Views may come from paid promotion." if liked and median(liked) < 0.01 else "More likes than the views can explain. Likes may be bought.")
    talk = [p.comments / p.likes * 100 for p in both if p.likes]
    check("Likes lead to comments", 0.2 <= median(talk) <= 20 if enough(talk) else None, "The number of comments fits the number of likes.",
          "Almost no comments for this many likes. Likes are cheap to buy; real comments are not." if talk and median(talk) < 0.2 else "Far more comments than usual for the likes. This happens with giveaways and comment groups.")
    likes = [p.likes for p in posts if p.likes]
    check("Likes vary naturally", pstdev(likes) / mean(likes) >= 0.1 if len(likes) >= 8 else None, "Some posts do better than others, as real audiences behave.", "Every post gets almost the same number of likes. Bought likes look like this.")
    if follows is not None:
        check("Doesn't follow to get followed", follows <= 2000, "They follow few accounts themselves.", "They follow more than 2,000 accounts, a common way to collect followers who don't care.")
    long_enough = len(history) >= 2 and (history[-1][0] - history[0][0]).days >= MIN_HISTORY_DAYS
    # Per day, so a week without readings doesn't look like a jump.
    jump = max(((b - a) / a * 100 / max((y - x).days, 1) for (x, a), (y, b) in zip(history, history[1:]) if a), default=0)
    check("No sudden follower jumps", jump < 5 if long_enough else None, "Followers have grown steadily since we began checking.", f"Followers jumped {jump:.0f}% in a day. Check for a viral post; if there isn't one, they may be bought.", "We check this daily. It needs a week of readings.")
    return out


def verdict(checks: list[dict]) -> str | None:
    """clear | check | careful. None when fewer than 3 checks could be made."""
    known = [c["ok"] for c in checks if c["ok"] is not None]
    return None if len(known) < 3 else ("clear", "check")[known.count(False)] if known.count(False) < 2 else "careful"


def _breakdown(posts: list[Post], followers: int, is_ad: Callable[[Post], bool]) -> list[dict]:
    """Averages per format, for every post and for paid ones alone. A number the platform didn't give is None."""
    avg = lambda xs: round(mean(xs)) if xs else None  # noqa: E731
    out = []
    for ads in (False, True):
        for kind in ("reels", "static", "carousels"):
            some = [p for p in posts if p.kind == kind and (not ads or is_ad(p))]
            if not some:
                continue
            rates = [(p.likes + p.comments) / followers * 100 for p in some if p.likes is not None and p.comments is not None]
            out.append({
                "kind": kind, "ads": ads, "posts": len(some), "views": avg([p.views for p in some if p.views is not None]),
                "likes": avg([p.likes for p in some if p.likes is not None]), "comments": avg([p.comments for p in some if p.comments is not None]),
                "rate": round(mean(rates), 2) if rates else None,
            })
    return out


def _formats(posts: list[Post]) -> list[dict]:
    by: dict[str, list[int]] = {}
    for p in posts:
        if p.kind and p.likes is not None and p.comments is not None:
            by.setdefault(p.kind, []).append(p.likes + p.comments)
    return sorted(({"kind": k, "posts": len(v), "reactions": round(median(v))} for k, v in by.items() if len(v) >= 3), key=lambda x: -x["reactions"])


def _times(posts: list[Post]) -> list[dict]:
    """Usual reactions by part of the day (Indian time), for parts with at least 2 posts."""
    by: dict[str, list[int]] = {}
    for p in posts:
        if p.likes is not None and p.comments is not None:
            h = p.at.astimezone(IST).hour
            part = "morning" if 5 <= h < 12 else "afternoon" if h < 17 and h >= 12 else "evening" if 17 <= h < 21 else "night"
            by.setdefault(part, []).append(p.likes + p.comments)
    return [{"part": k, "posts": len(by[k]), "reactions": round(median(by[k]))} for k in ("morning", "afternoon", "evening", "night") if len(by.get(k, [])) >= 2]


def _best_time(times: list[dict]) -> str | None:
    """The part whose posts get the most reactions. None unless two parts have 4 posts each."""
    parts = [t for t in times if t["posts"] >= 4]
    return max(parts, key=lambda t: t["reactions"])["part"] if len(parts) >= 2 else None


def build(posts: list[Post], followers: int, *, platform: str, scored: bool, is_ad: Callable[[Post], bool], now: datetime,
          follows: int | None = None, history: list[tuple[date, int]] = [], posts_per_week: float | None = None) -> dict:  # noqa: B006  Never changed.
    """{"score", "parts", "audience", "report"}. scored is False where the platform forbids calculated scores: only plain facts are returned."""
    recent = _recent(posts, now)
    grown = settled(recent, now)  # Judged on these: a post from this morning has few views and likes whoever made it.
    every_video = [p for p in recent if p.is_video and p.views]
    videos = settled(every_video, now)
    mid = median(p.views for p in videos) if len(videos) >= MIN_VIDEOS else None
    tags = Counter(t.lower() for p in recent for t in set(HASHTAG.findall(p.caption)))
    top = sorted(every_video, key=lambda p: -p.views)[:3]
    report = {
        "top": [{"at": p.at.isoformat(), "views": p.views, "likes": p.likes, "comments": p.comments, "url": p.url, "times": round(p.views / mid, 1) if scored and mid else None} for p in top],
        "hashtags": [t for t, n in tags.most_common(8) if n >= 2],
        "ads": sum(map(is_ad, recent)), "posts": len(recent),
        # Daily for 90 days, then one a week, so a year stays small.
        "history": [{"day": d.isoformat(), "followers": n} for d, n in history if (now.date() - d).days <= WINDOW_DAYS or d.weekday() == 0],
    }
    if not scored or not followers:
        return {"score": None, "parts": [], "audience": None, "report": report}

    reacted = [p.likes + p.comments for p in videos if p.likes is not None and p.comments is not None]
    reactions = [(p.likes + p.comments) / followers * 100 for p in grown if p.likes is not None and p.comments is not None]
    checks = audience_checks(grown, followers, follows, [(d, n) for d, n in history if (now.date() - d).days <= WINDOW_DAYS])
    known = [c["ok"] for c in checks if c["ok"] is not None]
    reach = mid / followers / usual(REACH, followers) if mid else None
    low, _, high = quantiles([p.views for p in videos], n=4, method="inclusive") if mid else (0, 0, 0)
    points = {
        "engagement": _points(median(reactions) / usual(ENGAGEMENT, followers)) if len(reactions) >= MIN_VIDEOS else None,
        "reach": _points(reach) if reach else None,
        # One warning costs a third, so two or more hurt.
        "audience": max(0, 100 - 34 * known.count(False)) if len(known) >= 3 else None,
        "steady": round(min(1, low / mid / 0.8) * 100) if mid else None,
        "active": None if posts_per_week is None else round(min(1, posts_per_week / 3) * 100),
    }
    have = {k: v for k, v in points.items() if v is not None}
    # Without reactions and views there is nothing worth scoring.
    ready = points["engagement"] is not None and points["reach"] is not None
    score = round(sum(WEIGHTS[k] * v for k, v in have.items()) / sum(WEIGHTS[k] for k in have)) if ready else None
    talk = [p.comments / p.likes * 100 for p in grown if p.likes and p.comments is not None]
    then = _month_ago(history, history[-1][0]) if history else None
    newer, older = videos[: len(videos) // 2], videos[len(videos) // 2:]
    typical = typical_rates(platform, followers)["youtube" if platform == "youtube" else "reel"]
    worth = min(1.5, max(0.5, reach)) if reach else None  # Follower price, moved by the views they really get.
    report |= {
        "checks": checks,
        "expected": {"low": round(low), "high": round(high)} if mid else None,
        "reactions": round(median(reacted)) if len(reacted) >= MIN_VIDEOS else None,
        "fairPrice": {k: tidy(v * worth) for k, v in typical.items()} if worth else None,
        "trendPct": round((median(p.views for p in newer) / median(p.views for p in older) - 1) * 100) if len(videos) >= 8 else None,
        "usualEngagement": round(usual(ENGAGEMENT, followers), 1), "usualViews": tidy(usual(REACH, followers) * followers),
        "breakdown": _breakdown(grown, followers, is_ad), "commentsPer100Likes": round(median(talk), 1) if len(talk) >= MIN_VIDEOS else None,
        "gained30d": history[-1][1] - then if then else None,
        "formats": _formats(grown), "times": (times := _times(grown)), "bestTime": _best_time(times),
    }
    return {"score": score, "parts": [{"key": k, "points": v} for k, v in points.items()] if score is not None else [], "audience": verdict(checks), "report": report}


def tidy(n: float) -> int:
    """Two significant figures: anything finer would look more exact than it is."""
    step = 10 ** max(int(math.log10(max(n, 1))) - 1, 0)
    return round(n / step) * step
