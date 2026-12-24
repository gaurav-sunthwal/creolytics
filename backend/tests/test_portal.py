"""Access rules that hold for every portal, checked against raw API responses and the database itself."""

import json
import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import DBAPIError

from app.contacts import put
from app.db import SessionLocal, set_rls
from app.main import app
from app.models import Analyst, AuditEvent, Client, ContactItem, Creator, Profile, Settings

SETTINGS = {
    "plans": [{"name": "Basic", "price": 0, "credits": 10}], "flagPerHour": 30, "blockPerHour": 50, "reverifyDays": 90,
    "permissions": {"Add creators": {"analyst": True}, "Approve entries and lists": {"admin": True}, "Unlock creators": {"client": True}, "Search creators": {"client": True}},
}


@pytest.fixture(scope="module", autouse=True)
def people():
    with SessionLocal() as db:
        db.merge(Settings(id=1, data=SETTINGS))
        db.merge(Client(id="CL-T", company="Brand", credits=10))
        for uid, role, name in [("an1", "analyst", "Asha"), ("an2", "analyst", "Ravi"), ("adm", "admin", "Owner"), ("cl", "client", "Brand")]:
            db.merge(Profile(uid=uid, email=f"{uid}@t.example", name=name, role=role, phone="+919000000000", client_id="CL-T" if role == "client" else None))
        db.merge(Analyst(id="AN-1", name="Asha", email="an1@t.example", status="active"))
        db.merge(Analyst(id="AN-2", name="Ravi", email="an2@t.example", status="active"))
        db.commit()


http = TestClient(app)


def all_routes() -> list[tuple[str, str]]:
    """(METHOD, path) for every route, read from the OpenAPI schema so nested routers are included."""
    return [(m.upper(), path) for path, ops in app.openapi()["paths"].items() for m in ops]


def as_(uid):
    return {"Authorization": f"Bearer dev:{uid}"}


def unique_contacts():
    n = uuid.uuid4().int % 10**9
    return f"x{n}@mail.example", f"+91 9{n:09d}"


def entry(uid="an1", status="pending"):
    """A creator with contacts, put straight into the database. Returns (id, email, phone)."""
    email, phone = unique_contacts()
    cid = f"t_{uuid.uuid4().hex[:8]}"
    with SessionLocal() as db:
        db.add(Creator(id=cid, handle=cid, name="Riddhi", category="Fashion", city="Pune", verified_by="Asha", created_by=uid, status=status, last_verified_at=datetime.now(timezone.utc)))
        db.flush()
        put(db, cid, "email", email, "creator", uid)
        put(db, cid, "phone", phone, "creator", uid)
        db.commit()
    return cid, email, phone


# Postgres itself hides other analysts' rows, whatever the routes do.
def test_database_shows_an_analyst_only_their_own():
    theirs, *_ = entry("an2")
    with SessionLocal() as db:
        set_rls(db, "analyst", "an1")
        assert db.get(Creator, theirs) is None
        assert db.scalar(select(func.count()).select_from(ContactItem).where(ContactItem.creator_id == theirs)) == 0
        assert db.scalar(select(func.count()).select_from(Creator).where(Creator.created_by != "an1")) == 0


def test_app_database_role_cannot_bypass_rls():
    with SessionLocal() as db:
        assert db.execute(text("select rolsuper or rolbypassrls from pg_roles where rolname = current_user")).scalar() is False


# 7. No API route or database permission allows deleting a creator.
def test_no_delete_anywhere():
    routes = all_routes()
    assert len(routes) > 40
    # Taking a creator off a brand's own shortlist deletes the list item, not the creator.
    deletes = [p for m, p in routes if m == "DELETE" and p != "/lists/{list_id}/creators/{creator_id}"]
    deletes.remove("/creator/account")  # A creator leaving: their login goes, their record is archived (test_creator_portal.py).
    deletes.remove("/creator/platform")  # The same for one platform, to connect another: the record is archived, not deleted.
    assert not [p for p in deletes if "creator" in p or "entries" in p or "/admin" in p or "/analyst" in p], deletes
    cid, *_ = entry()
    with SessionLocal() as db:
        with pytest.raises(DBAPIError, match="not allowed"):
            db.execute(delete(Creator).where(Creator.id == cid))
        db.rollback()
        with pytest.raises(DBAPIError):
            db.execute(delete(ContactItem).where(ContactItem.creator_id == cid))
        db.rollback()
        with pytest.raises(DBAPIError):
            db.execute(text("TRUNCATE creators CASCADE"))
        db.rollback()


def test_not_listed_until_approved():
    cid, *_ = entry()
    listed = lambda: cid in {c["id"] for c in http.get("/creators", params={"pageSize": 100, "sort": "newest"}, headers=as_("cl")).json()["items"]}  # noqa: E731
    assert not listed() and http.get(f"/creators/{cid}", headers=as_("cl")).status_code == 404
    review = lambda **body: http.post(f"/admin/entries/{cid}/review", json=body, headers=as_("adm")).status_code  # noqa: E731
    assert review(decision="reject") == 422  # A reason is required.
    assert review(decision="approve") == 204 and listed()
    assert review(decision="approve") == 409  # Already decided.
    assert http.get("/creators/categories", headers=as_("cl")).json().count("Fashion") == 1
    assert http.post(f"/creators/{cid}/unlock", headers=as_("cl")).status_code == 200


def test_suspension_is_immediate():
    with SessionLocal() as db:
        db.merge(Profile(uid="an3", email="an3@t.example", name="Temp", role="analyst"))
        db.merge(Analyst(id="AN-3", name="Temp", email="an3@t.example", status="active"))
        db.commit()
    board = lambda: http.get("/analyst/board?platform=instagram", headers=as_("an3")).status_code  # noqa: E731
    assert board() == 200
    assert http.post("/admin/analysts/AN-3/suspend", json={"suspended": True}, headers=as_("adm")).status_code == 204
    assert board() == 403


def test_every_reveal_is_logged():
    cid, email, _ = entry()
    count = lambda: SessionLocal().scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Contacts decrypted", AuditEvent.role == "admin"))  # noqa: E731
    before = count()
    assert email not in http.get("/admin/entries", headers=as_("adm")).text  # The queue itself is masked.
    for _ in range(2):
        assert http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json()["contacts"]["email"] == email
    assert count() == before + 2


def test_admin_routes_refuse_analysts():
    routes = [(m, p.replace("{", "").replace("}", "")) for m, p in all_routes() if p.startswith("/admin")]
    assert len(routes) > 20
    denied = lambda: SessionLocal().scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Permission denied", AuditEvent.actor_id == "an1"))  # noqa: E731
    before = denied()
    for method, path in routes:
        r = http.request(method, path, headers=as_("an1"), json={})
        assert r.status_code == 403, (method, path, r.status_code)
    assert denied() - before == len(routes)


def test_stored_contacts_are_ciphertext():
    cid, email, phone = entry()
    with SessionLocal() as db:
        rows = db.execute(text("select value_encrypted, value_masked from contact_items where creator_id = :c"), {"c": cid}).all()
    dump = json.dumps([list(r) for r in rows])
    assert rows and email not in dump and phone[-10:] not in dump


def test_masked_value_never_overwrites_a_contact():
    cid, _, phone = entry()
    m = next(e for e in http.get("/admin/entries", headers=as_("adm")).json() if e["id"] == cid)["contacts"]["phone"]
    assert http.patch(f"/admin/creators/{cid}", json={"phone": m}, headers=as_("adm")).status_code == 422
    assert http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json()["contacts"]["phone"] == phone


def test_first_requests_together_start_firebase_once(monkeypatch):
    import time
    from concurrent.futures import ThreadPoolExecutor

    from app import auth

    started = []

    def start(_):
        if started:
            raise ValueError("The default Firebase app already exists.")
        time.sleep(0.05)
        started.append(1)
        return object()
    monkeypatch.setattr(auth, "_firebase", None)
    monkeypatch.setattr(auth, "FIREBASE_CREDENTIALS", "{}")
    monkeypatch.setattr(auth.credentials, "Certificate", lambda c: c)
    monkeypatch.setattr(auth.firebase_admin, "initialize_app", start)
    monkeypatch.setattr(auth.fb_auth, "verify_id_token", lambda token, app: {"uid": token})
    with ThreadPoolExecutor(6) as pool:
        assert len(list(pool.map(auth._verify, "abcdef"))) == 6


def test_new_brand_starts_with_free_credits():
    me = http.get("/me", headers=as_(f"brand-{uuid.uuid4().hex[:8]}")).json()
    assert me["client"]["credits"] == 10


def test_a_new_client_gives_their_role_once():
    who = as_(f"brand-{uuid.uuid4().hex[:8]}")
    assert http.get("/me", headers=who).json()["client"]["needsSetup"] is True
    assert http.patch("/account", json={"phone": "98765 43210"}, headers=who).status_code == 204  # The number alone keeps the company name.
    save = lambda **changes: http.post("/account/setup", json={"jobRole": " Agency ", "type": "Agency", **changes}, headers=who).status_code  # noqa: E731
    for bad in ({"phone": "12345"}, {"jobRole": " "}, {"jobRole": "x" * 61}, {"type": "Admin"}):
        assert save(**bad) == 422, bad
    before = http.get("/me", headers=who).json()["client"]
    assert before["needsSetup"] is True and before["company"]  # Nothing was half saved.
    assert save() == 204
    assert http.get("/me", headers=who).json()["client"] == {**before, "jobRole": "Agency", "type": "Agency", "needsSetup": False}
    assert save(jobRole="Someone else") == 204  # A repeat changes nothing.
    assert http.get("/me", headers=who).json()["client"]["jobRole"] == "Agency"


def test_google_sign_up_needs_a_phone_number(monkeypatch):
    from app import auth

    monkeypatch.setattr(auth, "_verify", lambda token: {"uid": token, "email": f"{token}@t.example", "email_verified": True, "name": "Meera"})
    who = {"Authorization": f"Bearer google-{uuid.uuid4().hex[:8]}"}
    assert http.get("/me", headers=who).json()["phone"] is None
    save = lambda **phone: http.post("/account/setup", json={"jobRole": "Marketing", "type": "Brand", **phone}, headers=who).status_code  # noqa: E731
    assert save() == 422
    assert save(phone="98765 43210") == 204
    me = http.get("/me", headers=who).json()
    assert (me["phone"], me["client"]["needsSetup"]) == ("+919876543210", False)


def test_a_client_from_before_the_set_up_steps_is_not_asked():
    assert http.get("/me", headers=as_("cl")).json()["client"]["needsSetup"] is False
