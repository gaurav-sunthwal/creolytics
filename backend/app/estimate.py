"""Fills the gaps no platform answers, without another AI call: typical rates, payment types and past brand deals.

Everything filled here is listed in Creator.estimated until a person changes it, so a guess is never shown as a fact.
Sources and formulas: docs/logic/estimates.md.
"""

import math
import re

from app.models import Creator
from app.platforms import PublicProfile

# followers: (low, high) in INR, from published 2025-26 Indian rate cards. Review twice a year.
REEL = {10_000: (6_000, 15_000), 100_000: (35_000, 80_000), 500_000: (150_000, 350_000), 2_000_000: (500_000, 1_200_000), 10_000_000: (1_000_000, 2_500_000)}
YOUTUBE = {10_000: (15_000, 30_000), 100_000: (60_000, 120_000), 500_000: (150_000, 350_000), 2_000_000: (400_000, 800_000), 10_000_000: (800_000, 1_200_000)}
SHARE_OF_REEL = {"story": 0.3, "post": 0.5}
KEYS = {"instagram": ("reel", "story", "post"), "youtube": ("youtube",)}

# Paid-post evidence, strongest first (docs/logic/estimates.md). Only PAID_AT or above counts as paid.
SPONSORED = re.compile(r"#(?:ad|ads|sponsored|paidpartnership|paidpromotion|collab)\b|\bpaid partnership\b|\bsponsored by\b|\bin (?:paid )?(?:partnership|association|collaboration) with\b", re.I)
BRAND_TAG = re.compile(r"(?<![\w.])@[\w.]{2,30}")
LINK_IN_BIO = re.compile(r"\blink in (?:my )?bio\b", re.I)
PAID_AT = 0.8
AFFILIATE = re.compile(r"\b(?:use|with) (?:my )?(?:code|coupon)\b|\baffiliate\b|\bdiscount code\b", re.I)
GIFTED = re.compile(r"#gifted|\bgifted\b|\bbarter\b", re.I)


def tidy(n: float) -> int:
    """Two significant figures: anything finer would look more exact than it is."""
    step = 10 ** (int(math.log10(n)) - 1)
    return round(n / step) * step


def _between(table: dict, followers: int) -> tuple[float, float]:
    """Straight line on a log scale between the two nearest rows; flat past either end."""
    points = sorted(table)
    x = min(max(followers, points[0]), points[-1])
    hi = next(p for p in points if p >= x)
    lo = max((p for p in points if p <= x))
    t = 0 if hi == lo else math.log(x / lo) / math.log(hi / lo)
    return tuple(a * (b / a) ** t for a, b in zip(table[lo], table[hi]))


def typical_rates(platform: str, followers: int) -> dict[str, dict]:
    base = _between(YOUTUBE if platform == "youtube" else REEL, followers)
    return {k: {"min": tidy(base[0] * SHARE_OF_REEL.get(k, 1)), "max": tidy(base[1] * SHARE_OF_REEL.get(k, 1))} for k in KEYS[platform]}


def fill_rates(c: Creator) -> None:
    """Updates only rates that are still estimates. A rate someone typed is never touched."""
    keys = [k for k in KEYS.get(c.platform, ()) if f"rate.{k}" in c.estimated]
    if keys and c.followers:
        typical = typical_rates(c.platform, c.followers)
        c.rate_card = {**(c.rate_card or {}), **{k: typical[k] for k in keys}}
    sync_rates(c)


def main_rate(c: Creator) -> str:
    """What rate_per_reel holds: the price of a video for a YouTube creator."""
    return "youtube" if c.platform == "youtube" else "reel"


def sync_rates(c: Creator) -> None:
    """The single reel and story rates brands filter on: the middle of an estimate, the starting price of a real one."""
    for key, column in ((main_rate(c), "rate_per_reel"), ("story", "rate_per_story")):
        r = (c.rate_card or {}).get(key)
        if r:
            middle = f"rate.{key}" in (c.estimated or []) and r["min"] and r["max"]
            setattr(c, column, tidy((r["min"] + r["max"]) / 2) if middle else r["min"] or r["max"] or 0)
        elif c.external_id:
            setattr(c, column, 0)


def paid_confidence(caption: str) -> float:
    """0.8: a paid hashtag or phrase with a brand tag. 0.5: the same without a tag, or a tag with a code or link-in-bio offer.
    0.2: a tag alone, which is a mention. Instagram's own paid-partnership label (1.0) isn't in the data we can read."""
    tagged = bool(BRAND_TAG.search(caption))
    if SPONSORED.search(caption):
        return 0.8 if tagged else 0.5
    if tagged:
        return 0.5 if AFFILIATE.search(caption) or LINK_IN_BIO.search(caption) else 0.2
    return 0.0


def is_ad(caption: str) -> bool:
    return paid_confidence(caption) >= PAID_AT


def payment_types(p: PublicProfile) -> list[str]:
    """Above our follower minimum, paid work is the norm. Codes and gifts are read from their own captions."""
    text = "\n".join(x.caption for x in p.posts)
    return [*(["barter"] if GIFTED.search(text) else []), *(["performance"] if AFFILIATE.search(text) else []), "paid"]


def brand_deals(p: PublicProfile, brands: list[str]) -> list[dict]:
    """Keeps a brand the AI named only if a sponsored caption really contains it, and links that post."""
    squash = lambda s: re.sub(r"[\W_]+", "", s.lower())  # noqa: E731
    out = {}
    for brand in brands:
        key = squash(brand)
        if len(key) < 3 or key in (squash(p.handle), squash(p.name)):
            continue
        if post := next((x for x in p.posts if key in squash(x.caption) and is_ad(x.caption)), None):
            out.setdefault(key, {"brand": brand.strip(" @#")[:200], "link": post.url})
    return list(out.values())[:10]


def values(c: Creator) -> dict:
    """What each name in Creator.estimated stands for."""
    plain = {"city": c.city, "state": c.state, "gender": c.gender, "paymentTypes": c.payment_types, "collabs": c.collabs}
    return {**plain, **{f"rate.{k}": v for k, v in (c.rate_card or {}).items()}}
