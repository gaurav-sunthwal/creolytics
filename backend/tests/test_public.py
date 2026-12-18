"""The website's forms and the rate calculator: the only routes a stranger can use."""

from app.db import SessionLocal
from app.models import Creator
from tests.test_intake import new
from tests.test_portal import as_, entry, http, people  # noqa: F401


def write(**kw):
    return http.post("/public/messages", json={"kind": "contact", "name": "Asha Rao", "email": f"{new()}@brand.in", "message": "Please call me about plans.", **kw})


def test_a_message_reaches_admins_only():
    assert write(name="Only Admins").status_code == 204
    assert http.get("/admin/messages").status_code == 401 and http.get("/admin/messages", headers=as_("cl")).status_code == 403
    mine = next(m for m in http.get("/admin/messages", headers=as_("adm")).json() if m["name"] == "Only Admins")
    assert mine["message"] and not mine["done"]
    assert http.post(f"/admin/messages/{mine['id']}/done", headers=as_("adm")).status_code == 204
    assert next(m for m in http.get("/admin/messages", headers=as_("adm")).json() if m["id"] == mine["id"])["done"]


def test_incomplete_messages_and_floods_are_refused():
    assert write(message="hi").status_code == 422 and write(email="nope").status_code == 422
    assert write(kind="demo").status_code == 422
    assert write(kind="demo", company="Brand", date="2027-01-04", time="11:00 am").status_code == 204
    same = f"{new()}@brand.in"
    assert [write(email=same).status_code for _ in range(6)] == [204] * 5 + [429]


def rate(followers=100_000, category="Calc"):
    return http.get("/public/reel-rate", params={"category": category, "followers": followers})


def test_calculator_uses_real_prices_only_when_there_are_enough():
    assert rate().json()["source"] == "market" and rate().json()["reel"] == [35_000, 80_000]
    assert rate(followers=500).status_code == 422
    ids = [entry()[0] for _ in range(11)]
    with SessionLocal() as db:
        for i, cid in enumerate(ids):
            c = db.get(Creator, cid)
            c.status, c.category, c.followers, c.platform, c.rate_per_reel = "live", "Calc", 100_000, "instagram", 10_000 * (i + 1)
            c.estimated = ["rate.reel"] if i > 8 else []
        db.commit()
    assert rate().json()["source"] == "market"  # Nine real prices. The two estimates don't count.
    with SessionLocal() as db:
        db.get(Creator, ids[9]).estimated = []
        db.commit()
    got = rate().json()
    assert got["source"] == "creators" and got["count"] == 10 and got["reel"][0] < got["reel"][1]
    assert rate(followers=5_000_000).json()["source"] == "market"  # Not a similar size.
