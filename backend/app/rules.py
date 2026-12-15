"""Business rules with no database access, ported from frontend/src/lib (format.ts, rates.ts, store.ts)."""

import math
from typing import Sequence

from app import models
from app.schemas import Benchmark, ClientCreator


def js_round(x: float) -> int:
    """Rounds .5 up like JavaScript's Math.round. Python's round() goes to the nearest even number."""
    return math.floor(x + 0.5)


def mask_name(name: str) -> str:
    first, *rest = name.split(" ")
    return f"{first} {rest[-1][0]}." if rest else first


def mask_handle(handle: str) -> str:
    return f"@{handle[:2]}••••••"


def for_client(c: models.Creator, contact: dict[str, str] | None, unlocked: bool, notes: str | None = None) -> ClientCreator:
    """The only way a creator leaves the API for a client. Contact fields are filled only after an unlock.

    contact is the decrypted {type: value} from app.contacts.decrypt_contacts, passed only for unlocked creators.
    """
    base = {f: getattr(c, f) for f in ClientCreator.model_fields if hasattr(c, f)}
    if not unlocked:
        return ClientCreator(**{**base, "name": mask_name(c.name), "handle": mask_handle(c.handle)}, unlocked=False)
    contact = contact or {}
    return ClientCreator(
        **{**base, "handle": f"@{c.handle}"},
        unlocked=True,
        email=contact.get("email") or contact.get("manager_email"),
        phone=contact.get("phone") or contact.get("whatsapp") or contact.get("manager_phone"),
        notes=notes,
    )


BANDS = [("5K to 25K", 0, 25e3), ("25K to 50K", 25e3, 5e4), ("50K to 1L", 5e4, 1e5), ("1L to 5L", 1e5, 5e5), ("Over 5L", 5e5, math.inf)]


def _tidy(n: float) -> int:
    return max(500, js_round(n / 500) * 500)


def benchmark(same_category_live: Sequence[models.Creator], c: models.Creator) -> Benchmark | None:
    """How a creator's reel rate compares with live creators in the same category and follower band."""
    label, lo, hi = next(b for b in BANDS if c.followers < b[2])
    band = [x for x in same_category_live if lo <= x.followers < hi]
    if len(band) >= 3:
        avg = sum(x.rate_per_reel for x in band) / len(band)
        return Benchmark(label=f"{c.category}, {label} followers", average=_tidy(avg), diff_pct=js_round((c.rate_per_reel / avg - 1) * 100), sample=len(band))
    # Fewer than three is not a benchmark, so compare with the whole category on cost per view instead.
    per_view = [x.rate_per_reel / x.avg_reel_views for x in same_category_live if x.avg_reel_views]
    if len(per_view) < 3 or not c.avg_reel_views:
        return None
    avg = sum(per_view) / len(per_view) * c.avg_reel_views
    return Benchmark(label=f"{c.category} creators with similar reel views", average=_tidy(avg), diff_pct=js_round((c.rate_per_reel / avg - 1) * 100), sample=len(per_view))


def unlock_blocker(client: models.Client, settings: dict, unlocks_last_hour: int) -> str | None:
    """Why this client can't unlock right now, or None. Same messages as the frontend's unlockBlocker."""
    if client.status == "suspended":
        return "Your account is suspended. Contact support to restore it."
    if client.status == "limited":
        return "Unlocks are paused on your account while our team reviews recent activity."
    if not settings.get("permissions", {}).get("Unlock creators", {}).get("client"):
        return "An admin has turned off unlocks for clients."
    if client.credits < 1:
        return "You're out of credits. Top up or move to a bigger plan."
    if unlocks_last_hour >= settings["blockPerHour"]:
        return f"You've reached the limit of {settings['blockPerHour']} unlocks an hour. Try again later."
    return None


def peak_per_hour(times: list) -> int:
    """Most unlocks inside any 60-minute window. Same as the frontend's peakUnlocksPerHour."""
    times = sorted(times)
    best = start = 0
    for i, t in enumerate(times):
        while (t - times[start]).total_seconds() > 3600:
            start += 1
        best = max(best, i - start + 1)
    return best
