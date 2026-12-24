"""Business rules with no database access, ported from frontend/src/lib (format.ts, rates.ts, store.ts)."""

import math
import re
from collections.abc import Collection
from difflib import get_close_matches
from typing import Sequence

from app import models
from app.contacts import CLIENT_FIELDS
from app.estimate import main_rate
from app.public_contacts import hide
from app.schemas import Benchmark, ClientCreator


def js_round(x: float) -> int:
    """Rounds .5 up like JavaScript's Math.round. Python's round() goes to the nearest even number."""
    return math.floor(x + 0.5)


def mask_name(name: str) -> str:
    first, *rest = name.split(" ")
    return f"{first} {rest[-1][0]}." if rest else f"{first[:3]}•••"  # A one-word name is often the handle itself.


# One table for search, filters and saved records: the words people type, or older records hold, and the
# category on the admin's list they mean. Keys are lower case.
CATEGORY_SYNONYMS = {
    "food": "Food & cooking", "cooking": "Food & cooking", "foodie": "Food & cooking", "recipes": "Food & cooking",
    "beauty": "Beauty & skincare", "skincare": "Beauty & skincare", "makeup": "Beauty & skincare",
    "tech": "Tech & gadgets", "technology": "Tech & gadgets", "gadgets": "Tech & gadgets",
    "fitness": "Fitness & health", "gym": "Fitness & health", "health": "Fitness & health",
    "finance": "Personal finance & business", "money": "Personal finance & business", "business": "Personal finance & business",
    "education": "Education & career", "career": "Education & career",
    "comedy": "Comedy & entertainment", "entertainment": "Comedy & entertainment", "funny": "Comedy & entertainment",
    "parenting": "Parenting & family", "parents": "Parenting & family", "family": "Parenting & family",
    "lifestyle": "Lifestyle & vlogs", "vlogs": "Lifestyle & vlogs",
    "music": "Music & dance", "dance": "Music & dance",
    "art": "Art, design & DIY", "design": "Art, design & DIY", "diy": "Art, design & DIY",
    "home": "Home & décor", "decor": "Home & décor", "home & decor": "Home & décor",
    "spirituality": "Spirituality & wellness", "wellness": "Spirituality & wellness",
    "books": "Books & literature", "auto": "Automobile", "cars": "Automobile",
}


def canonical_category(name: str) -> str:
    """The admin's name for a category, or the name as given if no synonym is known."""
    return CATEGORY_SYNONYMS.get(name.strip().lower(), name.strip())


def category_names(name: str) -> set[str]:
    """Every lower-case name that means the same category, for matching saved records."""
    canon = canonical_category(name)
    return {canon.lower(), *(k for k, v in CATEGORY_SYNONYMS.items() if v == canon)}


def _words(text: str) -> list[str]:
    return re.findall(r"[^\W\d_]+", text.lower())


def _sound(word: str) -> str:
    """One spelling for names people write several ways: Riddhi and Ridhi, Pooja and Puja, Lakshmi and Laxmi."""
    for a, b in (("ph", "f"), ("x", "ks"), ("w", "v"), ("ee", "i"), ("oo", "u"), ("y", "i")):
        word = word.replace(a, b)
    return re.sub(r"(.)\1+", r"\1", re.sub(r"(?<=[bcdgjkpst])h", "", word))


def close_names(typed: str, people: Sequence[tuple[str, str, str]]) -> list[str]:
    """Ids of the people, given as (id, name, handle), whose name or handle has a close spelling of every word typed."""
    wanted = [_sound(w) for w in _words(typed) if len(w) > 2]
    if not wanted:
        return []
    known = {i: {_sound(w) for w in [*_words(name), *_words(handle), "".join(_words(name))] if w} for i, name, handle in people}
    every = set().union(*known.values())
    for w in wanted:
        same_start = [k for k in every if k[0] == w[0]]  # Keeps Priya out of a search for Riya.
        near = set(get_close_matches(w, same_start, n=len(same_start) or 1, cutoff=0.8)) | {k for k in same_start if k.startswith(w)}  # Half-typed names count.
        known = {i: words for i, words in known.items() if words & near}
    return list(known)


def hide_name(text: str, c: models.Creator) -> str:
    """Takes the creator's name and handle out of text a client may read before unlocking."""
    words = sorted({c.name, c.handle, *(w for w in c.name.split() if len(w) > 2)} - {""}, key=len, reverse=True)
    return re.sub(rf"(?<!\w)(?:{'|'.join(map(re.escape, words))})(?:\s+(?:{'|'.join(map(re.escape, words))}))*(?!\w)", "This creator", text, flags=re.I) if words else text


def mask_handle(handle: str) -> str:
    return f"@{handle[:2]}••••••"


def for_client(c: models.Creator, contact: Collection[str] | None, unlocked: bool, notes: str | None = None, *, joined: bool = False) -> ClientCreator:
    """The only way a creator leaves the API for a client. It says which contacts exist, after an unlock, but never holds their values.

    contact is the types on file, such as ("email", "manager_name"), passed only for unlocked creators.
    """
    base = {f: getattr(c, f) for f in ClientCreator.model_fields if hasattr(c, f)}
    m = c.metrics or {}
    base |= {"median_views": m.get("medianViews"), "view_range": m.get("viewRange"), "ad_views": m.get("adViews"), "normal_views": m.get("normalViews"), "brands": [x["brand"] for x in c.collabs or []],
             "score_parts": m.get("parts") or [], "audience": m.get("audience"), "best_for": (c.ai or {}).get("bestFor") or []}
    if (r := m.get("report") or {}).get("usualViews"):
        base["usual"] = {"views": r["usualViews"], "engagement": r["usualEngagement"]}
    shared = c.shared or {}
    asked = shared.get("rates", {}).get(main_rate(c))
    # Someone may have typed another price since. Then it is no longer the creator's own.
    base |= {"price_confirmed": bool(asked) and asked == c.rate_per_reel, "audience_shared": bool(shared.get("audience")), "shared": None, "joined": joined}
    base.update(name=hide(c.name), handle=f"@{c.handle}" if c.handle else "", avatar=(c.page or {}).get("avatar"),
                bio=hide((c.page or {}).get("bio") or "") or None, summary=hide(c.summary or ""))
    if not unlocked:
        # Public identity and basic performance. Never put paid fields in a locked
        # response, including rows nested in search results, plans or suggestions.
        base.update(rate_per_reel=None, rate_per_story=None, price_confirmed=False, ad_views=None, normal_views=None,
                    brands=[], best_for=[], score_parts=[], usual=None, fake_follower_pct=None, follower_growth_30d=None,
                    estimated=[k for k in c.estimated or [] if not k.startswith("rate.")],
                    recent_posts=[{k: v for k, v in x.items() if k in {"label", "views", "likes", "comments"}} for x in c.recent_posts])
        return ClientCreator(**base, unlocked=False)
    contact = contact or ()
    through_manager = not any(k in contact for k in ("email", "phone", "whatsapp")) and any(k in contact for k in ("manager_email", "manager_phone"))
    return ClientCreator(
        **{k: v for k, v in base.items() if k != "shared"},
        shared={"at": shared.get("audienceAt") or shared.get("at") or shared["overview"]["at"], "audience": shared.get("audience") or {}, "source": shared.get("source"), "overview": shared.get("overview")} if shared.get("audience") or shared.get("overview") else None,
        analysis={**m["report"], "facts": m.get("facts") or {}, "postsPerWeek": m.get("postsPerWeek"), "watchers": (c.ai or {}).get("audience") or "", "cautions": (c.ai or {}).get("cautions") or [], "insights": (c.ai or {}).get("insights")} if m.get("report") else None,
        unlocked=True,
        contacts=[field for field, types in CLIENT_FIELDS.items() if any(t in contact for t in types)],
        notes=hide(notes) if notes else notes,
        manager=through_manager,
    )


BANDS = [("5K to 25K", 0, 25e3), ("25K to 50K", 25e3, 5e4), ("50K to 1L", 5e4, 1e5), ("1L to 5L", 1e5, 5e5), ("Over 5L", 5e5, math.inf)]


def _tidy(n: float) -> int:
    return max(500, js_round(n / 500) * 500)


def real_rate(c: models.Creator) -> bool:
    return bool(c.rate_per_reel) and f"rate.{main_rate(c)}" not in (c.estimated or [])


def benchmark(same_category_live: Sequence[models.Creator], c: models.Creator) -> Benchmark | None:
    """How a creator's reel rate compares with live creators in the same category and follower band."""
    label, lo, hi = next(b for b in BANDS if c.followers < b[2])
    if not real_rate(c):  # Comparing an estimate with an average would say nothing.
        return None
    same_category_live = [x for x in same_category_live if real_rate(x) and x.platform == c.platform]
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
