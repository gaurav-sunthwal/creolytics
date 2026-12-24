"""Creators signing themselves up, and working with brands (docs/creator-portal.md). The platforms and the AI are faked."""

import base64
import hashlib
import hmac
import json
from datetime import date, timedelta

import pytest
from sqlalchemy import func, select

from app.db import SessionLocal, set_rls
from app import intake, onboarding
from app.deals import rupees
from app.models import Campaign, Client, ContactItem, Creator, CreatorAccount, CreatorSnapshot, Deal, DealMessage, Profile, Unlock
from app.platforms import Unavailable, instagram_login, youtube_login
from tests.test_intake import answer, new, outside, profile, row, settings, submit  # noqa: F401
from tests.test_portal import all_routes, as_, http, people  # noqa: F401

SOON = (date.today() + timedelta(days=9)).isoformat()


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch, people):  # noqa: F811
    monkeypatch.setattr("app.routers.creator_portal.WAIT", timedelta(0))
    with SessionLocal() as db:
        db.merge(Client(id="CL-T", company="Brand", credits=50, status="active"))
        db.merge(Client(id="CL-9", company="Rival", credits=1, status="active"))
        db.flush()
        db.merge(Profile(uid="cl9", email="cl9@t.example", name="Rival", role="client", client_id="CL-9"))
        db.commit()


def call(method, path, uid, status_=200, **json_):
    r = http.request(method, path, headers=as_(uid), **({"json": json_} if json_ else {}))
    assert r.status_code == status_, (r.status_code, r.text)
    return r.json() if r.content else None


FORM = dict(name="Riddhi Shah", category="Fashion", city="Pune", rates={"reel": 20000}, email="riddhi@mail.example", agreed=True)


def prove(outside, h, uid, **kw):  # noqa: F811
    call("POST", "/creator/join", uid)
    code = call("POST", "/creator/bio-code", uid, handle=f"https://instagram.com/{h}")["code"]
    outside.profiles[h] = profile(h, bio=f"Sarees in Pune {code}", **kw)
    return http.post("/creator/bio-check", headers=as_(uid))


def joined(outside, **kw):  # noqa: F811
    """A creator who is live. Returns (uid, creator id, handle)."""
    h = new()
    uid = f"u_{h}"
    assert prove(outside, h, uid, **kw).status_code == 204
    call("PUT", "/creator/profile", uid, **{**FORM, "email": f"{h}@mail.example"})
    return uid, row(h).id, h


def campaign(uid="cl", code=200, **kw):
    return call("POST", "/campaigns", uid, code, **{**dict(title="Diwali sarees", brief="One reel showing our new silk sarees.", deliverables={"reel": 1}, pay="paid", budgetMax=30000, applyBy=SOON, status="open"), **kw})


def credits(cid="CL-T"):
    with SessionLocal() as db:
        return db.get(Client, cid).credits


# Joining ----------------------------------------------------------------------------------------------------------------


def test_from_sign_up_to_discover(outside):  # noqa: F811
    h = new()
    uid = f"u_{h}"
    call("POST", "/creator/join", uid)
    assert call("GET", "/me", uid)["role"] == "creator"
    assert call("GET", "/creator/home", uid)["state"] == "connect"
    call("POST", "/creator/bio-code", uid, handle=h)
    assert http.post("/creator/bio-check", headers=as_(uid)).status_code == 409  # The code isn't in the bio.
    assert row(h) is None
    assert prove(outside, h, uid).status_code == 204
    assert row(h).status == "draft" and call("GET", "/creator/home", uid)["state"] == "draft"
    call("PUT", "/creator/profile", uid, 422, **{**FORM, "agreed": False})
    call("PUT", "/creator/profile", uid, 422, **{**FORM, "email": ""})
    call("PUT", "/creator/profile", uid, 422, **{**FORM, "about": "Mail me at me@x.com"})
    assert call("PUT", "/creator/profile", uid, **{**FORM, "email": f"{h}@mail.example"}) == {"state": "live"}
    found = call("GET", f"/creators/{row(h).id}", "cl")["creator"]
    assert found["joined"] and not found["priceConfirmed"] and found["ratePerReel"] is None and found["contacts"] == [] and found["handle"] == f"@{h}"
    assert row(h).id in {c["id"] for c in call("GET", "/creators?joined=true&pageSize=100", "cl")["items"]}
    assert submit(h)["result"] == "duplicate"


def test_too_small_then_grown(outside):  # noqa: F811
    settings(minFollowers={"instagram": 10_000})
    h = new()
    assert prove(outside, h, "small", followers=9_999).status_code == 204
    home = call("GET", "/creator/home", "small")
    assert home["state"] == "unlisted" and "10,000" in home["problem"] and row(h) is None
    outside.profiles[h] = profile(h, followers=10_000)  # The proof is kept: the code needn't stay in the bio.
    call("POST", "/creator/recheck", "small", 204)
    assert call("GET", "/creator/home", "small")["state"] == "draft"


def test_full_category_stops_analysts_not_creators(outside):  # noqa: F811
    settings(defaultQuota=0)
    assert submit(new())["result"] == "quota_full"
    joined(outside)


def test_a_brand_account_waits_for_an_admin(outside):  # noqa: F811
    outside.answer = lambda p: answer(is_brand_account=True)
    uid, cid, h = joined(outside)
    assert call("GET", "/creator/home", uid)["state"] == "checking" and row(h).status == "pending"
    call("POST", f"/admin/entries/{cid}/review", "adm", 204, decision="changes", comment="Is this a shop?")
    assert call("GET", "/creator/home", uid) | {"state": "changes", "problem": "Is this a shop?"} == call("GET", "/creator/home", uid)
    call("PUT", "/creator/profile", uid, **{**FORM, "email": ""})
    assert row(h).status == "pending"


def test_claims_the_record_an_analyst_made(outside):  # noqa: F811
    h = new()
    cid = submit(h)["creatorId"]
    assert prove(outside, h, "claimer").status_code == 204
    home = call("GET", "/creator/home", "claimer")
    assert home["state"] == "live" and not home["agreed"] and row(h).id == cid
    call("PUT", f"/analyst/entries/{cid}", "an1", 409, city="Delhi")
    call("POST", f"/analyst/entries/{cid}/link", "an1", 409)
    assert "already connected" in prove(outside, h, "thief").json()["detail"]
    # An account we refused before can't come in this way.
    bad = new()
    bad_id = submit(bad)["creatorId"]
    with SessionLocal() as db:
        db.get(Creator, bad_id).status = "rejected"
        db.commit()
    prove(outside, bad, "refused")
    assert call("GET", "/creator/home", "refused")["state"] == "unlisted"


def test_roles_stay_apart(outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    call("POST", "/creator/join", "cl", 403)  # A brand's login can't become a creator.
    for method, path in all_routes():
        if path.startswith(("/admin", "/analyst")) or path in ("/creators", "/campaigns", "/billing", "/account", "/lists"):
            assert http.request(method, path.replace("{creator_id}", cid), headers=as_(uid)).status_code in (403, 405), path


def test_hide_and_show(outside):  # noqa: F811
    uid, cid, h = joined(outside)
    call("POST", "/creator/visibility", uid, 204, visible=False)
    call("GET", f"/creators/{cid}", "cl", 404)
    assert call("GET", "/creator/home", uid)["state"] == "hidden"
    call("POST", f"/admin/creators/{cid}/active", "adm", 409, active=True)
    call("POST", "/creator/visibility", uid, 204, visible=True)
    assert row(h).status == "live"


def test_leaving_deletes_what_they_gave_us(outside):  # noqa: F811
    uid, cid, h = joined(outside)
    deal = call("POST", f"/creator/campaigns/{campaign()['id']}/apply", uid, price=20000)["id"]
    call("PUT", "/creator/media-kit", uid, version=0, published=True, values={"intro": [{"pitch": "Weekend shoots"}]})
    call("DELETE", "/creator/account", uid, 204)
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(ContactItem).where(ContactItem.creator_id == cid)) == 0
        assert db.get(Creator, cid).media_kit is None
        assert db.get(Creator, cid).shared is None and db.get(Creator, cid).status == "inactive" and db.get(Deal, deal).status == "cancelled"
    prove(outside, h, uid)  # They may come back, and start again as a draft.
    assert call("GET", "/creator/home", uid)["state"] == "draft" and row(h).id == cid


# Instagram Login --------------------------------------------------------------------------------------------------------


class Reply:
    def __init__(self, body, status=200):
        self.body, self.status_code, self.is_success = body, status, status < 400

    def json(self):
        return self.body


@pytest.fixture
def meta(monkeypatch):
    """Meta's answers in the shapes its docs show."""
    for k, v in (("IG_APP_ID", "app"), ("IG_APP_SECRET", "secret"), ("IG_CONFIG_ID", "config")):
        monkeypatch.setenv(k, v)
    state = {"handle": "", "refuse": False, "page": True, "second": ""}

    def request(method, url, **kw):
        if state["refuse"]:
            return Reply({"error": {"code": 190, "message": "expired"}}, 400)
        if url.endswith("/oauth/access_token"):
            long = kw["params"].get("grant_type") == "fb_exchange_token"
            return Reply({"access_token": "long" if long else "short", "token_type": "bearer", "expires_in": 5183944 if long else 3600})
        if url.endswith("/me"):
            return Reply({"id": f"scoped-{state['handle']}"})
        if url.endswith("/me/permissions"):
            return Reply({"data": [{"permission": "instagram_basic", "status": "granted"}]})
        if url.endswith("/me/accounts"):
            page = {"id": "page", "instagram_business_account": {"id": f"id-{state['handle']}", "username": state["handle"], "name": "Riddhi"}}
            second = {"id": "page2", "instagram_business_account": {"id": f"id-{state['second']}", "username": state["second"], "name": "Other"}}
            return Reply({"data": [{"id": "other-page"}] + ([page] if state["page"] else []) + ([second] if state["second"] else [])})
        if "breakdown" not in kw["params"]:  # The 28-day overview.
            return Reply({"data": [{"name": "reach", "total_value": {"value": 2652}}, {"name": "views", "total_value": {"value": 3845}}, {"name": "made_up", "total_value": {"value": 1}}]})
        rows = {"gender": {"F": 60, "M": 30, "U": 10}, "age": {"18-24": 75, "25-34": 25}, "country": {"IN": 91, "GB": 9}, "city": {"Pune, Maharashtra": 20, "Mumbai, Maharashtra": 30}}[kw["params"]["breakdown"]]
        return Reply({"data": [{"name": "follower_demographics", "total_value": {"breakdowns": [{"results": [{"dimension_values": [k], "value": v} for k, v in rows.items()]}]}}]})
    monkeypatch.setattr(instagram_login.httpx, "request", request)
    monkeypatch.setattr("app.routers.creator_portal.sign_in_token", lambda uid: uid)
    return state


def accounts(status_=200):
    """Back from Facebook: the accounts it shared, and the ticket to pick one with."""
    r = http.post("/creator/instagram/accounts", json={"code": "abcde"})
    assert r.status_code == status_, r.text
    return r.json()


def sign_in_as(handle):
    got = accounts()
    return http.post("/creator/instagram/login", json={"ticket": got["ticket"], "id": f"id-{handle}"}).json()["token"]


def test_instagram_is_enough_to_sign_up(meta, outside):  # noqa: F811
    url = http.get("/creator/instagram/url").json()["url"]
    assert url.startswith("https://www.facebook.com/dialog/oauth?") and "config_id=config" in url
    h = meta["handle"] = new()
    meta["page"] = False  # No Instagram account on their Pages: we say how to link one.
    assert "link your account to a Facebook Page" in accounts(409)["detail"]
    meta["page"] = True
    meta["second"] = other = new()
    got = accounts()  # Nothing is connected until they pick one.
    assert [x["handle"] for x in got["accounts"]] == [h, other]
    assert row(h) is None
    r = http.post("/creator/instagram/login", json={"ticket": got["ticket"], "id": "id-someone-else"})
    assert r.status_code == 409  # Only accounts Facebook shared.
    r = http.post("/creator/instagram/login", json={"ticket": got["ticket"][:-6] + "AAAAAA", "id": f"id-{h}"})
    assert r.status_code == 409  # A changed ticket.
    uid = http.post("/creator/instagram/login", json={"ticket": got["ticket"], "id": f"id-{h}"}).json()["token"]
    assert call("GET", "/creator/home", uid)["connected"] and row(h).status == "draft" and row(other) is None
    assert sign_in_as(h) == uid  # The same login again.
    call("PUT", "/creator/profile", uid, **{**FORM, "email": f"{h}@mail.example", "audience": {"women": 1}})
    audience = call("GET", "/creator/report", uid)["shared"]
    assert audience["source"] == "instagram" and {k: v for k, v in row(h).shared["overview"].items() if k != "at"} == {"reach": 2652, "views": 3845, "days": 28}
    assert audience["audience"] == {"women": 60.0, "men": 30.0, "unspecified": 10.0, "countries": [{"code":"IN","pct":91.0},{"code":"GB","pct":9.0}], "ages": {"18-24": 75.0, "25-34": 25.0}, "cities": [{"name": "Mumbai", "pct": 30.0}, {"name": "Pune", "pct": 20.0}]}
    with SessionLocal() as db:
        assert "long" not in db.get(CreatorAccount, (uid, "instagram")).token


def test_instagram_refusing_or_switched_off(meta, monkeypatch, outside):  # noqa: F811
    call("POST", "/creator/join", "ig2")
    meta["refuse"] = True
    accounts(409)
    meta["refuse"], meta["handle"] = False, new()
    outside.profiles[meta["handle"]] = Unavailable("blocked", "Instagram is refusing our connection.")
    call("POST", "/creator/instagram/connect", "ig2", 204, ticket=accounts()["ticket"], id=f"id-{meta['handle']}")
    assert call("GET", "/creator/home", "ig2")["state"] == "unlisted"  # Proved, and "Check again" lists them later.
    monkeypatch.delenv("IG_APP_SECRET")
    assert http.get("/creator/instagram/url").json() == {"url": None}
    accounts(503)


def test_metas_callbacks(meta, outside):  # noqa: F811
    h = meta["handle"] = new()
    uid = sign_in_as(h)
    encode = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")  # noqa: E731
    payload = encode(json.dumps({"user_id": f"scoped-{h}"}).encode())
    good = f"{encode(hmac.new(b'secret', payload.encode(), hashlib.sha256).digest())}.{payload}"
    assert http.post("/creator/instagram/deauthorize", data={"signed_request": f"{encode(b'x' * 32)}.{payload}"}).status_code == 400
    assert http.post("/creator/instagram/deauthorize", data={"signed_request": good}).status_code == 200
    assert not call("GET", "/creator/home", uid)["connected"]
    assert http.post("/creator/instagram/delete", data={"signed_request": good}).json()["confirmation_code"]
    with SessionLocal() as db:
        assert db.get(CreatorAccount, (uid, "instagram")) is None and row(h).status == "inactive"


# Working together -------------------------------------------------------------------------------------------------------


def titles(uid):
    return [n["title"] for n in call("GET", "/notifications", uid)["items"]]


# YouTube ----------------------------------------------------------------------------------------------------------------

YT = "?platform=youtube"


def youtube_too(outside, uid, h):  # noqa: F811
    """Proves a channel with a code in its description, on a login that may already run Instagram."""
    code = call("POST", f"/creator/bio-code{YT}", uid, handle=f"https://www.youtube.com/@{h}")["code"]
    outside.profiles[h] = profile(h, external_id=f"UC-{h}", bio=f"Weekly vlogs. {code}", url=f"https://www.youtube.com/channel/UC-{h}")
    return http.post(f"/creator/bio-check{YT}", headers=as_(uid))


def test_one_login_runs_instagram_and_youtube(outside):  # noqa: F811
    uid, ig, h = joined(outside)
    assert call("GET", f"/creator/home{YT}", uid)["state"] == "connect"
    assert youtube_too(outside, uid, h).status_code == 204
    yt = row(h, "youtube")
    assert yt.status == "draft" and yt.city == "Pune" and yt.instagram_url and row(h).youtube_url == yt.profile_url
    home = call("GET", f"/creator/home{YT}", uid)
    assert home["platform"] == "youtube" and home["platforms"]["instagram"]["state"] == "live" and home["platforms"]["youtube"]["state"] == "draft"
    form = call("GET", f"/creator/profile{YT}", uid)
    assert form["platform"] == "youtube" and form["contacts"]["email"].endswith("@mail.example") and set(form["typicalRates"]) == {"youtube"}
    assert call("PUT", f"/creator/profile{YT}", uid, **{**FORM, "city": "Mumbai", "rates": {"youtube": 40000, "reel": 1}, "email": ""}) == {"state": "live"}
    assert row(h, "youtube").rate_card["youtube"] == {"min": 40000, "max": 40000} and "reel" not in row(h, "youtube").rate_card
    assert row(h).city == "Mumbai"  # Where they live is the same on both.
    # A brand sees both platforms on one page; the YouTube numbers open with either unlock, one unlock works for both.
    page = call("GET", f"/creators/{ig}", "cl")["creator"]
    assert [(x["platform"], x["handle"], x["unlocked"]) for x in page["also"]] == [("youtube", f"@{h}", False)]
    result = call("GET", f"/creators?q={h}&pageSize=1", "cl")
    assert result["total"] == 1 and result["items"][0]["id"] == ig
    assert not page["confirmedRates"] and page["also"][0]["ratePerReel"] is None
    before = credits()
    call("POST", f"/creators/{yt.id}/unlock", "cl")
    call("POST", f"/creators/{ig}/unlock", "cl", 409)
    assert credits() == before - 1
    assert call("POST", f"/creators/{ig}/contact", "cl", field="email")["value"] == f"{h}@mail.example"
    page = call("GET", f"/creators/{ig}", "cl")["creator"]
    assert page["also"][0]["unlocked"] and page["unlocked"] and page["also"][0]["contacts"] == []
    assert page["confirmedRates"] == {"youtube": 40000, "reel": 20000}
    # Campaigns ask for Instagram posts; a brand's own offer reaches either record, and the creator sees both in one list.
    c = campaign()["id"]
    assert call("GET", f"/creator/campaigns{YT}", uid) == []
    call("POST", f"/creator/campaigns/{c}/apply{YT}", uid, 409, price=1000)
    on_yt = call("POST", f"/campaigns/{campaign(status='private')['id']}/offers", "cl", creatorId=yt.id, price=30000)["id"]
    on_ig = call("POST", f"/campaigns/{c}/offers", "cl", creatorId=ig, price=20000)["id"]
    rows = call("GET", "/deals", uid)
    assert {d["id"]: d["platform"] for d in rows} == {on_yt: "youtube", on_ig: "instagram"}
    # The list carries the posting date and the original budget, so the creator's home needs no second call.
    assert all({"goLive", "budgetMin", "budgetMax"} <= d["campaign"].keys() for d in rows)
    assert call("GET", f"/deals/{on_yt}", uid)["platform"] == "youtube"
    call("POST", f"/deals/{on_yt}", uid, 204, action="accept")
    call("POST", f"/deals/{on_yt}", uid, 422, action="posted", urls=["https://www.instagram.com/p/abc/"])
    call("POST", f"/deals/{on_yt}", uid, 204, action="posted", urls=["https://www.youtube.com/watch?v=dQw4w9WgXcQ"])
    assert call("GET", f"/creator/report{YT}", uid)["id"] == yt.id
    # Another login can't take the same channel.
    other = f"u_{new()}"
    call("POST", "/creator/join", other)
    assert youtube_too(outside, other, h).status_code == 409


@pytest.fixture
def google(monkeypatch):
    """Google's answers in the shapes its docs show."""
    monkeypatch.setenv("GOOGLE_OAUTH_CLIENT_ID", "client"), monkeypatch.setenv("GOOGLE_OAUTH_CLIENT_SECRET", "secret")
    state = {"channel": "", "rows": [["age18-24", "female", 40.0], ["age25-34", "female", 20.0], ["age18-24", "male", 30.0], ["age25-34", "male", 10.0]]}

    def request(method, url, **kw):
        if url.endswith("/token"):
            return Reply({"access_token": "access", "refresh_token": "refresh", "expires_in": 3599})
        if "/channels" in url:
            return Reply({"items": [{"id": state["channel"], "snippet": {"title": "Riddhi"}}] if state["channel"] else []})
        dimension = kw["params"].get("dimensions")
        if dimension == "day":  # Daily subscriber changes.
            return Reply({"rows": [["2026-12-01", 5, 1], ["2026-12-02", 2, 0]]})
        if not dimension:  # The 28-day overview.
            return Reply({"columnHeaders": [{"name": "views"}, {"name": "estimatedMinutesWatched"}], "rows": [[1187, 3400.0]]})
        if dimension in ("deviceType", "insightTrafficSourceType", "creatorContentType"):
            return Reply({"rows": [["MOBILE", 123]]})
        if dimension == "country":
            return Reply({"rows": [["IN", 900], ["US", 100], ["BD", 0]]})
        totals: dict[str, float] = {}
        for age, sex, pct in state["rows"]:
            key = age if dimension == "ageGroup" else sex
            totals[key] = totals.get(key, 0) + pct
        return Reply({"rows": [[k, v] for k, v in totals.items()]})
    monkeypatch.setattr(youtube_login.httpx, "request", request)
    monkeypatch.setattr(youtube_login.httpx, "post", lambda *a, **kw: None)
    return state


def test_google_proves_the_channel_and_shares_the_audience(google, outside):  # noqa: F811
    h = new()
    uid = f"u_{h}"
    call("POST", "/creator/join", uid)
    assert call("GET", "/creator/youtube/url", uid)["url"].startswith("https://accounts.google.com/")
    call("POST", f"/creator/youtube/connect{YT}", uid, 409, code="abcdef")  # This Google account has no channel.
    google["channel"] = f"UC-{h}"
    outside.profiles[f"UC-{h}"] = profile(h, external_id=f"UC-{h}")
    call("POST", f"/creator/youtube/connect{YT}", uid, 204, code="abcdef")
    home = call("GET", f"/creator/home{YT}", uid)
    assert home["state"] == "draft" and home["proof"] == "google" and home["connected"] and home["handle"] == h
    with SessionLocal() as db:
        assert db.get(CreatorAccount, (uid, "youtube")).token != "refresh"  # Kept encrypted.
    shared = row(h, "youtube").shared
    assert shared["overview"]["views"] == 1187 and shared["overview"]["minutesWatched"] == 3400
    with SessionLocal() as db:  # The days before they connected, from YouTube's daily changes.
        days = dict(db.execute(select(CreatorSnapshot.day, CreatorSnapshot.followers).where(CreatorSnapshot.creator_id == row(h, "youtube").id)).all())
    assert days[date(2026, 12, 2)] - days[date(2026, 12, 1)] == 2 and len(days) >= 3
    assert shared["source"] == "youtube" and shared["audience"] == {"women": 60.0, "men": 40.0, "ages": {"18-24": 70.0, "25-34": 30.0}, "countries": [{"code": "IN", "pct": 90.0}, {"code": "US", "pct": 10.0}]}
    # YouTube has no cities, so the creator types them; its own numbers stay.
    call("PUT", f"/creator/profile{YT}", uid, **{**FORM, "audience": {"women": 10, "men": 90, "cities": [{"name": "Pune", "pct": 30}]}})
    audience = row(h, "youtube").shared["audience"]
    assert audience["women"] == 60.0 and audience["cities"] == [{"name": "Pune", "pct": 30.0}]
    # Changing channel: disconnect this one and connect another. The first leaves Discover and Google's access is taken back.
    call("DELETE", f"/creator/platform{YT}", uid, 204)
    assert row(h, "youtube").status == "inactive" and row(h, "youtube").shared is None and call("GET", f"/creator/home{YT}", uid)["state"] == "connect"
    h2 = new()
    google["channel"] = f"UC-{h2}"
    outside.profiles[f"UC-{h2}"] = profile(h2, external_id=f"UC-{h2}")
    google["rows"] = []  # Too few signed-in viewers: YouTube gives no age or gender, only countries.
    call("POST", f"/creator/youtube/connect{YT}", uid, 204, code="abcdef")
    assert call("GET", f"/creator/home{YT}", uid)["handle"] == h2 and call("GET", f"/creator/profile{YT}", uid)["audienceChecked"]
    # Age and gender are YouTube's to give, so typed ones are dropped. Cities are still theirs.
    call("PUT", f"/creator/profile{YT}", uid, **{**FORM, "audience": {"women": 10, "men": 90, "cities": [{"name": "Pune", "pct": 30}]}})
    assert row(h2, "youtube").shared["audience"] == {"countries": [{"code": "IN", "pct": 90.0}, {"code": "US", "pct": 10.0}], "cities": [{"name": "Pune", "pct": 30.0}]}
    call("DELETE", "/creator/account", uid, 204)
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(CreatorAccount).where(CreatorAccount.uid == uid)) == 0
    assert row(h2, "youtube").status == "inactive"


def test_application_to_payment(outside):  # noqa: F811
    uid, cid, h = joined(outside)
    c = campaign(categories=["Fashion"], cities=["pune"], minFollowers=10_000)["id"]
    assert c in {x["id"] for x in call("GET", "/creator/campaigns", uid)} and "A campaign fits you" in titles(uid)
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=25000, note=f"I'm {h}, call 9876543210")["id"]
    call("POST", f"/creator/campaigns/{c}/apply", uid, 409, price=25000)
    # Public identity is visible. Private contacts and messages still require a credit.
    seen = call("GET", f"/deals/{d}", "cl")
    assert seen["cost"] == 1 and "message" not in seen["can"] and seen["creator"]["handle"] == f"@{h}" and "98765" not in str(seen) and "mail.example" not in str(seen)
    call("POST", f"/deals/{d}", "cl", 402, action="message", text="Hello")
    before = credits()
    call("POST", f"/deals/{d}", "cl", 204, action="counter", price=18000)
    assert credits() == before - 1 and call("POST", f"/creators/{cid}/contact", "cl", field="email")["value"] == f"{h}@mail.example"
    call("POST", f"/deals/{d}", "cl", 409, action="accept")  # It's the creator's turn.
    assert call("GET", f"/deals/{d}", uid)["brand"]["contact"] is None
    call("POST", f"/deals/{d}", uid, 204, action="accept")
    assert credits() == before - 1 and call("GET", f"/deals/{d}", uid)["price"] == 18000
    call("POST", f"/deals/{d}", uid, 422, action="posted", urls=["https://evil.example/p/1"])
    call("POST", f"/deals/{d}", uid, 204, action="posted", urls=["https://www.instagram.com/reel/AbC-1/"])
    call("POST", f"/deals/{d}", "cl", 204, action="changes", text="Please tag us")
    call("POST", f"/deals/{d}", uid, 204, action="posted", urls=["https://www.instagram.com/reel/AbC-2/"])
    call("POST", f"/deals/{d}", "cl", 204, action="approve")
    assert any("approved the work" in t for t in titles(uid))
    call("POST", f"/deals/{d}", uid, 204, action="paid")
    end = call("GET", f"/deals/{d}", "cl")
    assert end["status"] == "done" and end["paidAt"] and end["can"] == ["message", "report"]


def test_offer_goes_only_to_joined_creators_and_costs_once(outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    private, other = campaign(status="private")["id"], campaign(status="private", pay="barter", budgetMax=None)["id"]
    assert private not in {x["id"] for x in call("GET", "/creator/campaigns", uid)}
    call("POST", f"/campaigns/{private}/offers", "cl", 409, creatorId=submit(new())["creatorId"], price=100)
    before = credits()
    d = call("POST", f"/campaigns/{private}/offers", "cl", creatorId=cid, price=20000, note="Hi")["id"]
    call("POST", f"/campaigns/{private}/offers", "cl", 409, creatorId=cid, price=20000)
    free = call("POST", f"/campaigns/{other}/offers", "cl", creatorId=cid)["id"]
    assert credits() == before - 1
    assert "counter" not in call("GET", f"/deals/{free}", uid)["can"]
    call("POST", f"/deals/{d}", uid, 204, action="decline")
    call("POST", f"/deals/{d}", "cl", 409, action="message", text="Why?")


def test_bulk_offers_go_to_all_or_none(outside):  # noqa: F811
    (uid, a, _), (_, b, _), (_, c3, _) = joined(outside), joined(outside), joined(outside)
    c = campaign(status="private", categories=["Fashion"])["id"]
    assert {a, b, c3} <= {x["creator"]["id"] for x in call("GET", f"/campaigns/{c}/matches", "cl")}
    call("GET", f"/campaigns/{c}/matches", "cl9", 404)
    assert a not in {x["creator"]["id"] for x in call("GET", f"/campaigns/{campaign(categories=['Gaming'])['id']}/matches", "cl")}
    mine = campaign("cl9", status="private")["id"]  # cl9 has 1 credit.
    call("POST", f"/campaigns/{mine}/offers/bulk", "cl9", 402, creatorIds=[a, b], price=100)
    assert call("GET", f"/deals?campaign={mine}", "cl9") == [] and credits("CL-9") == 1
    call("POST", f"/campaigns/{c}/offers/bulk", "cl", 422, creatorIds=[a])  # No price.
    settings(blockPerHour=1)
    call("POST", f"/campaigns/{c}/offers/bulk", "cl", 403, creatorIds=[a, b], price=100)
    settings(blockPerHour=500)
    before = credits()
    call("POST", f"/campaigns/{c}/offers", "cl", creatorId=a, price=100)
    unjoined = submit(new())["creatorId"]
    assert call("POST", f"/campaigns/{c}/offers/bulk", "cl", creatorIds=[a, b, b, c3, unjoined], price=9000, note="Hi") == {"sent": 2, "skipped": 2}
    assert credits() == before - 3 and len(call("GET", f"/deals?campaign={c}", "cl")) == 3
    assert not {a, b, c3} & {x["creator"]["id"] for x in call("GET", f"/campaigns/{c}/matches", "cl")}
    call("POST", f"/campaigns/{c}/offers/bulk", "cl", 409, creatorIds=[a, b], price=9000)


def test_the_agreement_is_kept_as_accepted(outside):  # noqa: F811
    uid, _, h = joined(outside)
    c = campaign()["id"]
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=12000)["id"]
    draft = call("GET", f"/deals/{d}", "cl")["agreement"]  # Not paid for yet, so it names nobody.
    assert draft["creator"] == "The creator" and h not in str(draft) and draft["pay"] == "₹12,000"
    call("POST", f"/deals/{d}", "cl", 204, action="accept")
    call("PUT", f"/campaigns/{c}", "cl", title="Changed later", brief="Now you must make ten reels for us.", deliverables={"reel": 1}, pay="paid", budgetMax=30000, applyBy=SOON, status="open")
    for who in ("cl", uid):
        got = call("GET", f"/deals/{d}", who)["agreement"]
        assert got["title"] == "Diwali sarees" and "ten reels" not in got["brief"] and got["handle"] == h


def test_share_of_sales(outside):  # noqa: F811
    uid, _, _ = joined(outside)
    share = dict(pay="commission", budgetMax=None, productUrl="https://shop.example/saree")
    campaign(code=422, **share)
    campaign(code=422, **{**share, "productUrl": ""}, commission=10)
    c = campaign(**share, commission=10)["id"]
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, note="Yes")["id"]
    assert "counter" not in call("GET", f"/deals/{d}", "cl")["can"]
    call("POST", f"/deals/{d}", "cl", 204, action="accept")
    call("POST", f"/deals/{d}", "cl", 409, action="sales", price=5000)  # Nothing is posted yet.
    assert "paid" not in call("GET", f"/deals/{d}", uid)["can"]
    call("POST", f"/deals/{d}", uid, 204, action="posted", urls=["https://www.instagram.com/reel/AbC-3/"])
    call("POST", f"/deals/{d}", "cl", 204, action="approve")
    call("POST", f"/deals/{d}", uid, 409, action="sales", price=99999)
    call("POST", f"/deals/{d}", "cl", 204, action="sales", price=45005)
    got = call("GET", f"/deals/{d}", uid)
    assert (got["sales"], got["price"]) == (45005, 4501) and "10% of sales" == got["agreement"]["pay"]
    call("POST", f"/deals/{d}", uid, 204, action="paid")
    call("POST", f"/deals/{d}", "cl", 409, action="sales", price=1)


def test_no_credits_means_no_deal(outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    uid2, cid2, _ = joined(outside)
    c = campaign("cl9")["id"]
    ids = [call("POST", f"/creator/campaigns/{c}/apply", u, price=100)["id"] for u in (uid, uid2)]
    call("POST", f"/deals/{ids[0]}", "cl9", 204, action="accept")
    call("POST", f"/deals/{ids[1]}", "cl9", 402, action="accept")
    with SessionLocal() as db:
        assert db.get(Deal, ids[1]).status == "offered" and not db.get(Unlock, ("CL-9", cid2))
    campaign("cl9", 402)  # An open campaign needs a credit; a private one doesn't.
    campaign("cl9", status="private")


def test_strangers_see_nothing(outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    other, other_cid, _ = joined(outside)
    c = campaign()["id"]
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=100)["id"]
    for who in (other, "cl9"):
        call("GET", f"/deals/{d}", who, 404)
        call("POST", f"/deals/{d}", who, 404, action="message", text="hi")
    call("GET", f"/deals/{d}", "an1", 403)
    call("PUT", f"/campaigns/{c}", "cl9", 404, **dict(title="Stolen", brief="One reel showing our new silk sarees.", deliverables={"reel": 1}, pay="barter", applyBy=SOON, status="open"))
    # Postgres says the same, whatever the routes do.
    with SessionLocal() as db:
        set_rls(db, "creator", other)
        assert list(db.scalars(select(Creator.id))) == [other_cid] and db.get(Deal, d) is None and not db.scalars(select(DealMessage)).all()
        assert list(db.scalars(select(CreatorAccount.uid))) == [other] and {x.creator_id for x in db.scalars(select(ContactItem))} == {other_cid}
    with SessionLocal() as db:
        set_rls(db, "client", "cl9")
        assert db.get(Deal, d) is None and db.get(Campaign, c) is None


def test_campaign_rules(outside):  # noqa: F811
    uid, _, _ = joined(outside)
    campaign(code=422, brief="Write to me at shop@example.com about this reel")
    campaign(code=422, budgetMax=None)
    campaign(code=422, applyBy="2020-01-01")
    for no in (dict(categories=["Gaming"]), dict(cities=["Delhi"]), dict(languages=["Tamil"]), dict(minFollowers=50_000), dict(maxFollowers=15_000)):
        c = campaign(**no)["id"]
        assert c not in {x["id"] for x in call("GET", "/creator/campaigns", uid)}
        call("POST", f"/creator/campaigns/{c}/apply", uid, 409, price=100)
    c = campaign()["id"]
    call("POST", f"/creator/campaigns/{c}/apply", uid, price=100)
    same = dict(title="Diwali sarees", brief="One reel showing our new silk sarees.", pay="paid", budgetMax=30000, applyBy=SOON, status="open")
    call("PUT", f"/campaigns/{c}", "cl", 409, **same, deliverables={"reel": 5})
    call("PUT", f"/campaigns/{c}", "cl", **same | {"title": "Diwali silk"}, deliverables={"reel": 1})
    call("POST", f"/admin/campaigns/{c}/close", "adm", 204, reason="Looks like a scam")
    call("PUT", f"/campaigns/{c}", "cl", 409, **same, deliverables={"reel": 1})


def test_reports_and_suspension(outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    d = call("POST", f"/creator/campaigns/{campaign()['id']}/apply", uid, price=100)["id"]
    call("GET", f"/admin/deals/{d}/messages", "adm", 404)  # Private until someone asks for help.
    call("POST", f"/deals/{d}", uid, 204, action="report", text="They want it for free")
    got = call("GET", "/admin/collaborations", "adm")
    assert d in {r["id"] for r in got["reports"]} and uid in {c["uid"] for c in got["creators"]}
    assert "free" not in str(call("GET", f"/deals/{d}", "cl")) and call("GET", f"/admin/deals/{d}/messages", "adm")
    call("POST", f"/admin/deals/{d}/settle", "adm", 204, note="Spoke to both")
    call("POST", f"/admin/creator-accounts/{uid}/status", "adm", 204, suspended=True)
    call("GET", "/creator/home", uid, 403)
    assert not call("GET", f"/creators/{cid}", "cl")["creator"]["joined"]


def test_rupees():
    assert [rupees(n) for n in (5, 999, 1000, 25000, 125000, 12500000)] == ["₹5", "₹999", "₹1,000", "₹25,000", "₹1,25,000", "₹1,25,00,000"]


def test_private_kit_to_unlocked_brand(outside):
    uid, cid, _ = joined(outside)
    path = "/creator/media-kit"
    detail = f"/creators/{cid}"
    call("GET", path, "cl", 403)
    call("POST", "/creator/join", "empty")
    call("GET", path, "empty", 409)
    assert not call("GET", path, uid)["values"]
    values = dict(booking=[dict(status="Taking briefs", slots=0)], prices=[dict(short=23000)],
                  intro=[dict(youtube="https://www.youtube.com/@example")])
    draft = dict(version=0, published=False, values=values)
    assert call("PUT", path, uid, **draft)["version"] == 1
    call("PUT", path, uid, 409, **draft)
    uid2, _, _ = joined(outside)
    assert not call("GET", path, uid2)["values"]
    call("PUT", path, uid, version=1, published=True, values=values)
    assert call("GET", detail, "cl")["mediaKit"] is None
    c = campaign()
    call("POST", f"/campaigns/{c['id']}/offers", "cl", creatorId=cid, price=20000)
    kit = call("GET", detail, "cl")["mediaKit"]
    assert {k: v for k, v in kit["values"].items() if v is not None} == values
    assert kit["values"]["terms"] is None and kit["values"]["audience"] is None
    assert kit["rates"] == {"reel": 20000} and kit["verified"]
    with SessionLocal() as db:
        assert db.get(Creator, cid).media_kit["values"] == values
        assert db.get(CreatorAccount, (uid, "instagram")).media_kit is None
    assert call("GET", path, uid)["values"] == values
    assert "uid" not in kit and "token" not in kit
    call("POST", "/creator/visibility", uid, 204, visible=False)
    assert call("GET", detail, "cl")["mediaKit"] is None
    call("POST", "/creator/visibility", uid, 204, visible=True)
    call("PUT", path, uid, version=2, published=False, values=values)
    assert call("GET", detail, "cl")["mediaKit"] is None
    with SessionLocal() as db:
        assert db.get(Creator, cid).media_kit is None
        assert db.get(CreatorAccount, (uid, "instagram")).media_kit["values"] == values
    call("PUT", path, uid, version=3, published=False, values={})
    assert not call("GET", path, uid)["values"]


def test_media_kit_rejects_bad_inputs(outside):
    uid, _, _ = joined(outside)
    for values in [{}, {"verified": [{}]}, {"intro": [{"pitch": "email me at x@example.org"}]},
                   {"intro": [{"youtube": "https://youtube.com@evil.example/"}]}, {"intro": [{"other": "javascript:alert(1)"}]},
                   {"prices": [{"video": -30}]}, {"work": [{"title": "Missing channel"}]},
                   {"prices": [{"video": True}]}, {"insights": [{"platform": "YouTube", "from": "2025-09-01", "until": "2024-01-01"}]},
                   {"audience": [{"platform": "Instagram", "population": "Reached", "from": "2025-01-01", "until": "2025-01-31", "men": 90, "women": 70}]},
                   {"mix": [dict(platform="Instagram", dimension="Cities", name=n, share=60, asOf="2025-01-01") for n in ("Pune", "Surat")]}]:
        call("PUT", "/creator/media-kit", uid, 422, version=0, published=True, values=values)
    assert call("GET", "/creator/media-kit", uid)["version"] == 0

def test_legacy_record_has_no_sample_data():
    from tests.test_portal import entry
    cid, _, _ = entry(status="live")
    call("POST", f"/creators/{cid}/unlock", "cl")
    detail = call("GET", f"/creators/{cid}", "cl")
    assert detail["creator"]["unlocked"] and detail["mediaKit"] is None
    assert detail["creator"]["analysis"] is None and detail["creator"]["shared"] is None
    with SessionLocal() as db:
        assert db.get(Creator, cid).media_kit is None


def test_the_chat_proposes_only_what_the_form_accepts(monkeypatch, outside):  # noqa: F811
    h = new()
    uid = f"u_{h}"
    assert prove(outside, h, uid).status_code == 204
    sent = []
    answer = {"reply": "Hi! What do you charge for one reel?", "suggestions": ["₹15,000", "Skip"], "updates": {
        "category": "Not a category", "city": "Bengaluru", "rates": {"reel": 15000, "youtube": 9000, "story": -5}, "payment_types": ["paid", "crypto"],
        "email": "riddhi@mail.example", "women": 70, "men": 30, "ages": {"18-24": 80, "99-100": 5}, "cities": [{"name": "Pune", "pct": 40}]}}

    def post(url, **kw):
        sent.append(kw["json"])
        return Reply({"candidates": [{"content": {"parts": [{"text": json.dumps(answer)}]}}], "usageMetadata": {"promptTokenCount": 900, "candidatesTokenCount": 100}})
    monkeypatch.setenv("GEMINI_API_KEY", "key")
    monkeypatch.setattr(onboarding.httpx, "post", post)
    got = call("POST", "/creator/onboarding", uid, messages=[{"role": "creator", "text": "15k per reel, money only. Mail riddhi@mail.example"}], draft={"phone": "98765"})
    assert got["reply"].startswith("Hi") and got["suggestions"] == ["₹15,000", "Skip"]
    # Only real categories, the platform's own price kinds, known payment types and age groups survive.
    assert got["updates"] == {"city": "Bengaluru", "email": "riddhi@mail.example", "rates": {"reel": 15000}, "paymentTypes": ["paid"],
                              "audience": {"women": 70.0, "men": 30.0, "ages": {"18-24": 80.0}, "cities": [{"name": "Pune", "pct": 40.0}]}}
    prompt = sent[0]["systemInstruction"]["parts"][0]["text"]
    assert h in prompt and "98765" not in prompt and sent[0]["contents"][0]["role"] == "user"
    # Nothing is saved until the creator publishes.
    assert row(h).city != "Bengaluru"
    settings(llm={**intake.DEFAULTS["llm"], "monthlyCapInr": 0})  # The month's AI budget is used up.
    try:
        call("POST", "/creator/onboarding", uid, 503, messages=[])
    finally:
        settings(llm=intake.DEFAULTS["llm"])


def test_youtube_history_is_worked_back_from_today():
    from app.platforms.youtube_login import history
    # 100 now, after +5 today; +3 on the 19th and -1 on the 18th.
    net = {date(2026, 12, 18): -1, date(2026, 12, 19): 3, date(2026, 12, 20): 5}
    assert history(100, net, date(2026, 12, 20)) == {date(2026, 12, 19): 95, date(2026, 12, 18): 92}


def test_see_as_a_brand_link(outside):  # noqa: F811
    uid, cid, h = joined(outside)
    url = call("POST", "/creator/preview", uid)["url"]
    assert "/preview#" in url
    ticket = url.split("#", 1)[1]
    page = http.post("/creator/preview/open", json={"ticket": ticket}).json()  # No sign-in: the link is the key.
    assert page["creator"]["id"] == cid and page["creator"]["unlocked"] and page["similar"] == []
    assert page == call("POST", "/creator/preview/open", "cl", ticket=ticket)  # The same for anyone holding it.
    assert http.post("/creator/preview/open", json={"ticket": ticket[:-4] + "AAAA"}).status_code == 410
    assert "email" not in str(page["creator"].get("contacts") or "")


def test_unified_form_kit_and_authorization(outside):  # noqa: F811
    uid, ig, h = joined(outside)
    # No partial save when a channel becomes unavailable.
    both = {**FORM, "city": "Mumbai", "channels": {"instagram": {"rates": {"reel": 19000}}, "youtube": {"rates": {"youtube": 30000}}}}
    call("PUT", "/creator/profile/all", uid, 409, **both)
    assert row(h).city == "Pune"
    channel = new()
    assert youtube_too(outside, uid, channel).status_code == 204
    assert call("PUT", "/creator/profile/all", uid, **both)["state"] == "live"
    assert row(channel, "youtube").city == row(h).city == "Mumbai"
    values = {"booking": [{"status": "Waitlist"}]}
    call("PUT", "/creator/media-kit" + YT, uid, version=0, published=True, values=values)
    assert call("GET", "/creator/media-kit", uid)["values"] == values
    assert call("GET", f"/creators?q={channel}", "cl")["items"][0]["id"] == ig
    before = credits()
    call("POST", f"/creators/{ig}/unlock", "cl")
    yt = row(channel, "youtube").id
    detail = call("GET", f"/creators/{yt}", "cl")
    assert detail["mediaKit"]["rates"] == {"reel": 19000, "youtube": 30000}
    assert detail["mediaKit"]["values"]["booking"] == values["booking"]
    assert call("GET", "/creator/home" + YT, uid)["interest"]["unlocked"] == 1
    assert credits() == before - 1
    rival = call("GET", f"/creators/{yt}", "cl9")
    assert rival["mediaKit"] is None and rival["creator"]["also"][0]["ratePerReel"] is None
    call("POST", f"/creators/{yt}/contact", "cl9", 403, field="email")
    call("POST", "/creator/insights/refresh", uid, 409)


def test_insights_refresh_is_private_and_rate_limited(meta, outside):  # noqa: F811
    h = meta["handle"] = new()
    uid = sign_in_as(h)
    call("PUT", "/creator/profile/all", uid, **{**FORM, "channels": {"instagram": {}}})
    cid = row(h).id
    call("POST", "/creator/insights/refresh", uid, 429)
    profile = call("GET", "/creator/profile", uid)
    assert profile["connected"] and profile["overview"]["reach"] == 2652
    assert profile["checkedAt"] and profile["requestedAt"]
    assert call("GET", f"/creators/{cid}", "cl")["creator"]["shared"] is None
    call("POST", f"/creators/{cid}/unlock", "cl")
    assert call("GET", f"/creators/{cid}", "cl")["creator"]["shared"]["overview"] == profile["overview"]


def test_client_inbox_access_read_state_and_paging(outside):  # noqa: F811
    uid, _, handle = joined(outside)
    c = campaign()["id"]
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=22000, note="Please call 9876543210")["id"]
    url = f"/inbox?campaign={c}"
    call("GET", "/inbox", uid, 403)
    call("GET", f"/inbox/{d}", "cl9", 404)
    assert call("GET", url, "cl9")["items"] == []
    item, = call("GET", url + f"&q={handle}&view=review", "cl")["items"]
    assert item["unread"] and not item["canMessage"] and not item["hasEmail"] and "98765" not in str(item)
    assert call("GET", "/inbox/unread", "cl")["count"] > 0
    activity = call("GET", f"/inbox/activity?active={d}", "cl")
    assert activity["current"] and call("GET", f"/inbox/activity?active={d}", "cl9")["current"] is None
    assert call("GET", f"/deals/{d}?summary=true", "cl")["messages"] == []
    assert call("GET", url + "&view=unread", "cl")["items"]
    recipients = [dict(id=d, lastId=item["lastId"])]
    call("POST", "/inbox/send", "cl", 402, recipients=recipients, text="Hey")
    assert "98765" not in str(call("GET", f"/inbox/{d}", "cl"))
    assert not call("GET", url + "&view=unread", "cl")["items"]
    call("POST", f"/deals/{d}", "cl", 204, action="accept")
    accepted, = call("GET", url + "&view=accepted", "cl")["items"]
    assert call("GET", f"/inbox/activity?active={d}", "cl")["current"] != activity["current"]
    assert accepted["acceptedBy"] == "brand" and accepted["canMessage"] and accepted["hasEmail"]
    for i in range(50):
        call("POST", f"/deals/{d}", uid, 204, action="message", text=str(i))
    recent = call("GET", f"/inbox/{d}", "cl")
    assert len(recent["messages"]) == 50 and recent["messages"][-1]["text"] == "49"
    first = call("GET", f"/inbox/{d}?before={recent['next']}", "cl")
    assert len(first["messages"]) == 2 and first["next"] is None


def test_private_inbox_batches_are_atomic_and_cannot_be_replayed(outside):  # noqa: F811
    (uid, a, _), (another, b, _) = joined(outside), joined(outside)
    c = campaign(status="private")["id"]
    call("POST", f"/campaigns/{c}/offers/bulk", "cl", creatorIds=[a, b], price=1234)
    url = f"/inbox?campaign={c}&view=waiting&limit=1"
    page = call("GET", url, "cl")
    second = call("GET", url + f"&before={page['next']}", "cl")
    entries = page["items"] + second["items"]
    assert second["next"] is None and {r["creator"]["id"] for r in entries} == {a, b}
    recipients = [dict(id=r["id"], lastId=r["lastId"]) for r in entries]
    before = credits()
    call("POST", "/inbox/send", "cl9", 409, recipients=recipients, text="Other client")
    call("POST", "/inbox/send", "cl", 409, recipients=recipients * 2, text="Duplicate")
    call("POST", "/inbox/send", "cl", 422, recipients=recipients, text=" ")
    assert call("POST", "/inbox/send", "cl", recipients=recipients, text="Checking in") == {"sent": 2}
    call("POST", "/inbox/send", "cl", 409, recipients=recipients, text="Checking in")
    assert credits() == before
    for item in entries:
        who = uid if item["creator"]["id"] == a else another
        thread = call("GET", f"/deals/{item['id']}", who)
        assert len(thread["messages"]) == 2 and thread["messages"][-1]["text"] == "Checking in"
    call("POST", f"/deals/{entries[0]['id']}", uid if entries[0]["creator"]["id"] == a else another, 204, action="accept")
    assert call("GET", f"/inbox?campaign={c}&view=accepted", "cl")["items"][0]["acceptedBy"] == "creator"


def test_inbox_rechecks_campaign_and_new_replies_before_bulk_send(outside):  # noqa: F811
    (uid, a, _), (_, b, _) = joined(outside), joined(outside)
    first, second = campaign()["id"], campaign(title="Holiday shoot")["id"]
    call("POST", f"/campaigns/{first}/offers/bulk", "cl", creatorIds=[a, b], price=14000)
    call("POST", f"/campaigns/{second}/offers", "cl", creatorId=b, price=16000)

    def recipients(campaign_id):
        rows = call("GET", f"/inbox?campaign={campaign_id}", "cl")["items"]
        return {row["creator"]["id"]: dict(id=row["id"], lastId=row["lastId"]) for row in rows}

    selected = recipients(first)
    other = recipients(second)
    call("POST", "/inbox/send", "cl", 409, recipients=[selected[a], other[b]], text="Mixed campaigns")
    call("POST", "/inbox/send", "cl", 422, recipients=[selected[a]] * 51, text="Too many")
    call("POST", f"/deals/{selected[a]['id']}", uid, 204, action="message", text="Just replied")
    call("POST", "/inbox/send", "cl", 409, recipients=list(selected.values()), text="Out of date")
    assert recipients(first)[b] == selected[b] and recipients(second) == other
    (unread,) = call("GET", f"/inbox?campaign={first}&view=unread", "cl")["items"]
    assert unread["preview"] == "Just replied"


def test_creator_inbox_owns_threads_across_channels_and_negotiates_separately(outside):  # noqa: F811
    uid, ig, h = joined(outside)
    other, _, _ = joined(outside)
    assert youtube_too(outside, uid, h).status_code == 204
    call("PUT", f"/creator/profile{YT}", uid, **{**FORM, "rates": {"youtube": 40000}, "email": ""})
    yt = row(h, "youtube").id
    one, two = campaign(title="Spring edits")["id"], campaign("cl9", title="New collection")["id"]
    a = call("POST", f"/campaigns/{one}/offers", "cl", creatorId=ig, price=15000, note="Our first brief")["id"]
    b = call("POST", f"/campaigns/{two}/offers", "cl9", creatorId=yt, price=29000, note="Our second brief")["id"]
    url = "/creator/inbox"
    call("GET", url, "cl", 403)
    assert call("GET", url, other)["items"] == []
    call("GET", f"{url}/{a}", other, 404)
    call("POST", f"/deals/{a}", other, 404, action="message", text="Wrong account")
    assert call("GET", f"{url}/activity?active={b}", other)["current"] is None
    assert call("GET", f"{url}/unread", uid)["count"] == 2
    first = call("GET", url + "?view=review&limit=1", uid)
    assert first["items"][0]["id"] == b
    assert call("GET", f"{url}?before={first['next']}", uid)["items"][0]["id"] == a
    assert call("GET", url + "?channel=youtube&q=rival", uid)["items"][0]["id"] == b
    assert call("GET", url + "?channel=instagram&q=Spring", uid)["items"][0]["id"] == a
    assert call("GET", f"{url}/{a}", uid)["messages"][0]["text"] == "Our first brief"
    assert call("GET", f"{url}/unread", uid)["count"] == 1
    assert [r["id"] for r in call("GET", url + "?view=unread", uid)["items"]] == [b]
    assert any(n["href"] == f"/messages?deal={b}" for n in call("GET", "/notifications", uid)["items"])
    call("POST", f"/deals/{a}", uid, 204, action="counter", price=18000, text="Includes editing")
    assert call("GET", url + "?view=waiting", uid)["items"][0]["price"] == 18000
    call("POST", f"/deals/{b}", uid, 204, action="accept")
    call("POST", f"/deals/{b}", uid, 204, action="message", text="Confirmed for Friday")
    assert call("GET", f"/inbox/{b}", "cl9")["messages"][-1]["text"] == "Confirmed for Friday"
    assert call("GET", f"/inbox/{a}", "cl")["messages"][-1]["text"] == "Includes editing"
    call("POST", f"/deals/{a}", "cl", 204, action="accept")
    accepted = call("GET", url + "?view=accepted", uid)["items"]
    assert {r["id"]: r["acceptedBy"] for r in accepted} == {a: "brand", b: "creator"}
