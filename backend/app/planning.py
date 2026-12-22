"""Planning numbers for a campaign: forecast, brand fit, fair price, clashes, outreach, roll-ups and trends.

Pure functions over rows already loaded, so each formula can be tested on its own. Rules: docs/logic/planning.md.
"""

import re
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from statistics import quantiles

from app.estimate import BRAND_TAG
from app.metrics import size
from app.rules import canonical_category

VIDEO = ("reel", "post", "youtube", "video", "short")  # Deliverables that get views. Stories are left out of the forecast.
FIT = {"audience": 30, "category": 25, "budget": 15, "results": 15, "conflicts": 15}
CLASH_DAYS = 90
FAIR_MIN_DEALS = 10
IDEA_DAYS, IDEA_CREATORS = 45, 5
COVERAGE_MIN = 50  # Live creators in a category before its trends are shown.
HASHTAG = re.compile(r"#(\w{3,40})")


def _at(text: str) -> datetime:
    t = datetime.fromisoformat(text)
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)  # Older saved posts have no zone; they were stored in UTC.


def brand_tags(text: str) -> set[str]:
    return {t.lstrip("@").rstrip(".").lower() for t in BRAND_TAG.findall(text or "")}


def deliverable_counts(deliverables: dict | None) -> tuple[int, int]:
    """(video posts, stories) agreed in a campaign."""
    d = deliverables or {}
    return sum(int(d.get(k) or 0) for k in VIDEO), int(d.get("story") or 0)


def fee(c, deliverables: dict | None) -> int | None:
    """The creator's listed rates for everything in the campaign, or None when a rate is missing."""
    videos, stories = deliverable_counts(deliverables)
    if (videos and not c.rate_per_reel) or (stories and not c.rate_per_story):
        return None
    return videos * (c.rate_per_reel or 0) + stories * (c.rate_per_story or 0)


def forecast(metrics: dict | None, videos: int) -> dict | None:
    """Typical views for the campaign's video posts: low (25th percentile), middle (median) and high (75th)."""
    m = metrics or {}
    mid, span = m.get("medianViews"), m.get("viewRange")
    if mid is None or not span or not videos:
        return None
    return {"low": span[0] * videos, "mid": mid * videos, "high": span[1] * videos}


def add_forecasts(parts: list[dict | None]) -> dict:
    """Totals the known forecasts and says how many creators had none."""
    known = [p for p in parts if p]
    total = {k: sum(p[k] for p in known) for k in ("low", "mid", "high")} if known else None
    return {"range": total, "missing": len(parts) - len(known)}


def _matches(want: list[str], have: list[str]) -> bool | None:
    if not want:
        return None  # The brand asked for anyone.
    return bool({x.lower() for x in want} & {x.lower() for x in have if x})


def mentions(posts: list[dict], since: datetime) -> dict[str, list[dict]]:
    """Brand handles tagged in posts since a date, with the posts."""
    out: dict[str, list[dict]] = defaultdict(list)
    for p in posts:
        if _at(p["at"]) < since:
            continue
        for tag in brand_tags(p.get("text")):
            out[tag].append(p)
    return out


def clashes(campaign, creator, posts: list[dict], kit: dict | None, today: date) -> list[dict]:
    """Competitor posts in the last 90 days, and commitments or declined categories the creator wrote in their media kit."""
    out = []
    rivals = {x.lower().lstrip("@") for x in (getattr(campaign, "competitors", None) or [])}
    start = datetime.combine(today - timedelta(days=CLASH_DAYS), datetime.min.time(), tzinfo=timezone.utc)
    for brand, found in mentions(posts, start).items():
        if brand in rivals:
            last = max(found, key=lambda p: p["at"])
            out.append({"kind": "competitor post", "brand": f"@{brand}", "until": (_at(last["at"]).date() + timedelta(days=CLASH_DAYS)).isoformat(),
                        "paid": max((p.get("paid") or 0) for p in found) >= 0.5, "posts": [p["url"] for p in found[:2]]})
    booking = ((kit or {}).get("booking") or {})
    said = " ".join(str(booking.get(k) or "") for k in ("conflicts", "exclude")).lower()
    for rival in rivals:
        if rival and rival in said:
            out.append({"kind": "creator's own note", "brand": f"@{rival}", "until": None, "paid": None, "posts": []})
    wanted = {canonical_category(x).lower() for x in campaign.categories or []}
    declined = {canonical_category(x.strip()).lower() for x in str(booking.get("exclude") or "").split(",") if x.strip()}
    for cat in wanted & declined:
        out.append({"kind": "declined category", "brand": cat, "until": None, "paid": None, "posts": []})
    return out


def brand_fit(campaign, c, price: int | None, found: list[dict]) -> dict:
    """0 to 100, with the parts and the top reasons. A clash with a competitor makes it 0.

    Audience uses the creator's own city and languages: audience breakdowns are only on accounts that connected.
    Parts with nothing to go on are left out and the rest are scaled back to 100.
    """
    if found:
        return {"score": 0, "parts": {}, "reasons": [f"Clash: {found[0]['kind']} for {found[0]['brand']}"]}
    parts, reasons = {}, []
    city = _matches(campaign.cities, [c.city, c.state])
    lang = _matches(campaign.languages, c.languages or [])
    looked = [x for x in (city, lang) if x is not None]
    parts["audience"] = FIT["audience"] * (sum(looked) / len(looked) if looked else 1)
    if looked:
        reasons.append("Based in a city you want" if city else "Outside your cities" if city is False else "Posts in your language" if lang else "Doesn't post in your languages")
    want = {canonical_category(x).lower() for x in campaign.categories or []}
    mine = {canonical_category(x).lower() for x in (c.category, c.secondary_category) if x}
    if not want or want & mine:
        parts["category"] = FIT["category"]
        if want:
            reasons.append(f"{c.category} matches your category")
    else:
        parts["category"] = FIT["category"] * 0.5 if {x.lower() for x in c.niches or []} & want else 0
        reasons.append(f"{c.category or 'Uncategorised'} is outside your categories")
    top = campaign.budget_max
    if price is not None and top:
        parts["budget"] = FIT["budget"] if price <= top else FIT["budget"] * 0.5 if price <= top * 1.25 else 0
        reasons.append("Listed rate fits the budget" if price <= top else "Listed rate is over the budget")
    elif not top:
        parts["budget"] = FIT["budget"]
    if c.quality_score is not None:
        parts["results"] = FIT["results"] * c.quality_score / 100
    parts["conflicts"] = FIT["conflicts"]
    used = sum(FIT[k] for k in parts)
    score = round(sum(parts.values()) * 100 / used)
    return {"score": score, "parts": {k: round(v, 1) for k, v in parts.items()}, "reasons": reasons[:3]}


def fair_price(accepted: list[tuple[int, int]]) -> dict | None:
    """25th to 75th percentile of agreed fees per 1,000 median views, from (fee, median views of the posts) pairs. Needs 10 deals."""
    per = [fee * 1000 / views for fee, views in accepted if fee > 0 and views]
    if len(per) < FAIR_MIN_DEALS:
        return None
    q = quantiles(per, n=4, method="inclusive")
    return {"low": round(q[0]), "high": round(q[2]), "deals": len(per)}


def price_check(price: int | None, views: int | None, band: dict | None) -> str | None:
    if price is None or not views or not band:
        return None
    per = price * 1000 / views
    return "below the usual range" if per < band["low"] else "above the usual range" if per > band["high"] else "within the usual range"


def outreach(deals: list[dict]) -> dict:
    """Offers the brand sent, and how far each got. A step counts everything past it."""
    sent = [d for d in deals if d["startedBy"] == "brand"]
    return {
        "sent": len(sent),
        "seen": sum(1 for d in sent if d["seen"]),
        "replied": sum(1 for d in sent if d["replied"] or d["status"] != "offered"),
        "accepted": sum(1 for d in sent if d["status"] in ("agreed", "posted", "done")),
        "declined": sum(1 for d in sent if d["status"] == "declined"),
    }


def regional(rows: list[dict]) -> list[dict]:
    """Creators, fees and forecast by language and city tier, for a regional plan."""
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for r in rows:
        for lang in r["languages"] or ["Not known"]:
            groups[(lang, r["tier"] or "Not known")].append(r)
    out = []
    for (lang, tier), items in sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        out.append({"language": lang, "tier": tier, "creators": len(items), "fee": sum(r["fee"] or 0 for r in items),
                    "forecast": add_forecasts([r["forecast"] for r in items])})
    return out


def rollup(rows: list[dict], by: str) -> list[dict]:
    """Report rows grouped by month, category, size or campaign. Each row is one creator in one campaign."""
    groups: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        key = {"month": r["month"], "category": r["category"] or "Uncategorised", "size": size(r["followers"]) or "under 1K", "campaign": r["campaign"]}[by]
        groups[key].append(r)
    out = []
    for key, items in sorted(groups.items()):
        spend, views = sum(r["fee"] for r in items), sum(r["views"] or 0 for r in items)
        orders = sum(r["orders"] for r in items)
        out.append({"key": key, "creators": len({r["creatorId"] for r in items}), "campaigns": len({r["campaign"] for r in items}), "spend": spend,
                    "views": views, "clicks": sum(r["clicks"] for r in items), "orders": orders,
                    "costPer1000Views": round(spend * 1000 / views, 2) if views else None, "costPerOrder": round(spend / orders, 2) if orders else None})
    return out


def repeat_signal(deals: list[dict]) -> dict | None:
    """On-time delivery and brands that came back, from finished deals across Creolytics. None before any are finished."""
    done = [d for d in deals if d["status"] == "done"]
    if not done:
        return None
    timed = [d for d in done if d["due"]]
    on_time = sum(1 for d in timed if d["doneAt"] <= d["due"])
    by_brand: dict[str, int] = defaultdict(int)
    for d in done:
        by_brand[d["client"]] += 1
    return {"finished": len(done), "onTime": round(on_time * 100 / len(timed)) if timed else None, "returningBrands": sum(1 for n in by_brand.values() if n > 1)}


def ideas(posts_by_creator: dict[str, list[dict]]) -> list[dict]:
    """Brand + hashtag pairs that at least 5 creators used within 45 days of each other: a campaign another brand ran."""
    seen: dict[tuple[str, str], list[tuple[datetime, str, str]]] = defaultdict(list)
    for creator, posts in posts_by_creator.items():
        for p in posts:
            text = p.get("text") or ""
            brands = brand_tags(text)
            tags = {t.lower() for t in HASHTAG.findall(text)}
            for b in brands:
                for t in tags:
                    seen[(b, t)].append((_at(p["at"]), creator, p["url"]))
    out = []
    for (brand, tag), hits in seen.items():
        hits.sort()
        for i, (start, _, _) in enumerate(hits):  # The busiest 45-day window.
            window = [h for h in hits[i:] if h[0] - start <= timedelta(days=IDEA_DAYS)]
            people = {h[1] for h in window}
            if len(people) >= IDEA_CREATORS:
                out.append({"brand": f"@{brand}", "hashtag": f"#{tag}", "creators": len(people), "posts": len(window),
                            "from": window[0][0].date().isoformat(), "to": window[-1][0].date().isoformat(), "examples": [h[2] for h in window[:3]]})
                break
    return sorted(out, key=lambda x: -x["creators"])


def competitors(brands: list[str], posts_by_creator: dict[str, list[dict]], since: datetime) -> dict:
    """Share of voice for up to 5 brands: who posted about each in the period, and creators shared between them."""
    want = [b.lower().lstrip("@") for b in brands][:5]
    who: dict[str, set[str]] = {b: set() for b in want}
    posts: dict[str, int] = dict.fromkeys(want, 0)
    paid: dict[str, int] = dict.fromkeys(want, 0)
    for creator, items in posts_by_creator.items():
        for brand, found in mentions(items, since).items():
            if brand in who:
                who[brand].add(creator)
                posts[brand] += len(found)
                paid[brand] += sum(1 for p in found if (p.get("paid") or 0) >= 0.8)
    total = sum(posts.values())
    shared = set.union(*[a & b for i, a in enumerate(who.values()) for b in list(who.values())[i + 1:]], set())
    return {"brands": [{"brand": f"@{b}", "creators": len(who[b]), "posts": posts[b], "paidPosts": paid[b],
                        "share": round(posts[b] * 100 / total, 1) if total else 0} for b in want], "sharedCreators": len(shared)}
