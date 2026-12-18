"""A client gets one contact value per request, only after an unlock, and every request is recorded."""

from datetime import date

import pytest
from sqlalchemy import func, select

from app import auth, public_contacts
from app.db import SessionLocal
from app.models import AuditEvent, ContactItem, Creator, ListRequest, Profile, Unlock
from app.routers import creators
from tests.test_portal import as_, entry, http, people  # noqa: F401


def reveal(cid, field="email", uid="cl"):
    return http.post(f"/creators/{cid}/contact", json={"field": field}, headers=as_(uid))


@pytest.fixture
def paid():
    cid, email, phone = entry(status="live")
    with SessionLocal() as db:
        db.get(Creator, cid).page = {"avatar": None, "bio": f"Sarees. {email} or {phone}", "posts": [{"at": "2026-12-01", "kind": "reel", "url": "", "text": f"Write to {email}"}]}
        db.add(Unlock(client_id="CL-T", creator_id=cid))
        db.add(ListRequest(id=f"rq_{cid}", client_id="CL-T", list_name="Diwali", creator_ids=[cid], campaign="Diwali", purpose="Gifts", start_date=date(2026, 12, 20), status="approved"))
        db.commit()
    return cid, email, phone


def test_no_screen_receives_a_contact_value(paid):
    cid, email, phone = paid
    for path in (f"/creators/{cid}", "/creators", "/creators/unlocked", "/creators/dashboard", "/lists", f"/requests/rq_{cid}/list"):
        r = http.get(path, headers=as_("cl"))
        assert r.status_code == 200, path
        assert email not in r.text and phone not in r.text and phone.replace("+91 ", "") not in r.text, path
    d = http.get(f"/creators/{cid}", headers=as_("cl")).json()
    assert d["creator"]["contacts"] == ["email", "phone"] and d["page"]["bio"] == "Sarees. •••• or ••••"


def test_one_value_at_a_time_and_each_is_logged(paid):
    cid, email, phone = paid
    r = reveal(cid)
    assert r.json() == {"value": email, "manager": None} and phone not in r.text
    assert reveal(cid, "phone").json()["value"] == phone
    assert reveal(cid, "both").status_code == 422
    with SessionLocal() as db:
        rows = [e for e in db.scalars(select(AuditEvent).where(AuditEvent.action == "Contacts decrypted", AuditEvent.actor_id == "cl").order_by(AuditEvent.id)) if e.meta["creators"] == [cid]]
    assert [e.meta["fields"] for e in rows] == [["email"], ["phone"]] and all(e.at for e in rows)
    assert email not in str([(e.detail, e.meta) for e in rows])


def test_only_after_an_unlock(paid):
    cid, email, _ = entry(status="live")
    r = reveal(cid)
    assert r.status_code == 403 and email not in r.text
    assert reveal("nobody").status_code == 403
    assert reveal(paid[0], uid="an1").status_code == 403


def test_missing_contact_and_hourly_limit(paid, monkeypatch):
    cid, *_ = paid
    with SessionLocal() as db:
        db.get(Creator, cid).status = "changes"  # The database deletes contacts only from an open entry.
        db.flush()
        db.delete(db.scalar(select(ContactItem).where(ContactItem.creator_id == cid, ContactItem.type == "phone")))
        db.commit()
        used = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.actor_id == "cl", AuditEvent.action == "Contacts decrypted"))
    assert reveal(cid, "phone").status_code == 404
    monkeypatch.setattr(creators, "REVEALS_PER_HOUR", used + 1)
    assert reveal(cid).status_code == 200
    assert reveal(cid).status_code == 429


@pytest.mark.parametrize("text, shown", [
    ("Sarees in Pune with @brand.co, 12,500 orders", "Sarees in Pune with @brand.co, 12,500 orders"),
    ("me (at) mail (dot) example", "••••"),
    ("𝗺𝗲@mail.example now", "•••• now"),
    ("wa.me/919876543210 / 098765 43210 / +1 415 555 0100", "•••• / •••• / ••••"),
])
def test_bios_hide_contacts(text, shown):
    assert public_contacts.hide(text) == shown


def test_own_mobile_number_is_saved_for_the_watermark(monkeypatch):
    monkeypatch.setattr(auth, "_verify", lambda token: {"uid": token[4:], "dev": True})  # A normal sign-in carries no number.
    save = lambda phone: http.patch("/account", json={"company": "Brand", "phone": phone}, headers=as_("cl"))  # noqa: E731
    assert save("12345").status_code == 422
    assert save("098765 43210").status_code == 204
    assert http.get("/me", headers=as_("cl")).json()["phone"] == "+919876543210"
    with SessionLocal() as db:
        assert db.get(Profile, "cl").phone == "+919876543210"
