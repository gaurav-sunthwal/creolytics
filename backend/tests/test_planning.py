"""Campaign plan, brand fit, fair price, roll-ups, credit limits, creator notes, scout and trends."""

import uuid
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace as NS

from sqlalchemy import delete

from app import planning
from app.db import SessionLocal
from app.models import Creator, CreatorNote, Member
from tests.test_creator_portal import call, campaign
from tests.test_portal import as_, entry, http, people  # noqa: F401

NOW = datetime(2026, 12, 22, tzinfo=timezone.utc)


def post(days_ago: int, text: str, url: str = "", paid: float = 0.8) -> dict:
    return {"at": (NOW - timedelta(days=days_ago)).isoformat(), "text": text, "url": url or f"https://x.example/{uuid.uuid4().hex[:6]}", "paid": paid}


def camp(**kw):
    return NS(**{"cities": [], "languages": [], "categories": [], "budget_max": None, "competitors": [], **kw})


def person(**kw):
    return NS(**{"city": "Pune", "state": "Maharashtra", "languages": ["Hindi"], "category": "Food & cooking", "secondary_category": "", "niches": [], "quality_score": 80, **kw})


def test_forecast_sums_typical_ranges_and_counts_gaps():
    a = planning.forecast({"medianViews": 10_000, "viewRange": [6_000, 15_000]}, 2)
    assert a == {"low": 12_000, "mid": 20_000, "high": 30_000}
    assert planning.forecast({"medianViews": None}, 2) is None and planning.forecast({"medianViews": 5, "viewRange": [1, 9]}, 0) is None
    assert planning.add_forecasts([a, None, a]) == {"range": {"low": 24_000, "mid": 40_000, "high": 60_000}, "missing": 1}


def test_brand_fit_parts_reasons_and_clash():
    c = camp(cities=["Pune"], languages=["Hindi"], categories=["food"], budget_max=20_000)
    fit = planning.brand_fit(c, person(), 18_000, [])
    assert fit["score"] == 97 and fit["parts"] == {"audience": 30, "category": 25, "budget": 15, "results": 12.0, "conflicts": 15}
    assert "Food & cooking matches your category" in fit["reasons"]
    over = planning.brand_fit(c, person(city="Delhi", state="Delhi"), 40_000, [])
    assert over["parts"]["budget"] == 0 and over["parts"]["audience"] == 15
    # No score: that part is left out and the rest scaled back to 100.
    assert planning.brand_fit(camp(), person(quality_score=None), None, [])["score"] == 100
    assert planning.brand_fit(c, person(), 18_000, [{"kind": "competitor post", "brand": "@rival"}])["score"] == 0


def test_clashes_from_posts_and_media_kit():
    c = camp(competitors=["rivalfoods"], categories=["Fitness"])
    posts = [post(10, "Loving @rivalfoods. #ad", "https://x.example/1"), post(200, "Old @rivalfoods post")]
    kit = {"booking": {"conflicts": "rivalfoods until March", "exclude": "Fitness, Betting"}}
    found = planning.clashes(c, None, posts, kit, NOW.date())
    kinds = [x["kind"] for x in found]
    assert kinds == ["competitor post", "creator's own note", "declined category"]
    assert found[0]["posts"] == ["https://x.example/1"] and found[0]["until"] == (NOW.date() - timedelta(days=10) + timedelta(days=90)).isoformat()


def test_fair_price_needs_ten_deals():
    assert planning.fair_price([(10_000, 20_000)] * 9) is None
    band = planning.fair_price([(i * 1_000, 10_000) for i in range(1, 11)])
    assert band == {"low": 325, "high": 775, "deals": 10}
    assert planning.price_check(5_000, 10_000, band) == "within the usual range"
    assert planning.price_check(20_000, 10_000, band) == "above the usual range"


def test_outreach_rollup_regional_and_repeat():
    deals = [{"startedBy": "brand", "status": "offered", "seen": True, "replied": False}, {"startedBy": "brand", "status": "agreed", "seen": True, "replied": True},
             {"startedBy": "brand", "status": "declined", "seen": True, "replied": True}, {"startedBy": "creator", "status": "agreed", "seen": True, "replied": True}]
    assert planning.outreach(deals) == {"sent": 3, "seen": 3, "replied": 2, "accepted": 1, "declined": 1}
    rows = [{"campaign": "A", "month": "2026-11", "creatorId": "x", "category": "Food", "followers": 50_000, "fee": 10_000, "views": 20_000, "clicks": 5, "orders": 2},
            {"campaign": "B", "month": "2026-12", "creatorId": "x", "category": "Food", "followers": 50_000, "fee": 5_000, "views": 0, "clicks": 1, "orders": 0}]
    food = planning.rollup(rows, "category")[0]
    assert (food["creators"], food["campaigns"], food["spend"], food["costPer1000Views"], food["costPerOrder"]) == (1, 2, 15_000, 750.0, 7_500.0)
    assert [g["key"] for g in planning.rollup(rows, "month")] == ["2026-11", "2026-12"]
    reg = planning.regional([{"languages": ["Hindi", "Marathi"], "tier": "Tier 2", "fee": 1_000, "forecast": None}, {"languages": ["Hindi"], "tier": "Tier 2", "fee": None, "forecast": None}])
    assert reg[0] == {"language": "Hindi", "tier": "Tier 2", "creators": 2, "fee": 1_000, "forecast": {"range": None, "missing": 2}}
    done = [{"status": "done", "doneAt": date(2026, 12, 1), "due": date(2026, 12, 2), "client": "a"}, {"status": "done", "doneAt": date(2026, 12, 9), "due": date(2026, 12, 2), "client": "a"},
            {"status": "agreed", "doneAt": None, "due": None, "client": "b"}]
    assert planning.repeat_signal(done) == {"finished": 2, "onTime": 50, "returningBrands": 1}
    assert planning.repeat_signal(done[2:]) is None


def test_ideas_need_five_creators_in_45_days_and_competitors_share():
    near = {f"c{i}": [post(i, "Diwali glow with @brandx #glowup")] for i in range(5)}
    assert planning.ideas(near)[0] | {"examples": []} == {"brand": "@brandx", "hashtag": "#glowup", "creators": 5, "posts": 5, "from": (NOW - timedelta(days=4)).date().isoformat(),
                                                           "to": (NOW - timedelta(days=0)).date().isoformat(), "examples": []}
    spread = {f"c{i}": [post(i * 30, "@brandx #glowup")] for i in range(5)}
    assert planning.ideas(spread) == []
    share = planning.competitors(["@brandx", "brandy"], {"a": [post(1, "@brandx"), post(2, "@brandy")], "b": [post(3, "@brandx", paid=0.2)]}, NOW - timedelta(days=30))
    assert share["brands"][0] == {"brand": "@brandx", "creators": 2, "posts": 2, "paidPosts": 1, "share": 66.7} and share["sharedCreators"] == 1


def _creator(**kw) -> str:
    cid = f"p_{uuid.uuid4().hex[:8]}"
    with SessionLocal() as db:
        db.add(Creator(id=cid, handle=cid, name="Ananya", category="Food & cooking", city="Pune", tier="Tier 2", languages=["Hindi"], verified_by="Asha", status="live",
                       followers=80_000, quality_score=70, rate_per_reel=15_000, metrics={"medianViews": 10_000, "viewRange": [6_000, 14_000]},
                       page={"bio": "", "posts": [post(5, "Dinner with @rivalfoods #ad")]}, **kw))
        db.commit()
    return cid


def test_campaign_plan_with_lists_fit_and_clash():
    c = campaign(status="private", categories=["Food & cooking"], cities=["Pune"])["id"]
    clean, clash = _creator(), _creator()
    with SessionLocal() as db:
        db.get(Creator, clean).page = {"bio": "", "posts": []}
        db.commit()
    assert http.post("/lists", headers=as_("cl"), json={"name": "Pune food", "creatorIds": [clean, clash]}).status_code == 204
    lst = next(x for x in call("GET", "/lists", "cl") if x["name"] == "Pune food" and clean in x["creatorIds"])
    assert http.put(f"/lists/{lst['id']}/campaign", headers=as_("cl"), json={"campaignId": c}).status_code == 204
    assert http.put(f"/campaigns/{c}/competitors", headers=as_("cl"), json={"competitors": ["@RivalFoods"]}).status_code == 204
    p = call("GET", f"/campaigns/{c}/plan", "cl")
    rows = {r["creator"]["id"]: r for r in p["lists"][0]["creators"]}
    assert rows[clean]["fit"]["score"] > 80 and rows[clean]["forecast"] == {"low": 6_000, "mid": 10_000, "high": 14_000}
    assert rows[clash]["fit"]["score"] == 0 and rows[clash]["clashes"][0]["posts"] == []  # Post links stay hidden until unlocked.
    assert p["lists"][0]["totals"]["clashes"] == 1 and p["lists"][0]["totals"]["forecast"]["range"]["mid"] == 20_000
    assert p["outreach"]["sent"] == 0 and p["regional"][0]["creators"] == 2
    assert http.get(f"/campaigns/{c}/plan", headers=as_("an1")).status_code in (401, 403, 404)
    assert "groups" in call("GET", "/reports/combined?by=category", "cl")


def test_member_monthly_limit_stops_unlocks():
    cid, *_ = entry()
    assert http.post(f"/admin/entries/{cid}/review", json={"decision": "approve"}, headers=as_("adm")).status_code == 204
    with SessionLocal() as db:
        db.add(Member(id="mb_limit", client_id="CL-T", name="Brand", email="cl@t.example", role="Owner", status="active", monthly_credits=0))
        db.commit()
    try:
        r = http.post(f"/creators/{cid}/unlock", headers=as_("cl"))
        assert r.status_code == 403 and "credits for this month" in r.json()["detail"]
        assert http.put("/account/members/mb_limit/limit", headers=as_("cl"), json={"monthlyCredits": None}).status_code == 204
        assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200
        me = next(p for p in call("GET", "/credits/usage", "cl")["people"] if p["email"] == "cl@t.example")
        assert me["thisMonth"] >= 1 and me["spent"] >= 1
    finally:
        with SessionLocal() as db:
            db.execute(delete(Member).where(Member.id == "mb_limit"))
            db.commit()
    assert http.put("/account/members/mb_limit/limit", headers=as_("cl"), json={"monthlyCredits": 5}).status_code == 403  # No longer the owner.


def test_notes_and_csv_import_report_bad_lines():
    cid = _creator()
    saved = call("PUT", f"/creators/{cid}/notes", "cl", tags=["diwali", "diwali"], rating=4, note="Fast replies", fields={"agency": "None"})
    assert saved["tags"] == ["diwali"] and saved["rating"] == 4
    assert call("GET", f"/creators/{cid}/notes", "cl")["note"] == "Fast replies"
    assert any(n["creator"]["id"] == cid for n in call("GET", "/notes?tag=diwali", "cl"))
    out = call("POST", "/notes/import", "cl", csv=f"handle,tags,rating,note,agency\n@{cid},a;b,5,Good,XYZ\nnobody_here,,3,,\n{cid},,9,,\n,,,,\n")
    assert out["saved"] == 1 and [e["line"] for e in out["errors"]] == [3, 4, 5]
    with SessionLocal() as db:
        n = db.get(CreatorNote, ("CL-T", cid))
        assert n.tags == ["a", "b"] and n.fields == {"agency": "XYZ"}
    assert http.post("/notes/import", headers=as_("cl"), json={"csv": "name\nx"}).status_code == 422


def test_scout_without_ai_keeps_score_order_and_trends_wait_for_coverage(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    _creator()
    r = call("POST", "/scout", "cl", brief="Hindi food creators in Pune for a snack launch", filters={"city": "Pune"})
    assert r["rankedBy"] == "score" and all(x["reason"] is None for x in r["items"])
    scores = [x["creator"]["qualityScore"] or 0 for x in r["items"]]
    assert scores == sorted(scores, reverse=True)
    cov = call("GET", "/trends/coverage", "cl")
    assert cov["minimum"] == 50 and any(x["category"] == "Food & cooking" for x in cov["categories"])
    assert http.get("/trends/ideas?category=Food%20%26%20cooking", headers=as_("cl")).status_code == 409
    assert call("GET", "/trends/competitors?brands=@rivalfoods", "cl")["brands"][0]["creators"] >= 1



def test_reading_keeps_only_claims_backed_by_their_posts(monkeypatch):
    import json

    import httpx

    cid = _creator()
    with SessionLocal() as db:
        db.get(Creator, cid).page = {"bio": "", "posts": [post(1, "Paneer tikka at home", "https://x.example/a"), post(2, "Quick dal", "https://x.example/b")]}
        db.commit()
    assert http.post(f"/creators/{cid}/reading", headers=as_("cl")).status_code == 402  # Locked.
    from app.models import Unlock
    with SessionLocal() as db:
        db.add(Unlock(client_id="CL-T", creator_id=cid))
        db.commit()
    answer = {"summary": [{"text": "Home cooking", "posts": ["https://x.example/a", "https://evil.example/z"]}, {"text": "Made up", "posts": ["https://evil.example/z"]}], "style": [], "fit": []}
    monkeypatch.setenv("GEMINI_API_KEY", "test")
    calls = []
    monkeypatch.setattr(httpx, "post", lambda url, **k: calls.append(url) or httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(answer)}]}}]}))
    got = call("POST", f"/creators/{cid}/reading", "cl")
    assert got["summary"] == [{"text": "Home cooking", "posts": ["https://x.example/a"]}]
    assert call("POST", f"/creators/{cid}/reading", "cl")["at"] == got["at"] and len(calls) == 1  # Kept for 30 days.
