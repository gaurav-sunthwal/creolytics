"""The link-only portal's "Must be true" list (details/analyst-portal-prompt-v2.md), through the API with the outside services faked."""

import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

from app import auth, classify, contacts as vault, estimate, intake, jobs, metrics, public_contacts
from app.db import SessionLocal
from app.models import ApiUsage, AuditEvent, Client, Creator, CreatorAccount, CreatorSnapshot, Profile, Settings, Submission, Unlock
from app.platforms import ADAPTERS, Post, PublicProfile, Unavailable, instagram, youtube
from tests.test_portal import as_, http, people  # noqa: F401  people is the fixture that creates the accounts.

NOW = datetime.now(timezone.utc)


def post(days_ago, views=1000, likes=50, comments=5, video=True, caption="Saree haul"):
    return Post(at=NOW - timedelta(days=days_ago), is_video=video, views=views, likes=likes, comments=comments, caption=caption, url=f"https://x/{days_ago}")


def profile(handle, **kw):
    base = dict(external_id=f"id-{handle}", handle=handle, name="Riddhi", bio="Sarees in Pune", url=f"https://x/{handle}", followers=20_000, post_count=90, posts=[post(d) for d in range(1, 9)], posts_complete=True)
    return PublicProfile(**{**base, **kw})


def answer(category="Fashion", confidence=0.9, **kw):
    return classify.Answer(classify.Classification(category=category, confidence=confidence, languages=["Hindi"], city="Pune", state="Maharashtra", summary="Posts sarees.", **kw), 1000, 200)


@pytest.fixture(autouse=True)
def outside(monkeypatch):
    """Fakes the platforms and the LLM. Tests change .profiles and .answer, and read .llm_calls."""
    class World:
        profiles: dict = {}
        answer = staticmethod(lambda p: answer())
        llm_calls: list = []
    w = World()
    w.profiles, w.llm_calls = {}, []

    def fetch(handle):
        got = w.profiles.get(handle) or profile(handle)
        if isinstance(got, Exception):
            raise got
        return got

    def ask(p, categories):
        w.llm_calls.append(p)
        return w.answer(p)
    for a in ADAPTERS.values():
        monkeypatch.setattr(a, "fetch", fetch)
        monkeypatch.setattr(a, "fetch_newest", fetch)
    monkeypatch.setattr(instagram, "fetch_bio", fetch)
    monkeypatch.setattr(classify, "classify", ask)
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    settings(quotas={}, minFollowers={}, defaultQuota=1000, llm={"monthlyCapInr": 1000}, linksPerDay=10_000)
    return w


def settings(**kw):
    with SessionLocal() as db:
        row = db.get(Settings, 1)
        row.data = {**row.data, **kw}
        db.commit()


def new() -> str:
    return f"c_{uuid.uuid4().hex[:8]}"


def submit(handle, uid="an1", platform="instagram"):
    url = f"https://www.instagram.com/{handle}/" if platform == "instagram" else f"https://www.youtube.com/@{handle}"
    r = http.post("/analyst/links", json={"platform": platform, "url": url}, headers=as_(uid))
    assert r.status_code == 200, r.text
    return r.json()


def row(handle, platform="instagram") -> Creator:
    with SessionLocal() as db:
        return db.scalar(select(Creator).where(Creator.handle == handle, Creator.platform == platform))


# 1. The same creator cannot be saved twice on the same platform.
def test_no_duplicates(outside):
    h = new()
    assert submit(h)["result"] == "saved"
    assert submit(h.upper(), "an2") == {"result": "duplicate", "message": "Already in database — skip.", "today": http.get("/analyst/board?platform=instagram", headers=as_("an2")).json()["today"], "creatorId": None}
    renamed = new()
    outside.profiles[renamed] = profile(renamed, external_id=f"id-{h}")
    assert submit(renamed)["result"] == "duplicate"
    assert submit(h, platform="youtube")["result"] == "saved"  # Another platform is another record.


def test_simultaneous_duplicates_save_once():
    h = new()
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda i: submit(h, "an1" if i % 2 else "an2")["result"], range(4)))
    assert sorted(results) == ["duplicate"] * 3 + ["saved"]


# 2. A full quota blocks saving, even when two people submit at once.
def test_full_quota_blocks(outside):
    outside.answer = lambda p: answer("Pets")
    settings(quotas={"instagram": {"Pets": 2}})
    with ThreadPoolExecutor(5) as pool:
        results = [r["result"] for r in pool.map(lambda _: submit(new()), range(5))]
    assert sorted(results) == ["quota_full"] * 3 + ["saved"] * 2
    h = new()
    assert submit(h)["message"] == "Pets is full (2/2) for Instagram — add a different category."
    assert row(h) is None
    assert submit(new(), platform="youtube")["result"] == "saved"  # Quotas are per platform.
    board = http.get("/analyst/board?platform=instagram", headers=as_("an2")).json()["categories"]
    assert next(c for c in board if c["name"] == "Pets") == {"name": "Pets", "added": 2, "limit": 2}


# 3. Pinned or old posts never enter the window, which goes by publish date.
def test_window_ignores_pinned_and_old_posts():
    pinned = post(400, views=9_000_000)
    old = post(91, views=5_000_000)
    recent = [post(d, views=1000 + d) for d in (30, 9, 10, 14, 50, 16, 70, 8, 80, 85)]
    m = metrics.compute([pinned, old, post(1, views=None, video=False), *recent], 10_000, complete=True, now=NOW)
    assert m["postsUsed"] == 10 and m["medianViews"] < 1100 and m["averageViews"] < 1100 and not m["outliers"]
    assert [p.at for p in metrics.window([pinned, old, *recent], NOW)] == sorted((p.at for p in recent), reverse=True)[:12]


def test_reels_under_a_week_old_wait():
    still_growing = [post(d, views=10) for d in (1, 2, 3)]
    older = [post(d, views=1000) for d in (8, 12, 20, 30)]
    assert metrics.compute(still_growing + older, 10_000, complete=True, now=NOW)["medianViews"] == 1000
    assert metrics.compute(still_growing + older[:2], 10_000, complete=True, now=NOW)["postsUsed"] == 5  # Too few others: all count.


def test_metrics_formulas():
    posts = [post(i, views=v, likes=90, comments=10) for i, v in enumerate([100, 200, 300, 400, 1000], 1)]
    m = metrics.compute(posts, 10_000, complete=True, now=NOW)
    assert (m["medianViews"], m["averageViews"], m["engagementRate"]) == (300, 400, 1.0)
    assert m["viewRange"] == [200, 400] and m["engagementByViews"] == 33.33  # (90 + 10) / 300 views, the middle post.
    assert m["basis"]["sampleSize"] == 5 and m["basis"]["type"] == "measured"
    assert [o["views"] for o in m["outliers"]] == [1000]
    few = metrics.compute(posts[:4], 10_000, complete=True, now=NOW)
    assert few["enough"] is False and few["medianViews"] is few["averageViews"] is few["engagementRate"] is None
    unknown = metrics.compute([post(i, views=None, likes=None) for i in range(1, 6)], 10_000, complete=True, now=NOW)
    assert unknown["medianViews"] is None and unknown["engagementRate"] is None  # Missing is never zero.
    assert metrics.compute([], 0, complete=True, now=NOW)["lastPostedAt"] is None
    daily = metrics.compute([post(i) for i in range(1, 51)], 10_000, complete=False, now=NOW)
    assert daily["postsPerWeek"] == 7.0  # 50 posts in 50 days, though only one page was read.


# 4. The daily refresh makes zero LLM calls.
def test_refresh_never_calls_llm(outside):
    h = new()
    submit(h)
    with SessionLocal() as db:
        db.execute(text("update creators set stats_at = now() - interval '15 days' where external_id is not null"))
        db.commit()
    outside.llm_calls.clear()
    outside.profiles[h] = profile(h, followers=33_000)
    assert jobs.run_job("refresh").done >= 1
    assert outside.llm_calls == [] and row(h).followers == 33_000


# 5. LLM calls stop when the monthly cap is reached, and the admin is told at 80% and 100%.
def test_llm_stops_at_cap(outside):
    with SessionLocal() as db:
        spent = intake.llm_spent(db)
    cost = (1000 * 30 + 200 * 150) / 1_000_000
    settings(llm={"monthlyCapInr": spent + cost * 1.5})  # Between two calls, so float rounding can't decide the result.
    outside.llm_calls.clear()
    handles = [new() for _ in range(4)]
    assert [submit(h)["result"] for h in handles] == ["saved", "saved", "review", "review"]
    assert len(outside.llm_calls) == 2
    assert row(handles[3]).status == "pending" and "budget" in row(handles[3]).flags[0]
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Alert: AI budget 100% used")) >= 1
    assert jobs.run_job("classify").done == 0 and len(outside.llm_calls) == 2


# 6. Changed by the owner on 15 Dec: analysts see and edit the creators they added. Contacts stay masked, and others' creators stay hidden.
def test_analyst_sees_own_details_but_no_contacts(outside):
    h = new()
    outside.profiles[h] = profile(h, bio="DM or riddhi@mail.example / +91 98765 43210", followers=77_123, posts=[Post(at=NOW - timedelta(days=d), is_video=True, views=1000, likes=5, comments=1, kind="reels") for d in range(1, 9)])
    cid = submit(h)["creatorId"]
    e = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()
    assert (e["followers"], e["category"], e["city"], e["contentTypes"], e["metrics"]["medianViews"]) == (77_123, "Fashion", "Pune", ["reels"], 1000)
    assert e["contacts"]["email"] == "r••••@mail.example" and e["contactSources"] == {"email": "bio", "phone": "bio"}
    paths = [f"/analyst/entries/{cid}", "/analyst/entries", "/analyst/dashboard", "/analyst/board?platform=instagram", "/analyst/leads", "/analyst/guide", "/notifications"]
    for path in paths:
        raw = http.get(path, headers=as_("an1")).text
        assert "riddhi@mail" not in raw and "98765" not in raw, path
    assert http.get(f"/analyst/entries/{cid}", headers=as_("an2")).status_code == 404
    assert http.put(f"/analyst/entries/{cid}", json={"city": "X"}, headers=as_("an2")).status_code == 404
    assert h not in http.get("/analyst/entries", headers=as_("an2")).text
    # Admins reveal, and it is marked as coming from the bio.
    assert http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json() == {"contacts": {"email": "riddhi@mail.example", "phone": "9876543210"}, "sources": {"email": "bio", "phone": "bio"}}


def test_analyst_edits_own_creator(outside):
    h = new()
    cid = submit(h)["creatorId"]
    put = lambda uid="an1", **body: http.put(f"/analyst/entries/{cid}", json=body, headers=as_(uid))  # noqa: E731
    r = put(name="Riddhi M", city="Nagpur", category="Travel", niches=["Travel", "Fashion"], summary="My words.", rateCard={"reel": {"min": 5000}}, contacts={"email": {"value": "new@mail.example", "source": "creator"}, "phone": {"value": ""}}, notes="Call after 6",
            followers=9, engagementRate=99, status="rejected", qualityScore=100, ratePerStory=1)  # The last line must be ignored.
    assert r.status_code == 204, r.text
    c = row(h)
    assert (c.name, c.city, c.category, c.niches, c.rate_per_reel, c.summary) == ("Riddhi M", "Nagpur", "Travel", ["Travel", "Fashion"], 5000, "My words.")
    assert (c.followers, c.status, c.quality_score, c.rate_per_story) == (20_000, "live", 18, 0)  # 12-video window since Phase 1.
    assert put(contacts={"email": {"value": "r••••@mail.example"}}).status_code == 422
    assert put(instagramUrl="https://instagram.com/other").status_code == 422
    assert put(category="Nonsense").status_code == 422
    settings(quotas={"instagram": {"Pets": 0}})
    assert put(category="Pets").status_code == 409
    # The daily and monthly jobs keep what a person typed.
    with SessionLocal() as db:
        c = db.get(Creator, cid)
        c.ai = {**c.ai, "at": (NOW - timedelta(days=40)).isoformat()}
        db.execute(text("update creators set stats_at = now() - interval '2 days' where id = :i"), {"i": cid})
        db.commit()
    jobs.run_job("refresh")
    jobs.run_job("classify")
    assert (row(h).name, row(h).summary, row(h).city) == ("Riddhi M", "My words.", "Nagpur")


def test_send_back_and_fix(outside):
    outside.answer = lambda p: answer("Sports", 0.4)
    h = new()
    cid = submit(h)["creatorId"]
    review = lambda **kw: http.post(f"/admin/entries/{cid}/review", json=kw, headers=as_("adm")).status_code  # noqa: E731
    assert review(decision="changes") == 422  # Must say what to fix.
    assert review(decision="changes", fieldComments={"city": "Which city?"}) == 204
    e = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()
    assert e["status"] == "changes" and e["fieldComments"] == {"city": "Which city?"}
    assert http.get("/analyst/dashboard", headers=as_("an1")).json()["needsChanges"] >= 1
    assert http.put(f"/analyst/entries/{cid}", json={"city": "Goa", "category": "Sports"}, headers=as_("an1")).status_code == 204
    assert http.post(f"/analyst/entries/{cid}/submit", headers=as_("an2")).status_code == 404
    assert http.post(f"/analyst/entries/{cid}/submit", headers=as_("an1")).status_code == 204
    settings(quotas={"instagram": {"Sports": len([1 for c in http.get("/admin/creators", headers=as_("adm")).json() if c["externalId"] and c["platform"] == "instagram" and c["category"] == "Sports" and c["status"] not in ("rejected", "inactive")])}})
    assert review(decision="approve", category="Sports") == 204  # It already holds its own place.
    assert row(h).status == "live"


def test_leads_lock_a_handle():
    h = new()
    assert http.post("/analyst/leads", json={"handle": h}, headers=as_("an1")).status_code == 200
    assert http.post("/analyst/leads", json={"handle": h}, headers=as_("an2")).status_code == 409
    assert submit(h, "an2")["result"] == "claimed"
    assert submit(h, "an1")["result"] == "saved"
    assert next(x for x in http.get("/analyst/leads", headers=as_("an1")).json() if x["handle"] == h)["stage"] == "submitted"


def test_analyst_sees_only_own_submissions():
    h = new()
    submit(h, "an2")
    assert h not in http.get("/analyst/board?platform=instagram", headers=as_("an1")).text
    assert h in http.get("/analyst/board?platform=instagram", headers=as_("an2")).text


# 8. No contact detail is ever sent to the LLM.
@pytest.mark.parametrize("contact", [
    "riddhi.work@gmail.com", "riddhi [at] gmail [dot] com", "+91 98765 43210", "98765-43210", "09876543210", "(+91) 98765 43210", "wa.me/919876543210", "https://linktr.ee/riddhi",
])
def test_no_contact_reaches_the_llm(contact):
    p = profile("x", name=f"Riddhi {contact}", bio=f"Sarees. Collab: {contact} thanks", posts=[post(1, caption=f"Book on {contact} #saree")])
    sent = classify.build_prompt(p, ["Fashion"])
    assert contact not in sent and "98765" not in sent and "gmail" not in sent and "linktr" not in sent
    assert "Sarees. Collab:" in sent and "#saree" in sent


# The rest of the flow ------------------------------------------------------------------------------------------------


def test_any_follower_count_is_accepted_by_default(outside):
    for n in (0, 1, 999, None):
        h = new()
        outside.profiles[h] = profile(h, followers=n)
        assert submit(h)["result"] == "saved"
        assert row(h).followers == (n or 0)


def test_refusals_save_nothing(outside):
    settings(minFollowers={"instagram": 10_000})  # Off unless an admin sets one.
    cases = {
        "below_minimum": profile("a", followers=9_999), "idle": profile("b", posts=[post(31)]),
        "not_found": Unavailable("not_found", "No such account."), "error": Unavailable("error", "Down."),
    }
    for result, p in cases.items():
        h = new()
        outside.profiles[h] = p
        assert submit(h)["result"] == result
        assert row(h) is None
    outside.profiles[h] = profile(h, followers=None)
    assert submit(h)["result"] == "below_minimum"
    assert outside.llm_calls == []  # Refused before any money is spent.
    r = http.post("/analyst/links", json={"platform": "youtube", "url": "https://instagram.com/x"}, headers=as_("an1")).json()
    assert r["result"] == "invalid"


def test_unclear_creators_wait_for_an_admin(outside):
    outside.answer = lambda p: answer("Sports", 0.4)
    h = new()
    assert submit(h)["message"].startswith("Saved ✓")
    c = row(h)
    assert c.status == "pending" and c.category == "" and c.ai["category"] == "Sports"
    assert http.get(f"/creators/{c.id}", headers=as_("cl")).status_code == 404
    review = lambda **kw: http.post(f"/admin/entries/{c.id}/review", json={"decision": "approve", **kw}, headers=as_("adm"))  # noqa: E731
    assert review().status_code == 422  # A category is needed.
    settings(quotas={"instagram": {"Sports": 0}})
    assert review(category="Sports").status_code == 409  # Full for admins too.
    settings(quotas={})
    assert review(category="Sports").status_code == 204
    assert row(h).status == "live" and row(h).category == "Sports"
    assert http.get(f"/creators/{c.id}", headers=as_("cl")).status_code == 200
    outside.answer = lambda p: answer(is_brand_account=True)
    h = new()
    submit(h)
    assert row(h).flags == ["May be a brand account"]
    outside.answer = lambda p: classify.Answer(None)
    h = new()
    submit(h)
    assert row(h).status == "pending"


def test_rejected_creator_cannot_be_added_again(outside):
    outside.answer = lambda p: answer(is_brand_account=True)
    h = new()
    submit(h)
    assert http.post(f"/admin/entries/{row(h).id}/review", json={"decision": "reject", "reason": "Brand or company account"}, headers=as_("adm")).status_code == 204
    assert submit(h, "an2")["result"] == "duplicate"


def test_unlock_charges_only_when_there_is_a_contact(outside):
    def credits():
        with SessionLocal() as db:
            return db.get(Client, "CL-T").credits

    def unlock(bio):
        h = new()
        outside.profiles[h] = profile(h, bio=bio)
        cid = submit(h)["creatorId"]
        return cid, http.post(f"/creators/{cid}/unlock", headers=as_("cl"))

    boss, silent = new(), new()
    outside.profiles[boss] = profile(boss, name="Pixel Talent", bio="hello@pixel.example")
    outside.profiles[silent] = Unavailable("not_found", "No")
    before = credits()
    for bio in ("Sarees", f"Managed by @{silent}"):  # Nothing, or only a manager's name.
        cid, r = unlock(bio)
        assert r.status_code == 409 and "nothing to unlock" in r.text
        with SessionLocal() as db:
            assert not db.scalar(select(func.count()).select_from(Unlock).where(Unlock.creator_id == cid))
    assert credits() == before

    cid, r = unlock("mail me: bio@mail.example")
    assert r.status_code == 200, r.text
    c = http.get(f"/creators/{cid}", headers=as_("cl")).json()["creator"]
    assert (c["contacts"], c["manager"]) == (["email"], False)
    show = lambda: http.post(f"/creators/{cid}/contact", json={"field": "email"}, headers=as_("cl")).json()  # noqa: E731
    assert show() == {"value": "bio@mail.example", "manager": None}
    cid, r = unlock(f"Managed by @{boss}")
    c = http.get(f"/creators/{cid}", headers=as_("cl")).json()["creator"]
    assert (c["contacts"], c["manager"]) == (["email"], True)
    assert show() == {"value": "hello@pixel.example", "manager": f"Pixel Talent (@{boss})"}
    assert credits() == before - 2


def test_youtube_rules(outside):
    h = new()
    submit(h, platform="youtube")
    c = row(h, "youtube")
    assert c.engagement_rate is None and c.metrics["engagementRate"] is None and c.metrics["medianViews"] == 1000
    with SessionLocal() as db:
        db.add(CreatorSnapshot(creator_id=c.id, day=intake.keep_until() - timedelta(days=1), followers=5))
        db.execute(text("update creators set stats_at = now() - interval '40 days' where id = :i"), {"i": c.id})
        db.commit()
    outside.profiles[f"id-{h}"] = Unavailable("not_found", "Gone.")
    jobs.run_job("refresh")
    c = row(h, "youtube")
    assert (c.status, c.followers, c.metrics, c.stats_at) == ("inactive", 0, None, None)
    with SessionLocal() as db:
        assert db.scalar(select(func.min(CreatorSnapshot.day)).where(CreatorSnapshot.creator_id == c.id)) >= intake.keep_until()


def test_monthly_classify_flags_but_never_moves(outside):
    h = new()
    submit(h)
    with SessionLocal() as db:
        c = db.get(Creator, row(h).id)
        c.ai = {**c.ai, "at": (NOW - timedelta(days=40)).isoformat()}
        db.commit()
    outside.answer = lambda p: answer("Travel")
    jobs.run_job("classify")
    assert row(h).category == "Fashion" and row(h).flags == ["AI now suggests Travel"]
    assert http.patch(f"/admin/creators/{row(h).id}", json={"category": "Travel"}, headers=as_("adm")).status_code == 204
    assert row(h).category == "Travel" and row(h).flags == []
    # A blank category is filled only for a creator who runs their record from the portal.
    def blank_and_run():
        with SessionLocal() as db:
            c = db.get(Creator, row(h).id)
            c.category, c.ai = "", {**c.ai, "at": (NOW - timedelta(days=40)).isoformat()}
            db.commit()
        jobs.run_job("classify")
    blank_and_run()
    assert row(h).category == ""
    with SessionLocal() as db:
        db.add(Profile(uid=f"u_{h}", email=f"{h}@t.example", name=h, role="creator"))
        db.flush()
        db.add(CreatorAccount(uid=f"u_{h}", platform=row(h).platform, handle=h, creator_id=row(h).id))
        db.commit()
    blank_and_run()
    assert row(h).category == "Travel"


def test_recalculate_keeps_the_numbers():
    h = new()
    submit(h)
    before = row(h).metrics
    jobs.run_job("recalculate")
    assert row(h).metrics == before


def test_admin_collection_and_spot_check():
    h = new()
    submit(h)
    d = http.get("/admin/collection", headers=as_("adm")).json()
    asha = next(a for a in d["analysts"] if a["name"] == "Asha")
    assert asha["results"]["saved"] >= 1 and len(asha["perDay"]) == 7 and asha["perDay"][-1]["count"] == asha["addedToday"]
    assert d["llm"]["spentInr"] >= 0 and {u["service"] for u in d["usage"]} == {"instagram", "youtube", "llm"}
    sample = http.get("/admin/spot-check", headers=as_("adm")).json()
    assert 1 <= len([c for c in sample if c["verifiedBy"] == "Asha"]) <= 5
    s = http.get("/admin/settings", headers=as_("adm")).json()
    assert "Fashion" in s["categories"] and s["minFollowers"]["youtube"] == 0
    assert http.put("/admin/settings", json={**s, "defaultQuota": 120}, headers=as_("adm")).status_code == 204
    assert http.get("/admin/settings", headers=as_("adm")).json()["defaultQuota"] == 120


def test_daily_link_limit():
    with SessionLocal() as db:
        used = db.scalar(select(func.count()).select_from(Submission).where(Submission.analyst_id == "an2"))
    settings(linksPerDay=used + 1)
    submit(new(), "an2")
    for _ in range(2):
        assert http.post("/analyst/links", json={"platform": "instagram", "url": new()}, headers=as_("an2")).status_code == 429


def test_submissions_cannot_be_deleted():
    submit(new())
    with SessionLocal() as db, pytest.raises(DBAPIError, match="not allowed"):
        db.execute(text("delete from submissions"))


# Adapters -------------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("link,want", [
    ("https://www.instagram.com/Some.One/?hl=en", "some.one"), ("@some_one", "some_one"), ("instagram.com/p/abc", None), ("https://youtube.com/@x", None),
    ("https://www.instagram.com/shruutiii.____", "shruutiii.____"), ("https://www.instagram.com/some.one/reels/", "some.one"), ("instagram.com/some.one/tagged?hl=en", "some.one"),
    ("https://www.instagram.com/some.one/reel/DAbc_1/?igsh=x", "some.one"), ("https://www.instagram.com/stories/some.one/123/", "some.one"),
    ("https://www.instagram.com/reel/DAbc_1/", None), ("https://www.instagram.com/stories/highlights/123/", None), ("instagram.com/share/reel/abc", None), ("instagram.com/explore/tags/food/", None),
])
def test_instagram_links(link, want):
    assert instagram.parse(link) == want


@pytest.mark.parametrize("link,want", [
    ("https://www.youtube.com/@SomeOne/videos", "someone"), ("youtube.com/channel/UCabcdefghijklmnopqrstuv", "UCabcdefghijklmnopqrstuv"),
    ("https://youtube.com/@some?si=xyz", "some"), ("https://youtu.be/abc", None), ("https://www.youtube.com/watch?v=abc", None), ("youtube.com/c/Old", None),
])
def test_youtube_links(link, want):
    assert youtube.parse(link) == want


def test_adapters_read_api_answers():
    p = instagram.to_profile({"id": "17", "username": "Riddhi", "followers_count": 12000, "media_count": 3, "media": {"data": [
        {"timestamp": "2026-12-01T10:00:00+0000", "media_type": "VIDEO", "media_product_type": "REELS", "view_count": 900, "comments_count": 4},
        {"timestamp": "2026-12-02T10:00:00+0000", "media_type": "IMAGE", "like_count": 10, "comments_count": 1}]}})
    assert (p.handle, p.posts[0].is_video, p.posts[0].views, p.posts[0].likes, p.posts[1].is_video) == ("riddhi", True, 900, None, False)
    y = youtube.to_profile(
        {"id": "UC1", "snippet": {"title": "T", "customUrl": "@Tee"}, "statistics": {"subscriberCount": "50", "hiddenSubscriberCount": True, "videoCount": "2"}},
        [{"id": "v", "snippet": {"publishedAt": "2026-12-01T10:00:00Z", "title": "Vlog"}, "statistics": {"viewCount": "7"}},
         {"id": "w", "snippet": {"publishedAt": "2026-12-01T10:00:00Z", "title": "Soon", "liveBroadcastContent": "upcoming"}}], True)
    assert (y.handle, y.followers, len(y.posts), y.posts[0].views, y.posts[0].likes) == ("tee", None, 1, 7, None)


def test_usage_is_counted():
    with SessionLocal() as db:
        u = db.get(ApiUsage, (datetime.now(intake.IST).date(), "llm"))
        assert u and u.calls > 0 and u.cost_inr > 0


# Gaps are filled with estimates, marked as such, and a person's answer always wins.
def test_typical_rates_grow_with_followers():
    rates = [estimate.typical_rates("instagram", n)["reel"] for n in (10_000, 50_000, 100_000, 1_000_000, 10_000_000, 90_000_000)]
    assert rates[0] == {"min": 6000, "max": 15000} and rates[2] == {"min": 35000, "max": 80000} and rates[-1] == rates[-2]
    assert [r["min"] for r in rates] == sorted(r["min"] for r in rates)
    assert list(estimate.typical_rates("youtube", 50_000)) == ["youtube"]


def test_estimates_fill_the_form_until_edited(outside):
    h = new()
    ad = post(1, caption="Loving this serum #ad @glow_labs. Use my code RIDDHI10")
    outside.profiles[h] = profile(h, posts=[ad, *(post(d, caption="Dinner with Zomato") for d in range(2, 9))])
    outside.answer = lambda p: answer(gender="Female", past_brands=["Glow Labs", "Zomato", "Made Up"])
    cid = submit(h)["creatorId"]
    url, me = f"/analyst/entries/{cid}", as_("an1")
    e = http.get(url, headers=me).json()
    assert e["rateCard"]["reel"] == estimate.typical_rates("instagram", 20_000)["reel"]
    assert e["collabs"] == [{"brand": "Glow Labs", "link": ad.url}]  # Zomato wasn't a sponsored post; Made Up isn't there at all.
    assert e["paymentTypes"] == ["performance", "paid"] and e["consent"] is None
    assert set(e["estimated"]) == {"paymentTypes", "rate.reel", "rate.story", "rate.post", "state", "gender", "collabs"}  # Pune is in the bio.
    assert len(outside.llm_calls) == 1

    card = {**e["rateCard"], "reel": {"min": 9000, "max": None}}
    assert http.put(url, json={"rateCard": card, "gender": "Female", "state": "Goa"}, headers=me).status_code < 300
    e = http.get(url, headers=me).json()
    assert e["ratePerReel"] == 9000 and "rate.reel" not in e["estimated"] and "state" not in e["estimated"] and {"rate.story", "gender"} <= set(e["estimated"])

    with SessionLocal() as db:  # They grow: the estimate follows, the typed rate stays.
        c = db.get(Creator, cid)
        intake.apply_stats(db, c, profile(h, followers=900_000), intake.config(db))
        assert c.rate_card["reel"]["min"] == 9000 and c.rate_card["story"]["min"] > card["story"]["min"]
        db.rollback()


def test_rates_need_no_ai(outside, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY")
    h = new()
    assert submit(h)["result"] == "review"
    assert row(h).rate_per_reel and not outside.llm_calls


def test_busy_llm_falls_back_to_second_model(monkeypatch):
    import httpx
    monkeypatch.undo()  # The real classify, not the fake one.
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    body = {"candidates": [{"content": {"parts": [{"text": '{"category": "Fashion", "confidence": 0.9}'}]}}]}
    urls = []
    monkeypatch.setattr(httpx, "post", lambda url, **k: urls.append(url) or httpx.Response(200 if classify.FALLBACK_MODEL in url else 503, json=body))
    a = classify.classify(profile("busy"), ["Fashion"])
    assert len(urls) == 2 and (a.result.category, a.result.model) == ("Fashion", classify.FALLBACK_MODEL)


def test_job_fills_creators_the_llm_missed(outside):
    outside.answer = lambda p: classify.Answer(None)
    h = new()
    cid = submit(h)["creatorId"]
    assert http.put(f"/analyst/entries/{cid}", json={"city": "Nashik"}, headers=as_("an1")).status_code < 300
    outside.answer = lambda p: answer(gender="Female")
    jobs.run_job("classify")
    c = row(h)
    assert (c.city, c.state, c.gender, c.languages, c.summary) == ("Nashik", "Maharashtra", "Female", ["Hindi"], "Posts sarees.")
    assert "gender" in c.estimated and c.status == "pending"  # An admin still picks the category.


# Public contacts: only what the creator, or the manager they name, has published.
def test_contacts_read_from_text():
    assert public_contacts.read("Collabs: 𝗿𝗶𝗱𝗱𝗵𝗶@mail.example wa.me/919876543210") == {"whatsapp": "9876543210", "email": "riddhi@mail.example"}
    assert public_contacts.read("riddhi (at) mail (dot) example") == {"email": "riddhi@mail.example"}
    assert public_contacts.read("Co-founder: @brand.co, 1234567890 orders, Face of @glow") == {}


def test_manager_and_linked_profile_fill_contacts(outside):
    h, boss, channel = new(), new(), "tube" + new()
    outside.profiles[h] = profile(h, bio=f"Managed by @{boss}\nhttps://www.youtube.com/@{channel}", website="https://linktr.ee/x")
    outside.profiles[boss] = profile(boss, name="Pixel Talent", bio="Talent agency. hello@pixel.example +91 98765 43211")
    videos = [post(d) for d in range(1, 5)]
    for v in videos:
        v.description = "Get 10% off, write to care@shop.example" if v is videos[0] else "For business enquiries: riddhi.work@mail.example"
    outside.profiles[channel] = profile(channel, bio="Vlogs", posts=videos, url="https://www.youtube.com/channel/UCx")
    cid = submit(h)["creatorId"]
    e = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()
    assert e["website"] == "https://linktr.ee/x" and e["youtubeUrl"] == "https://www.youtube.com/channel/UCx"
    assert set(e["contactSources"].values()) == {"bio"}
    full = http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json()["contacts"]
    assert full == {"email": "riddhi.work@mail.example", "manager_name": f"Pixel Talent (@{boss})", "manager_email": "hello@pixel.example", "manager_phone": "9876543211"}


def test_missing_manager_profile_keeps_the_handle(outside):
    h, boss = new(), new()
    outside.profiles[h] = profile(h, bio=f"repped by @{boss}")
    outside.profiles[boss] = Unavailable("not_found", "No")
    cid = submit(h)["creatorId"]
    assert http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json()["contacts"] == {"manager_name": f"@{boss}"}


def test_instagram_linked_under_videos_must_match_the_channel():
    videos = [post(d) for d in range(1, 5)]
    for v in videos:
        v.description = "Me: https://www.instagram.com/riddhi.drapes Guest: https://www.instagram.com/some.guest"
    assert public_contacts.linked_profile(profile("riddhidrapes", bio="", posts=videos), "youtube") == ("instagram", "riddhi.drapes")
    assert public_contacts.linked_profile(profile("anothername", bio="", posts=videos), "youtube") is None


def test_ads_are_compared_with_other_videos():
    posts = [post(1, views=500, caption="Love it #ad @brand"), post(2, views=700, caption="#ad again @brand"), post(3, views=600, caption="#sponsored by @brand"), *(post(d, views=1000) for d in range(4, 8))]
    assert metrics.ads_against_rest(posts, estimate.is_ad, NOW) == {"adViews": 600, "normalViews": 1000}
    assert metrics.ads_against_rest(posts[1:], estimate.is_ad, NOW) == {"adViews": None, "normalViews": None}  # Two paid videos are too few.


def test_paid_needs_a_paid_word_and_a_brand_tag():
    assert estimate.paid_confidence("New drop #ad @brand") == 0.8 and estimate.is_ad("New drop #ad @brand")
    assert estimate.paid_confidence("In partnership with @brand") == 0.8
    assert estimate.paid_confidence("New drop #ad") == 0.5 and not estimate.is_ad("New drop #ad")
    assert estimate.paid_confidence("Use code RIDDHI10 at @brand") == 0.5
    assert estimate.paid_confidence("Shot at @cafe, link in bio") == 0.5
    assert estimate.paid_confidence("With @friend") == 0.2
    assert estimate.paid_confidence("Sunday sourdough") == 0.0


def test_youtube_price_is_for_a_video(outside):
    h = new()
    submit(h, platform="youtube")
    c = row(h, "youtube")
    assert c.rate_per_reel and c.rate_per_story == 0 and "rate.youtube" in c.estimated
    assert http.patch(f"/admin/creators/{c.id}", json={"ratePerReel": 42_000}, headers=as_("adm")).status_code < 300
    c = row(h, "youtube")
    assert c.rate_card["youtube"] == {"min": 42_000, "max": 42_000} and "rate.youtube" not in c.estimated


def test_report_is_sold_with_the_unlock(outside):
    h = new()
    outside.profiles[h] = profile(h, bio="mail me: bio@mail.example", follows=200, posts=[post(d, views=9000 + 100 * (d % 5), likes=500 + 120 * (d % 5), comments=12) for d in range(8, 40, 2)])
    outside.answer = lambda p: answer(best_for=["handmade sarees"], audience="women who like sarees", cautions=[])
    cid = submit(h)["creatorId"]
    see = lambda: http.get(f"/creators/{cid}", headers=as_("cl")).json()["creator"]  # noqa: E731
    c = see()
    assert c["qualityScore"] > 60 and c["audience"] == "clear" and c["scoreParts"] == [] and c["bestFor"] == []
    assert c["analysis"] is None
    assert cid in [x["id"] for x in http.get("/creators?clear=true&pageSize=100", headers=as_("cl")).json()["items"]]
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200
    assert len(see()["scoreParts"]) == 5 and see()["bestFor"] == ["handmade sarees"]
    a = see()["analysis"]
    assert a["expected"]["low"] and a["fairPrice"]["max"] and a["watchers"] == "women who like sarees" and a["facts"]["follows"] == 200
    with SessionLocal() as db:  # A changed formula can be applied without asking the platform again.
        c = db.get(Creator, cid)
        before, c.quality_score = c.quality_score, 1
        intake.recalculate(db, c, intake.config(db))
        assert c.quality_score == before and c.metrics["report"]["expected"] == a["expected"]
        db.rollback()


def test_youtube_is_not_scored_until_approved(outside):
    h = new()
    submit(h, platform="youtube")
    c = row(h, "youtube")
    assert c.quality_score is None and c.follower_growth_30d is None and "checks" not in c.metrics["report"]


def test_unlock_needs_no_phone_number_for_now(outside, monkeypatch):
    h = new()
    outside.profiles[h] = profile(h, bio="mail me: bio@mail.example")
    cid = submit(h)["creatorId"]
    with SessionLocal() as db:
        db.get(Profile, "cl").phone = None
        db.commit()
    monkeypatch.setattr(auth, "_verify", lambda token: {"uid": token[4:], "dev": True})  # A normal sign-in carries no number.
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200


def test_public_page_is_for_unlocked_clients_only(outside):
    h = new()
    p = profile(h, avatar="https://cdn.example/me.jpg", bio="Sarees in Pune", posts=[replace(post(d), caption="With @brandx #saree", thumb="javascript:x" if d == 1 else "https://cdn.example/p.jpg") for d in range(1, 9)])
    p.website = "https://me.example"
    outside.profiles[h] = p
    cid = submit(h)["creatorId"]
    with SessionLocal() as db:
        vault.put(db, cid, "email", f"{h}@mail.example", "creator", "adm")
        db.commit()
    get = lambda: http.get(f"/creators/{cid}", headers=as_("cl"))  # noqa: E731
    before = get()
    assert before.json()["page"] is None and before.json()["creator"]["avatar"] == "https://cdn.example/me.jpg"
    assert before.json()["creator"]["bio"] == "Sarees in Pune" and "cdn.example/p.jpg" not in before.text and "brandx" not in before.text
    assert before.json()["creator"]["usual"] is None
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200
    after = get().json()
    assert after["creator"]["usual"]["views"] > 0
    assert after["creator"]["avatar"] == "https://cdn.example/me.jpg" and after["page"]["bio"] == "Sarees in Pune"
    assert [x["thumb"] for x in after["page"]["posts"]][:2] == [None, "https://cdn.example/p.jpg"]  # Newest first, web links only.


# Instagram pages, refusals and insights ------------------------------------------------------------------------------


def graph(monkeypatch, *answers):
    """The real Instagram adapter, with these answers from Meta in order."""
    import httpx
    monkeypatch.undo()
    monkeypatch.setenv("META_IG_USER_ID", "1")
    monkeypatch.setenv("META_ACCESS_TOKEN", "t")
    asked, left = [], list(answers)

    def get(url, params, timeout):
        asked.append(params["fields"])
        status, body = left.pop(0)
        return httpx.Response(status, json=body, request=httpx.Request("GET", url))
    monkeypatch.setattr(httpx, "get", get)
    return asked


def media(first_day, every, n=25, after="NEXT"):
    data = [{"timestamp": f"{NOW - timedelta(days=first_day + i * every):%Y-%m-%dT%H:%M:%S}+0000", "media_type": "IMAGE", "like_count": 1, "comments_count": 1, "permalink": f"p{first_day + i * every}"} for i in range(n)]
    return {"data": data, "paging": {"cursors": {"after": after}}}


def test_instagram_reads_a_second_page_only_for_busy_accounts(monkeypatch):
    who = {"id": "7", "username": "busy", "followers_count": 50_000}
    asked = graph(monkeypatch, (200, {"business_discovery": {**who, "media": media(0, 1)}}), (200, {"business_discovery": {"id": "7", "media": media(25, 1, n=10)}}))
    p = instagram.fetch("busy")
    assert (len(p.posts), p.posts_complete, p.units, p.followers) == (35, True, 2, 50_000) and "after(NEXT)" in asked[1]
    asked = graph(monkeypatch, (200, {"business_discovery": {**who, "media": media(0, 5)}}))
    assert len(instagram.fetch("slow").posts) == 25 and len(asked) == 1
    graph(monkeypatch, (200, {"business_discovery": {**who, "media": media(0, 1)}}), (400, {"error": {"code": 4}}))
    p = instagram.fetch("limited")  # The limit came between the pages.
    assert len(p.posts) == 25 and not p.posts_complete


def test_meta_refusing_us_stops_the_run_and_tells_the_admin(outside, monkeypatch):
    a, b = new(), new()
    submit(a), submit(b)
    with SessionLocal() as db:
        db.execute(text("update creators set stats_at = now() - interval '15 days' where handle in (:a, :b)"), {"a": a, "b": b})
        db.commit()
    tried = []
    monkeypatch.setattr(instagram, "fetch", lambda h: tried.append(h) or (_ for _ in ()).throw(Unavailable("blocked", "Refused.")))
    jobs.run_job("refresh")
    assert len(tried) == 1 and row(a).stats_unavailable is None and row(a).followers == 20_000  # Old numbers stay.
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Alert: Instagram is refusing our connection")) >= 1
    graph(monkeypatch, (400, {"error": {"code": 200, "message": "API access blocked."}}))
    with pytest.raises(Unavailable) as e:
        instagram.fetch("x")
    assert e.value.kind == "blocked"


def test_insights_are_sold_with_the_unlock_and_filled_without_platform_calls(outside, monkeypatch):
    h = new()
    outside.profiles[h] = profile(h, bio="mail me: bio@mail.example", posts=[post(d, caption="Love it #ad @brand" if d == 9 else "Saree") for d in range(8, 20)])
    cid = submit(h)["creatorId"]
    with SessionLocal() as db:  # Added before we asked for insights.
        c = db.get(Creator, cid)
        c.ai = {k: v for k, v in c.ai.items() if k != "insights"}
        db.commit()
    outside.answer = lambda p: answer(insights={"archetype": "Saree storyteller", "ages": ["25-34"]})
    monkeypatch.setattr(instagram, "fetch", lambda h: pytest.fail("The classify job must not ask the platform"))
    jobs.run_job("classify")
    see = lambda: http.get(f"/creators/{cid}", headers=as_("cl"))  # noqa: E731
    assert "Saree storyteller" not in see().text
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200
    got = see().json()
    assert got["creator"]["analysis"]["insights"]["archetype"] == "Saree storyteller"
    assert [x["ad"] for x in got["page"]["posts"]].count(True) == 1


def test_bad_insights_do_not_lose_the_category(monkeypatch):
    import httpx
    monkeypatch.undo()
    monkeypatch.setenv("GEMINI_API_KEY", "test")

    def reply(insights):
        out = {"category": "Fashion", "confidence": 0.9, "insights": insights}
        body = {"candidates": [{"content": {"parts": [{"text": json.dumps(out)}]}}]}
        monkeypatch.setattr(httpx, "post", lambda url, **k: httpx.Response(200, json=body))
        return classify.classify(profile("x"), ["Fashion"]).result
    assert reply({"why": "x" * 900}).category == "Fashion"
    i = reply({"ages": ["25-34", "Gen Z"], "goals": ["Sales", "World peace"], "gender": "Women 80%"}).insights
    assert (i.ages, i.goals, i.gender) == (["25-34"], ["Sales"], "")


def test_rules_set_to_zero_are_off():
    old = PublicProfile("1", "quiet", "Quiet", "", "", None, 1, [Post(NOW - timedelta(days=400), False)])
    cfg = {**intake.DEFAULTS, "minFollowers": {"instagram": 0}, "maxIdleDays": 0}
    assert intake.refusal(old, cfg, "instagram") is None
    assert intake.refusal(old, {**cfg, "maxIdleDays": 30}, "instagram").result == "idle"
    assert intake.refusal(old, {**cfg, "minFollowers": {"instagram": 10}}, "instagram").result == "below_minimum"


def test_refresh_is_due_by_how_much_a_creator_is_used(outside):
    plain, watched = new(), new()
    submit(plain), submit(watched)
    with SessionLocal() as db:
        db.merge(Unlock(client_id="CL-T", creator_id=row(watched).id))
        db.execute(text("update creators set stats_at = now() - interval '4 days' where handle in (:a, :b)"), {"a": plain, "b": watched})
        db.commit()
    outside.profiles[plain], outside.profiles[watched] = profile(plain, followers=41_000), profile(watched, followers=42_000)
    jobs.run_job("refresh")
    assert row(watched).followers == 42_000 and row(plain).followers != 41_000  # Unlocked: every 3 days. Others: every 14.
    with SessionLocal() as db:
        db.execute(text("update creators set stats_at = now() - interval '15 days' where handle = :a"), {"a": plain})
        db.commit()
    jobs.run_job("refresh")
    assert row(plain).followers == 41_000


def test_a_failed_refresh_waits_longer_each_time(outside):
    h = new()
    submit(h)
    with SessionLocal() as db:
        db.execute(text("update creators set stats_at = now() - interval '15 days' where handle = :h"), {"h": h})
        db.commit()
    outside.profiles[h] = Unavailable("not_found", "Gone for now.")
    jobs.run_job("refresh")
    assert row(h).refresh_failures == 1
    outside.profiles[h] = profile(h, followers=43_000)
    jobs.run_job("refresh")  # Tried minutes ago, so it waits a day.
    assert row(h).refresh_failures == 1 and row(h).followers != 43_000
    with SessionLocal() as db:
        db.execute(text("update creators set refresh_tried_at = now() - interval '25 hours' where handle = :h"), {"h": h})
        db.commit()
    jobs.run_job("refresh")
    assert row(h).refresh_failures == 0 and row(h).followers == 43_000


def test_size_bands_include_their_lower_limit():
    assert [metrics.size(n) for n in (999, 1_000, 9_999, 10_000, 99_999, 100_000, 499_999, 500_000, 999_999, 1_000_000)] == [
        None, "nano", "nano", "micro", "micro", "macro", "macro", "mega", "mega", "celebrity"]


def test_benchmarks_need_30_creators():
    rows = [("instagram", "Food & cooking", 20_000, {"engagement": float(i), "median_views": None}) for i in range(1, 31)]
    out = metrics.benchmark_rows(rows)
    food = next(r for r in out if r["category"] == "Food & cooking")
    assert (food["size"], food["metric"], food["p50"], food["sample_size"]) == ("micro", "engagement", 15.5, 30)
    assert (food["p5"], food["p95"]) == (2.45, 28.55)
    assert {r["category"] for r in out} == {"Food & cooking", "All"} and all(r["metric"] == "engagement" for r in out)
    assert metrics.benchmark_rows(rows[:29]) == []


def test_benchmark_job_runs_weekly():
    first = jobs.run_job("benchmarks")
    assert "creators" in first.note
    assert jobs.run_job("benchmarks").note == "Benchmarks are less than a week old."
