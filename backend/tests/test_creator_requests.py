"""Clients ask for a creator from Look up; analysts add them; the client hears back."""

import pytest
from sqlalchemy import delete

from app.db import SessionLocal
from app.models import Client, CreatorRequest, Profile
from tests.test_intake import new, outside, profile, settings, submit  # noqa: F401
from tests.test_lookups import NOW, look
from tests.test_portal import as_, http, people  # noqa: F401


@pytest.fixture(autouse=True)
def fresh(monkeypatch, people):  # noqa: F811
    monkeypatch.setenv("LOOKUP_KEY", "k")
    with SessionLocal() as db:
        db.execute(delete(CreatorRequest))
        db.merge(Client(id="CL-2", company="Other", credits=10))
        db.flush()
        db.merge(Profile(uid="cl2", email="cl2@t.example", name="Other", role="client", client_id="CL-2"))
        db.commit()


def ask(handle, uid="cl"):
    return http.post("/creator-requests", json={"platform": "instagram", "handle": handle}, headers=as_(uid))


def state(handle, uid="cl"):
    return http.get(f"/creator-requests/instagram/{handle}", headers=as_(uid)).json()


def wanted():
    return {x["handle"]: x for x in http.get("/analyst/requested", headers=as_("an2")).json()}


def titles():
    return [n["title"] for n in http.get("/notifications", headers=as_("cl")).json()["items"]]


def test_from_request_to_discover():
    h = new()
    credits = http.get("/billing", headers=as_("cl")).json()
    assert ask(h).status_code == 409  # Nobody looked this handle up.
    look(h, 90_000)
    assert state(h) == {"state": "none"}
    assert ask(h.upper()).json() == ask(h).json() == state(h) == {"state": "requested"}
    ask(h, "cl2")
    assert wanted()[h]["clients"] == 2 and wanted()[h]["followers"] == 90_000 and "Brand" not in str(wanted())
    assert state(h, "cl2") == {"state": "requested"}
    cid = submit(h)["creatorId"]
    assert state(h) == {"state": "listed", "creatorId": cid} and h not in wanted()  # Another analyst's list too.
    assert f"@{h} is now in Discover" in titles()
    assert http.get("/billing", headers=as_("cl")).json() == credits  # Asking is free.


def test_a_refused_creator_closes_the_request(outside):  # noqa: F811
    settings(minFollowers={"instagram": 10_000})
    h = new()
    look(h, 500)
    ask(h)
    outside.profiles[h] = profile(h, followers=500)
    assert submit(h)["result"] == "below_minimum"
    assert state(h)["state"] == "declined" and "minimum" in state(h)["reason"] and h not in wanted()
    assert ask(h).status_code == 409 and f"We couldn't add @{h}" in titles()


def test_daily_limit_and_roles(monkeypatch):
    monkeypatch.setattr("app.routers.creator_requests.PER_DAY", 1)
    a, b = new(), new()
    look(a), look(b)
    assert ask(a).status_code == 200 and ask(b).status_code == 429
    assert ask(b, "an1").status_code == 403 and http.get("/analyst/requested", headers=as_("cl")).status_code == 403


def test_saved_lookup_round_trip():
    h, key = new(), {"X-Lookup-Key": "k"}
    url = f"/lookups/instagram/{h}"
    assert http.get(url).status_code == http.put(url, json={}).status_code == 401
    assert http.get(url, headers=key).json() is None
    for n in (1, 2):
        assert http.put(url, headers=key, json={"result": {"n": n}, "readAt": NOW.isoformat()}).status_code == 204
    assert http.get(f"/lookups/instagram/{h.upper()}", headers=key).json()["result"] == {"n": 2}
