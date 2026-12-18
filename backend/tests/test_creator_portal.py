"""Creators signing themselves up, and working with brands (docs/creator-portal.md). The platforms and the AI are faked."""

import base64
import hashlib
import hmac
import json
from datetime import date, timedelta

import pytest
from sqlalchemy import func, select

from app.db import SessionLocal, set_rls
from app.deals import rupees
from app.models import Campaign, Client, ContactItem, Creator, CreatorAccount, Deal, DealMessage, Profile, Unlock
from app.platforms import Unavailable, instagram_login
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
    assert found["joined"] and found["priceConfirmed"] and found["ratePerReel"] == 20000 and found["contacts"] == [] and h not in str(found)
    assert row(h).id in {c["id"] for c in call("GET", "/creators?joined=true&pageSize=100", "cl")["items"]}
    assert submit(h)["result"] == "duplicate"


def test_too_small_then_grown(outside):  # noqa: F811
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
    call("DELETE", "/creator/account", uid, 204)
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(ContactItem).where(ContactItem.creator_id == cid)) == 0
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
    monkeypatch.setenv("IG_APP_ID", "app"), monkeypatch.setenv("IG_APP_SECRET", "secret")
    state = {"handle": "", "refuse": False}

    def request(method, url, **kw):
        if state["refuse"]:
            return Reply({"error": {"code": 190, "message": "expired"}}, 400)
        if url.endswith("/oauth/access_token"):
            return Reply({"data": [{"access_token": "short", "user_id": "scoped", "permissions": ""}]})
        if "access_token" in url.rsplit("/", 1)[1]:
            return Reply({"access_token": "long", "token_type": "bearer", "expires_in": 5183944})
        if url.endswith("/me"):
            return Reply({"user_id": f"id-{state['handle']}", "id": f"scoped-{state['handle']}", "username": state["handle"], "name": "Riddhi"})
        rows = {"gender": {"F": 60, "M": 30, "U": 10}, "age": {"18-24": 75, "25-34": 25}, "city": {"Pune, Maharashtra": 20, "Mumbai, Maharashtra": 30}}[kw["params"]["breakdown"]]
        return Reply({"data": [{"name": "follower_demographics", "total_value": {"breakdowns": [{"results": [{"dimension_values": [k], "value": v} for k, v in rows.items()]}]}}]})
    monkeypatch.setattr(instagram_login.httpx, "request", request)
    monkeypatch.setattr("app.routers.creator_portal.sign_in_token", lambda uid: uid)
    return state


def test_instagram_is_enough_to_sign_up(meta, outside):  # noqa: F811
    assert "instagram.com/oauth/authorize" in http.get("/creator/instagram/url").json()["url"]
    h = meta["handle"] = new()
    uid = http.post("/creator/instagram/login", json={"code": "abcde"}).json()["token"]
    assert call("GET", "/creator/home", uid)["instagramConnected"] and row(h).status == "draft"
    assert http.post("/creator/instagram/login", json={"code": "abcde"}).json()["token"] == uid  # The same login again.
    call("PUT", "/creator/profile", uid, **{**FORM, "email": f"{h}@mail.example", "audience": {"women": 1}})
    audience = call("GET", "/creator/report", uid)["shared"]
    assert audience["source"] == "instagram"
    assert audience["audience"] == {"women": 60.0, "men": 30.0, "ages": {"18-24": 75.0, "25-34": 25.0}, "cities": [{"name": "Mumbai", "pct": 30.0}, {"name": "Pune", "pct": 20.0}]}
    with SessionLocal() as db:
        assert "long" not in db.get(CreatorAccount, uid).token


def test_instagram_refusing_or_switched_off(meta, monkeypatch, outside):  # noqa: F811
    call("POST", "/creator/join", "ig2")
    meta["refuse"] = True
    call("POST", "/creator/instagram/connect", "ig2", 409, code="abcde")
    meta["refuse"], meta["handle"] = False, new()
    outside.profiles[meta["handle"]] = Unavailable("blocked", "Instagram is refusing our connection.")
    call("POST", "/creator/instagram/connect", "ig2", 204, code="abcde")
    assert call("GET", "/creator/home", "ig2")["state"] == "unlisted"  # Proved, and "Check again" lists them later.
    monkeypatch.delenv("IG_APP_SECRET")
    assert http.get("/creator/instagram/url").json() == {"url": None}
    call("POST", "/creator/instagram/connect", "ig2", 503, code="abcde")


def test_metas_callbacks(meta, outside):  # noqa: F811
    h = meta["handle"] = new()
    uid = http.post("/creator/instagram/login", json={"code": "abcde"}).json()["token"]
    encode = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")  # noqa: E731
    payload = encode(json.dumps({"user_id": f"scoped-{h}"}).encode())
    good = f"{encode(hmac.new(b'secret', payload.encode(), hashlib.sha256).digest())}.{payload}"
    assert http.post("/creator/instagram/deauthorize", data={"signed_request": f"{encode(b'x' * 32)}.{payload}"}).status_code == 400
    assert http.post("/creator/instagram/deauthorize", data={"signed_request": good}).status_code == 200
    assert not call("GET", "/creator/home", uid)["instagramConnected"]
    assert http.post("/creator/instagram/delete", data={"signed_request": good}).json()["confirmation_code"]
    with SessionLocal() as db:
        assert db.get(CreatorAccount, uid) is None and row(h).status == "inactive"


# Working together -------------------------------------------------------------------------------------------------------


def titles(uid):
    return [n["title"] for n in call("GET", "/notifications", uid)["items"]]


def test_application_to_payment(outside):  # noqa: F811
    uid, cid, h = joined(outside)
    c = campaign(categories=["Fashion"], cities=["pune"], minFollowers=10_000)["id"]
    assert c in {x["id"] for x in call("GET", "/creator/campaigns", uid)} and "A campaign fits you" in titles(uid)
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=25000, note=f"I'm {h}, call 9876543210")["id"]
    call("POST", f"/creator/campaigns/{c}/apply", uid, 409, price=25000)
    # Before the credit the brand can't tell who it is.
    seen = call("GET", f"/deals/{d}", "cl")
    assert seen["cost"] == 1 and "message" not in seen["can"] and h not in str(seen) and "98765" not in str(seen) and "Riddhi Shah" not in str(call("GET", "/deals", "cl")) + str(titles("cl"))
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
