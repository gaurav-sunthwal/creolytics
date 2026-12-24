"""Adding a creator from a link: duplicate check, public data, minimums, AI sorting, category quota, save."""

import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, or_, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import classify, contacts as vault, estimate, metrics, public_contacts, score, signs
from app.auth import load_settings
from app.db import elevated
from app.models import ApiUsage, Benchmark, Creator, CreatorSnapshot, EntryHistory, Lead, Profile
from app.rules import canonical_category
from app.platforms import ADAPTERS, Post, PublicProfile, Unavailable
from app.views import IST, alert

# Used until the admin saves their own in Settings.
DEFAULTS = {
    "categories": [
        "Fashion", "Beauty & skincare", "Food & cooking", "Travel", "Fitness & health", "Lifestyle & vlogs", "Tech & gadgets",
        "Personal finance & business", "Education & career", "Comedy & entertainment", "Parenting & family", "Home & décor", "Gaming",
        "Automobile", "Music & dance", "Art, design & DIY", "Sports", "Pets", "Spirituality & wellness", "Photography", "Books & literature",
    ],
    "defaultQuota": 100,
    "quotas": {},  # {platform: {category: limit}}, only where it differs from defaultQuota.
    "minFollowers": {"instagram": 0, "youtube": 0},  # 0 is off.
    "maxIdleDays": 30,
    "linksPerDay": 500,
    # Prices are our own estimate for the budget, set on the high side. Check them against the provider's price list.
    "llm": {"monthlyCapInr": 1000, "inputInrPerMillion": 30, "outputInrPerMillion": 150},
    "youtubeEngagement": False,  # YouTube's policies need approval before calculated metrics are shown.
}


def config(db: Session) -> dict:
    stored = load_settings(db)
    return {k: {**v, **stored.get(k, {})} if isinstance(v, dict) else stored.get(k, v) for k, v in DEFAULTS.items()}


def quota(cfg: dict, platform: str, category: str) -> int:
    return cfg["quotas"].get(platform, {}).get(category, cfg["defaultQuota"])


def counts(db: Session, platform: str) -> dict[str, int]:
    """Creators per category. Only ones added from a link count, so sample and hand-typed records don't use up a quota."""
    return dict(db.execute(
        select(Creator.category, func.count())
        .where(Creator.platform == platform, Creator.external_id.is_not(None), Creator.status.not_in(("rejected", "inactive")), Creator.category != "")
        .group_by(Creator.category)
    ).all())


def board(db: Session, cfg: dict, platform: str) -> list[dict]:
    with elevated(db):
        have = counts(db, platform)
    return [{"name": c, "added": have.get(c, 0), "limit": quota(cfg, platform, c)} for c in cfg["categories"]]


def quota_full(db: Session, cfg: dict, platform: str, category: str) -> str | None:
    """Call inside the transaction that saves. The lock makes a second save in this category wait for the first."""
    db.execute(text("select pg_advisory_xact_lock(hashtext(:k))"), {"k": f"quota:{platform}:{category}"})
    have, limit = counts(db, platform).get(category, 0), quota(cfg, platform, category)
    if have >= limit:
        return f"{category} is full ({have}/{limit}) for {ADAPTERS[platform].LABEL} — add a different category."
    return None


# Outside services ----------------------------------------------------------------------------------------------------


def llm_spent(db: Session) -> float:
    month = datetime.now(IST).date().replace(day=1)
    return db.scalar(select(func.coalesce(func.sum(ApiUsage.cost_inr), 0)).where(ApiUsage.service == "llm", ApiUsage.day >= month)) or 0


def record(db: Session, service: str, *, units: int = 1, error: bool = False, tokens: tuple[int, int] = (0, 0), cost: float = 0) -> None:
    """Adds one call to today's usage and commits, so it counts even if the creator isn't saved."""
    row = {"day": datetime.now(IST).date(), "service": service, "calls": 1, "errors": int(error), "units": units, "input_tokens": tokens[0], "output_tokens": tokens[1], "cost_inr": cost}
    stmt = insert(ApiUsage).values(row)
    db.execute(stmt.on_conflict_do_update(index_elements=["day", "service"], set_={k: getattr(ApiUsage, k) + stmt.excluded[k] for k in row if k not in ("day", "service")}))
    db.commit()


def fetch(db: Session, platform: str, handle: str, *, bio_only: bool = False, newest_only: bool = False) -> PublicProfile:
    db.commit()  # Gives the database connection back while we wait for the platform.
    try:
        adapter = ADAPTERS[platform]
        p = (adapter.fetch_bio if bio_only else adapter.fetch_newest if newest_only else adapter.fetch)(handle)
    except Unavailable as e:
        record(db, platform, error=e.kind != "not_found")
        raise
    record(db, platform, units=p.units)
    return p


def sort_into_category(db: Session, cfg: dict, p: PublicProfile) -> tuple[classify.Classification | None, str | None]:
    """(answer, None), or (None, why there is no answer). Never calls the model once the month's budget is used."""
    cap = cfg["llm"]["monthlyCapInr"]
    before = llm_spent(db)
    # shortcut: calls already in flight when the cap is reached still finish, so it can be passed by a few paise. Reserve the cost first if it must be exact.
    if before >= cap:
        return None, "This month's AI budget is used up"
    if not classify.configured():
        return None, "AI sorting isn't set up"
    db.commit()
    a = classify.classify(p, cfg["categories"])
    charge_llm(db, cfg, before, (a.input_tokens, a.output_tokens), a.result is None)
    return a.result, None if a.result else "AI sorting didn't work"


def charge_llm(db: Session, cfg: dict, before: float, tokens: tuple[int, int], error: bool) -> None:
    """Counts one model call against the month's AI budget, and tells the admin at 80% and 100%."""
    cap = cfg["llm"]["monthlyCapInr"]
    cost = (tokens[0] * cfg["llm"]["inputInrPerMillion"] + tokens[1] * cfg["llm"]["outputInrPerMillion"]) / 1_000_000
    record(db, "llm", error=error, tokens=tokens, cost=cost)
    after = llm_spent(db)
    for pct in (80, 100):
        if before < cap * pct / 100 <= after:
            alert(db, f"AI budget {pct}% used", f"₹{after:.2f} of ₹{cap} this month." + (" New creators now wait for you to pick a category." if pct == 100 else ""))
            db.commit()


# Saving ----------------------------------------------------------------------------------------------------------------


def read_stats(c: Creator, p: PublicProfile, cfg: dict, now: datetime) -> dict:
    """Puts the public numbers on the creator and returns the metrics. Works for someone who isn't in the database too."""
    m = metrics.compute(p.posts, p.followers, complete=p.posts_complete, now=now)
    m |= metrics.ads_against_rest(p.posts, estimate.is_ad, now)
    m["basis"]["source"] = f"{c.platform} API"
    if c.platform == "youtube" and not cfg["youtubeEngagement"]:
        m["engagementRate"] = None
    c.handle, c.name, c.profile_url = p.handle, c.name or p.name[:200], p.url  # A name someone corrected is kept.
    c.followers, c.posts, c.avg_reel_views, c.engagement_rate = p.followers or 0, p.post_count, m["averageViews"], m["engagementRate"]
    c.stats_at, c.last_verified_at, c.stats_unavailable = now, now, None
    used = [x for x in metrics.window(p.posts, now) if None not in (x.views, x.likes, x.comments)]
    c.recent_posts = [{"label": f"{x.at.day} {x.at:%b}", "views": x.views, "likes": x.likes, "comments": x.comments, "url": x.url} for x in reversed(used)]
    c.page = public_page(p)
    return m | {"facts": {**p.facts, "follows": p.follows}}


def apply_stats(db: Session, c: Creator, p: PublicProfile, cfg: dict) -> None:
    """Writes the public numbers and today's snapshot. Needs the creator to be in the database already."""
    now = datetime.now(timezone.utc)
    m = read_stats(c, p, cfg, now)
    estimate.fill_rates(c)
    today = datetime.now(IST).date()
    snap = db.get(CreatorSnapshot, (c.id, today)) or CreatorSnapshot(creator_id=c.id, day=today)
    snap.followers, snap.avg_reel_views, snap.engagement_rate, snap.media_count = c.followers, c.avg_reel_views, c.engagement_rate, c.posts
    # Enough to work the numbers out again if a formula changes. No captions.
    newest = sorted(p.posts, key=lambda x: x.at, reverse=True)[:50]
    snap.posts = [{"at": x.at.isoformat(), "views": x.views, "likes": x.likes, "comments": x.comments, "url": x.url, "video": x.is_video, "kind": x.kind, "ad": estimate.is_ad(x.caption), "paid": estimate.paid_confidence(x.caption)} for x in newest]
    db.add(snap)
    db.flush()  # The history below includes today.
    rate_creator(db, c, p.posts, m, cfg, lambda x: estimate.is_ad(x.caption), now)


def public_page(p: PublicProfile) -> dict:
    """What a visitor to their profile sees, for clients who unlocked them. Only web links, because strangers typed them."""
    link = lambda u: u if u.startswith(("https://", "http://")) else None  # noqa: E731
    newest = sorted(p.posts, key=lambda x: x.at, reverse=True)[:50]
    return {"avatar": link(p.avatar), "bio": p.bio[:2000], "posts": [
        {"at": x.at.isoformat(), "kind": x.kind, "url": x.url, "text": x.caption[:1000], "thumb": link(x.thumb), "views": x.views, "likes": x.likes, "comments": x.comments, "ad": estimate.is_ad(x.caption), "paid": estimate.paid_confidence(x.caption)} for x in newest]}


def saved_profile(c: Creator) -> PublicProfile:
    """The public page we stored at the last refresh, for work that needs their words but not new numbers."""
    posts = [Post(at=datetime.fromisoformat(x["at"]), is_video=x["views"] is not None, url=x["url"], caption=x["text"], kind=x["kind"]) for x in c.page["posts"]]
    return PublicProfile(external_id=c.external_id, handle=c.handle, name=c.name, bio=c.page["bio"], url=c.profile_url or "", followers=c.followers, post_count=c.posts, posts=posts)


def rate_creator(db: Session, c: Creator, posts: list[Post], m: dict, cfg: dict, is_ad, now: datetime) -> None:
    """The score, audience check, growth and report, saved with the metrics."""
    history = [(d, n) for d, n in db.execute(select(CreatorSnapshot.day, CreatorSnapshot.followers).where(CreatorSnapshot.creator_id == c.id, CreatorSnapshot.day > now.date() - timedelta(days=365)).order_by(CreatorSnapshot.day))]
    scored = c.platform != "youtube" or cfg["youtubeEngagement"]  # YouTube bans custom scores until it approves them.
    got = score.build(posts, c.followers, platform=c.platform, scored=scored, is_ad=is_ad, now=now, follows=m["facts"]["follows"], history=history, posts_per_week=m["postsPerWeek"])
    c.quality_score = got.pop("score")
    c.follower_growth_30d = score.growth(history, history[-1][0]) if scored and history else None
    c.is_rising = (c.follower_growth_30d or 0) >= score.RISING_PCT
    bench = benchmarks_for(db, c)
    found = signs.unusual_reach(posts) + signs.follower_jump(history, posts) + signs.against_peers(
        c.engagement_rate, (got.get("report") or {}).get("commentsPer100Likes"), bench) if scored else []
    trial = signs.new_score(c.engagement_rate, got.get("audience"), m.get("viewRange"), bench, found) if scored else None
    c.metrics = {**m, **got, "signs": found, "newScore": trial}


def benchmarks_for(db: Session, c: Creator) -> dict[str, dict]:
    """The benchmarks for this creator's platform, size and category, or across categories where theirs has too few creators."""
    band = metrics.size(c.followers)
    rows = db.scalars(select(Benchmark).where(Benchmark.platform == c.platform, Benchmark.size == band,
                                              Benchmark.category.in_((canonical_category(c.category), "All")))).all() if band else []
    out: dict[str, dict] = {}
    for r in sorted(rows, key=lambda r: r.category == "All"):  # Their own category first.
        out.setdefault(r.metric, {k: getattr(r, k) for k in ("category", "size", "p5", "p10", "p25", "p50", "p75", "p95", "sample_size")})
    return out


def recalculate(db: Session, c: Creator, cfg: dict) -> None:
    """Works views and engagement out again from the newest snapshot, for when a formula changes."""
    snap = db.scalar(select(CreatorSnapshot).where(CreatorSnapshot.creator_id == c.id).order_by(CreatorSnapshot.day.desc()).limit(1))
    if not snap or snap.posts is None or not c.metrics or not c.stats_at:
        return
    posts = [Post(at=datetime.fromisoformat(x["at"]), is_video=x.get("video", True), views=x["views"], likes=x["likes"], comments=x["comments"], url=x["url"], kind=x.get("kind", "")) for x in snap.posts]
    ads = {x["url"] for x in snap.posts if x.get("ad")}  # Snapshots have no captions, so the rule they were saved under stays.
    m = metrics.compute(posts, snap.followers, complete=True, now=c.stats_at)
    m["basis"]["source"] = f"{c.platform} API"
    if c.platform == "youtube" and not cfg["youtubeEngagement"]:
        m["engagementRate"] = None
    kept = ("lastPostedAt", "postsPerWeek", "adViews", "normalViews")  # These need photos or captions, which snapshots don't have.
    hashtags = c.metrics.get("report", {}).get("hashtags", [])  # From captions too.
    m = {**m, **{k: c.metrics.get(k) for k in kept}, "facts": c.metrics.get("facts") or {"follows": None}}
    rate_creator(db, c, posts, m, cfg, lambda x: x.url in ads, c.stats_at)
    c.metrics = {**c.metrics, "report": {**c.metrics["report"], "hashtags": hashtags}}
    c.avg_reel_views, c.engagement_rate = m["averageViews"], m["engagementRate"]


def apply_ai(c: Creator, a: classify.Classification) -> None:
    edited = c.ai and c.summary != c.ai.get("summary")  # Someone rewrote it, so keep theirs.
    c.ai = {"summary": a.summary, "category": a.category, "confidence": round(a.confidence, 2), "isBrand": a.is_brand_account, "bestFor": a.best_for[:5], "audience": a.audience, "cautions": a.cautions[:5], "insights": a.insights.model_dump(), "model": a.model, "at": datetime.now(timezone.utc).isoformat()}
    c.summary = c.summary if edited else a.summary
    c.sub_niche, c.secondary_category = c.sub_niche or a.sub_category, a.secondary_category


def fill(c: Creator, p: PublicProfile, a: classify.Classification) -> None:
    """Puts the AI's answers into the fields that are still empty, and marks the ones that aren't in the creator's own words."""
    said = f"{p.bio} {' '.join(x.caption for x in p.posts)}".lower()
    found = {"city": a.city, "state": a.state, "gender": a.gender, "collabs": estimate.brand_deals(p, a.past_brands)}
    for key, value in found.items():
        if value and not getattr(c, key):
            setattr(c, key, value)
            if key not in ("city", "state") or value.lower() not in said:
                c.estimated = [*c.estimated, key]
    c.languages = c.languages or a.languages
    c.niches = c.niches or [x for x in (a.category, a.secondary_category) if x]


@dataclass
class Outcome:
    result: str  # See Submission.result.
    message: str
    handle: str
    creator_id: str | None = None


DUPLICATE = "Already in database — skip."
CLAIMED = "Another analyst is working on this creator — skip."
SAVED = "Saved ✓ — add the next creator"
SAVED_REVIEW = "Saved ✓ — an admin will check the category. Add the next creator"


def known(db: Session, platform: str, handle: str, external_id: str | None = None) -> bool:
    """Rejected creators count too, so nobody adds a refused account again."""
    same = [func.lower(Creator.handle) == handle.lower(), Creator.external_id == handle]
    if external_id:
        same.append(Creator.external_id == external_id)
    return db.scalar(select(Creator.id).where(Creator.platform == platform, or_(*same)).limit(1)) is not None


def claimed_by_other(db: Session, uid: str, handle: str) -> bool:
    """Leads lock an Instagram handle to one analyst for a few days."""
    live = (Lead.instagram_handle == handle, Lead.analyst_id != uid, Lead.claimed_until > datetime.now(timezone.utc), Lead.stage != "submitted")
    return db.scalar(select(Lead.id).where(*live).limit(1)) is not None


def refusal(p: PublicProfile, cfg: dict, platform: str) -> Outcome | None:
    """Why this profile can't be listed: too small, or not posting. The same for analysts and for creators who sign up. A rule set to 0 is off."""
    minimum = cfg["minFollowers"][platform]
    word = "subscribers" if platform == "youtube" else "followers"
    if minimum and p.followers is None:
        return Outcome("below_minimum", f"This creator hides their {word}, so we can't check the minimum.", p.handle)
    if minimum and p.followers < minimum:
        return Outcome("below_minimum", f"Below the minimum of {minimum:,} {word}.", p.handle)
    idle = timedelta(days=cfg["maxIdleDays"])
    if idle and not any(datetime.now(timezone.utc) - x.at <= idle for x in p.posts):
        return Outcome("idle", f"No post in the last {cfg['maxIdleDays']} days.", p.handle)
    return None


def add(db: Session, me: Profile, platform: str, handle: str) -> Outcome:
    cfg = config(db)
    with elevated(db):
        if known(db, platform, handle):
            return Outcome("duplicate", DUPLICATE, handle)
        if platform == "instagram" and claimed_by_other(db, me.uid, handle):
            return Outcome("claimed", CLAIMED, handle)
    try:
        p = fetch(db, platform, handle)
    except Unavailable as e:
        return Outcome("not_found" if e.kind == "not_found" else "error", e.message, handle)
    with elevated(db):  # The same account under a new handle.
        if known(db, platform, p.handle, p.external_id):
            return Outcome("duplicate", DUPLICATE, p.handle)
    return refusal(p, cfg, platform) or save(db, me, platform, p, cfg)


def save(db: Session, me: Profile, platform: str, p: PublicProfile, cfg: dict, *, themselves: bool = False) -> Outcome:
    """themselves: a creator signing up. They start as a draft they publish, and pick their own category, so no quota stops them."""
    answer, problem = sort_into_category(db, cfg, p)
    found, other = public_contacts.find(p, platform, lambda where, h: fetch(db, where, h, bio_only=where == "instagram"))
    flags = [f"{problem}: pick a category"] if problem else []
    if answer and answer.is_brand_account:
        flags.append("May be a brand account")
    if answer and (not answer.category or answer.confidence < classify.MIN_CONFIDENCE):
        flags.append(f"Category unclear ({answer.confidence:.0%} sure)")
    with elevated(db):  # Counting a quota needs every analyst's creators.
        # A creator waiting for an admin has no category yet, so it takes no place in a quota until it is approved.
        if not flags and not themselves and (full := quota_full(db, cfg, platform, answer.category)):
            db.rollback()
            return Outcome("quota_full", full, p.handle)
        now = datetime.now(timezone.utc)
        c = Creator(
            id=f"cr_{uuid.uuid4().hex[:12]}", platform=platform, external_id=p.external_id, handle=p.handle, name=p.name[:200],
            verified_by="the creator" if themselves else me.name or "Analyst", created_by=me.uid, flags=flags,
            status="draft" if themselves else "pending" if flags else "live",
            # A creator who joined themselves checks it before publishing, so the AI's pick is filled in even when flagged.
            category=answer.category if answer and (themselves or not flags) else "", approved_at=None if flags or themselves else now,
        )
        c.content_types = [k for k in ("reels", "static", "carousels") if any(x.kind == k for x in p.posts)]
        c.payment_types = estimate.payment_types(p)
        c.estimated = ["paymentTypes", *(f"rate.{k}" for k in estimate.KEYS[platform])]
        if platform == "youtube":
            c.youtube_url = p.url
        else:
            c.instagram_url = p.url
        if other and platform == "youtube":
            c.instagram_url = other.url
        elif other:
            c.youtube_url = other.url
        c.website = p.website[:300] if p.website.startswith(("http://", "https://")) else ""
        if answer:
            fill(c, p, answer)
            apply_ai(c, answer)
        db.add(c)
        try:
            db.flush()  # The rows below need the creator to exist.
            apply_stats(db, c, p, cfg)
            for kind, value in found.items():
                if not vault.valid(kind, value):
                    vault.put(db, c.id, kind, value, "bio", me.uid)
            if platform == "instagram":
                db.execute(update(Lead).where(Lead.analyst_id == me.uid, Lead.instagram_handle == p.handle).values(stage="submitted"))
            db.add(EntryHistory(creator_id=c.id, from_status=None, to_status=c.status, actor_id=me.uid, comment="Signed up themselves" if themselves else "Added from a link"))
            db.commit()
        except IntegrityError:  # Someone added the same creator a moment ago.
            db.rollback()
            return Outcome("duplicate", DUPLICATE, p.handle)
    return Outcome("review", SAVED_REVIEW, p.handle, c.id) if flags else Outcome("saved", SAVED, p.handle, c.id)


def keep_until() -> date:
    """YouTube statistics from before this day must be gone (30-day rule, less a day for safety)."""
    return datetime.now(IST).date() - timedelta(days=29)
