"""Warning signs and key numbers against benchmarks. Pure functions; rules: docs/logic/warning-signs.md.

A sign says what we saw and why it matters. It never calls a creator or their audience fake.
"""

from datetime import date, datetime, timedelta
from statistics import median

from app.platforms import Post

MIN_OTHERS = 5


def unusual_reach(posts: list[Post]) -> list[dict]:
    """Reels with views at least 5 times their usual while likes per view stay under 0.3 times their usual. Pinned reels count."""
    reels = [p for p in posts if p.is_video and p.views and p.likes is not None]
    out = []
    for p in reels:
        others = [o for o in reels if o is not p]
        if len(others) < MIN_OTHERS:
            return []
        usual_views, usual_rate = median(o.views for o in others), median(o.likes / o.views for o in others)
        if p.views >= 5 * usual_views and p.likes / p.views < 0.3 * usual_rate:
            out.append({"kind": "unusual_reach", "url": p.url, "views": p.views,
                        "text": "Views are far above normal while likes are not. This can happen with paid promotion. Ask the creator."})
    return out


def follower_jump(history: list[tuple[date, int]], posts: list[Post]) -> list[dict]:
    """A day's gain over 5 times the 30-day median daily gain, with no post at 3 times usual views in the 3 days before."""
    days = sorted(history)[-31:]
    gains = [(d2, (n2 - n1) / max((d2 - d1).days, 1)) for (d1, n1), (d2, n2) in zip(days, days[1:])]
    if len(gains) < 14:
        return []
    usual = median(g for _, g in gains)
    views = [p.views for p in posts if p.views]
    usual_views = median(views) if len(views) >= MIN_OTHERS else None
    out = []
    for day, gain in gains:
        if usual > 0 and gain > 5 * usual:
            start = datetime.combine(day - timedelta(days=3), datetime.min.time())
            viral = usual_views and any(p.views and p.views >= 3 * usual_views and start.date() <= p.at.date() <= day for p in posts)
            if not viral:
                out.append({"kind": "follower_jump", "day": day.isoformat(), "gain": round(gain),
                            "text": f"Followers rose by {round(gain):,} on {day:%d %b}, over 5 times a usual day, with no post that took off just before."})
    return out


def against_peers(engagement: float | None, comments_per_like: float | None, bench: dict[str, dict]) -> list[dict]:
    """Engagement below the 10th percentile, or comments per like outside the 5th to 95th, for the same size and category."""
    out = []
    e, c = bench.get("engagement"), bench.get("comments_per_like")
    if engagement is not None and e and engagement < e["p10"]:
        out.append({"kind": "low_engagement", "text": f"Engagement is lower than 9 in 10 similar creators ({e['sample_size']} compared)."})
    if comments_per_like is not None and c and not c["p5"] <= comments_per_like <= c["p95"]:
        side = "fewer" if comments_per_like < c["p5"] else "more"
        out.append({"kind": "odd_comments", "text": f"Far {side} comments per like than similar creators ({c['sample_size']} compared)."})
    return out


KEY = (("median_views", "Median views"), ("engagement", "Engagement"), ("views_per_follower", "Views per follower"))


def key_numbers(values: dict[str, float | None], bench: dict[str, dict]) -> dict:
    """Each key number beside the usual range for similar creators, then plain strengths and concerns."""
    rows, strengths, concerns = [], [], []
    for key, label in KEY:
        v, b = values.get(key), bench.get(key)
        rows.append({"key": key, "label": label, "value": v, "benchmark": b and {k: b[k] for k in ("p25", "p50", "p75", "sample_size", "category", "size")}})
        if v is None or not b:
            continue
        if v > b["p75"]:
            strengths.append(f"{label} is higher than 3 in 4 similar creators.")
        elif v < b["p25"]:
            concerns.append(f"{label} is lower than 3 in 4 similar creators.")
    return {"rows": rows, "strengths": strengths, "concerns": concerns}


def percentile(v: float, b: dict) -> float:
    """Where v falls among similar creators, 0 to 100, read off the stored percentiles with straight lines between them."""
    points = [(k, b[f"p{k}"]) for k in (5, 10, 25, 50, 75, 95)]
    if v <= points[0][1]:
        return 2.5
    if v >= points[-1][1]:
        return 97.5
    for (k1, x1), (k2, x2) in zip(points, points[1:]):
        if x1 <= v <= x2:
            return k1 + (k2 - k1) * ((v - x1) / (x2 - x1) if x2 > x1 else 0.5)
    return 50.0


WEIGHTS = {"engagement": 25, "audience": 25, "consistency": 20, "growth": 10, "delivery": 10, "paid_share": 10}
AUDIENCE_POINTS = {"clear": 100, "check": 60, "careful": 20}
SERIOUS = {"unusual_reach", "follower_jump"}


def new_score(engagement: float | None, audience: str | None, view_range: list[int] | None, bench: dict[str, dict], signs: list[dict]) -> dict:
    """The PDF's score, on trial beside the current one. Parts we can't judge yet are left out and the rest rescaled.
    Under 60 points of weight left: no score. A serious sign caps it at 60."""
    e = bench.get("engagement")
    parts = {
        "engagement": percentile(engagement, e) if engagement is not None and e else None,
        "audience": AUDIENCE_POINTS.get(audience or ""),
        # Steady views: the quarter-mark as a share of the three-quarter mark. 100 means every reel gets about the same.
        "consistency": round(view_range[0] / view_range[1] * 100) if view_range and view_range[1] else None,
        "growth": None,  # Needs a growth benchmark.
        "delivery": None,  # Needs deliverables with due dates (Phase 3).
        "paid_share": None,  # Needs a benchmark of paid shares.
    }
    weight = sum(WEIGHTS[k] for k, v in parts.items() if v is not None)
    rows = [{"key": k, "weight": WEIGHTS[k], "points": None if v is None else round(v)} for k, v in parts.items()]
    if weight < 60:
        return {"score": None, "parts": rows, "reason": "Not enough data"}
    total = sum(WEIGHTS[k] * v for k, v in parts.items() if v is not None) / weight
    capped = any(s["kind"] in SERIOUS for s in signs) or audience == "careful"
    return {"score": round(min(total, 60) if capped else total), "parts": rows, "capped": capped}
