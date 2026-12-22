"""Campaign report formulas and tracked-link helpers. Pure functions; rules: docs/logic/campaign-report.md.

A ratio whose bottom number is 0 or missing is None, shown as a dash. Never a guess.
"""

import hashlib
import hmac
import re
from datetime import date
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

BOT = re.compile(r"bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|monitor", re.I)


def ratio(top: float | None, bottom: float | None, times: float = 1) -> float | None:
    return None if top is None or not bottom else round(top / bottom * times, 2)


def summary(spend: float, posts: list[dict], orders: list[dict]) -> dict:
    """posts: {views, likes, comments, shares, saves, video}. orders: {value, returned}. Says which counts were used."""
    def total(key, rows):
        known = [p[key] for p in rows if p.get(key) is not None]
        return sum(known) if known else None

    videos = [p for p in posts if p.get("video")]
    counts = [k for k in ("likes", "comments", "shares", "saves") if total(k, posts) is not None]
    engagement = sum(total(k, posts) for k in counts) if counts else None
    video_spend = spend * len(videos) / len(posts) if posts else None  # Spend split evenly per post; shortcut: no per-post fee yet, use deal fees per format when deliverables carry them.
    kept = [o for o in orders if not o.get("returned")]
    net = sum(o["value"] for o in kept) if kept else None
    return {
        "spend": spend, "posts": len(posts), "views": total("views", posts), "engagement": engagement, "engagementCounts": counts,
        "costPerEngagement": ratio(spend, engagement),
        "costPerView": ratio(video_spend, total("views", videos)),
        "costPer1000Views": ratio(video_spend, total("views", videos), 1000),
        "orders": len(kept), "orderValue": net, "costPerOrder": ratio(spend, len(kept)), "returnOnSpend": ratio(net, spend),
    }


def visitor(secret: str, day: date, ip: str, agent: str) -> str:
    """The same visitor on the same day gets the same id. The salt changes daily and the IP is never stored."""
    salt = hmac.new(secret.encode(), day.isoformat().encode(), hashlib.sha256).digest()
    return hmac.new(salt, f"{ip}|{agent}".encode(), hashlib.sha256).hexdigest()[:32]


def safe_destination(url: str) -> bool:
    parts = urlsplit(url.strip())
    return parts.scheme in ("http", "https") and bool(parts.netloc) and " " not in url


def with_utm(url: str, campaign: str, creator: str) -> str:
    """Adds our UTM tags; tags the brand already set stay."""
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    for k, v in {"utm_source": "creolytics", "utm_medium": "influencer", "utm_campaign": campaign, "utm_content": creator}.items():
        query.setdefault(k, v)
    return urlunsplit(parts._replace(query=urlencode(query)))


def device(agent: str) -> str:
    return "mobile" if re.search(r"mobile|android|iphone", agent, re.I) else "tablet" if re.search(r"ipad|tablet", agent, re.I) else "desktop"
