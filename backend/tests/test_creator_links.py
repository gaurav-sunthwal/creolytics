"""The link a creator opens without an account (docs/logic/creator-link.md)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update

from app.db import SessionLocal
from app.models import Creator, CreatorLink
from tests.test_intake import new, outside, profile, submit  # noqa: F401
from tests.test_portal import as_, http, people  # noqa: F401

AUDIENCE = {"women": 70, "men": 30, "ages": {"18-24": 55, "25-34": 30}, "cities": [{"name": " Pune ", "pct": 12.5}, {"name": "Mumbai", "pct": 9}]}


def make(cid, uid="an1", path="/analyst/entries/{}/link"):
    return http.post(path.format(cid), headers=as_(uid))


def token(cid):
    r = make(cid)
    assert r.status_code == 200, r.text
    return r.json()["url"].split("/share#")[1]


def send(t, **kw):
    return http.post("/creator-link/share", json={"token": t, "agreed": True, **kw})


def see(cid):
    return http.get(f"/creators/{cid}", headers=as_("cl")).json()["creator"]


def test_creator_confirms_price_and_audience(outside):  # noqa: F811
    cid = submit(new())["creatorId"]
    assert see(cid)["priceConfirmed"] is False
    t = token(cid)
    opened = http.post("/creator-link/open", json={"token": t}).json()
    assert set(opened) == {"name", "handle", "platform", "expiresAt"}  # Nothing we hold privately.
    assert send(t, rates={"reel": 21_500, "story": 4000, "youtube": 5}, audience=AUDIENCE, email="me@mail.example", phone="98765 43210").status_code == 204

    c = see(cid)
    assert (c["ratePerReel"], c["ratePerStory"], c["priceConfirmed"], c["audienceShared"], c["shared"], c["contacts"]) == (None, None, False, True, None, [])
    assert not any(key.startswith("rate.") for key in c["estimated"])
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200
    c = see(cid)
    assert (c["ratePerReel"], c["ratePerStory"], c["priceConfirmed"]) == (21_500, 4000, True)
    assert "rate.reel" not in c["estimated"] and "rate.post" in c["estimated"]
    assert c["contacts"] == ["email", "phone"] and c["shared"]["audience"]["women"] == 70 and c["shared"]["audience"]["cities"][0] == {"name": "Pune", "pct": 12.5}
    with SessionLocal() as db:
        row = db.get(Creator, cid)
        assert row.consent["given"] and "youtube" not in row.rate_card
        assert t not in str(db.execute(select(CreatorLink.token_hash).where(CreatorLink.creator_id == cid)).all())
    entry = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()
    assert entry["contacts"]["email"] == "m••••@mail.example" and entry["contactSources"]["email"] == "creator" and entry["shared"]["rates"]["reel"] == 21_500

    # An analyst who types another price can't keep the creator's label on it.
    assert http.put(f"/analyst/entries/{cid}", json={"rateCard": {"reel": {"min": 9000, "max": 9000}}}, headers=as_("an1")).status_code == 204
    assert see(cid)["priceConfirmed"] is False


def test_a_link_works_once_and_only_the_newest(outside):  # noqa: F811
    cid = submit(new())["creatorId"]
    old, t = token(cid), token(cid)
    assert send(old, rates={"reel": 100}).status_code == 410
    with ThreadPoolExecutor(4) as pool:
        assert sorted(r.status_code for r in pool.map(lambda n: send(t, rates={"reel": 1000 + n}), range(4))) == [204, 410, 410, 410]
    assert http.post("/creator-link/open", json={"token": t}).status_code == 410
    assert http.post("/creator-link/open", json={"token": "x" * 43}).json()["detail"] == http.post("/creator-link/open", json={"token": t}).json()["detail"]
    late = token(cid)
    with SessionLocal() as db:
        db.execute(update(CreatorLink).where(CreatorLink.creator_id == cid, CreatorLink.used_at.is_(None)).values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)))
        db.commit()
    assert send(late, rates={"reel": 100}).status_code == 410


def test_bad_answers_change_nothing_and_keep_the_link(outside):  # noqa: F811
    cid = submit(new())["creatorId"]
    t = token(cid)
    for bad in (
        {}, {"rates": {"reel": 0}}, {"rates": {"reel": 5000}, "agreed": False}, {"rates": {"reel": 5000}, "email": "nope"}, {"rates": {"reel": 5000}, "phone": "123"},
        {"audience": {"women": 80, "men": 40}}, {"audience": {"ages": {"18-24": 90, "25-34": 40}}}, {"audience": {"ages": {"18-99": 10}}}, {"audience": {"cities": [{"name": " ", "pct": 5}]}},
    ):
        assert send(t, **bad).status_code == 422, bad
    with SessionLocal() as db:
        assert db.get(Creator, cid).shared is None
    assert send(t, audience={"women": 60}).status_code == 204
    # A second link with only a price keeps the audience already shared.
    assert send(token(cid), rates={"reel": 7000}).status_code == 204
    with SessionLocal() as db:
        assert db.get(Creator, cid).shared["audience"] == {"women": 60}


def test_who_can_make_a_link(outside):  # noqa: F811
    cid = submit(new())["creatorId"]
    assert make(cid, "an2").status_code == 404
    assert make(cid, "cl").status_code == 403 and http.post(f"/analyst/entries/{cid}/link").status_code == 401
    assert make(cid, "adm", "/admin/creators/{}/link").status_code == 200
    assert make(cid, "an1", "/admin/creators/{}/link").status_code == 403
    t = token(cid)
    with SessionLocal() as db:
        db.get(Creator, cid).status = "inactive"
        db.commit()
    assert make(cid).status_code == 409 and send(t, rates={"reel": 100}).status_code == 410
