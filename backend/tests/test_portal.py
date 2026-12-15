"""The analyst portal's "Must be true" list, checked against raw API responses and the database itself."""

import json
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import DBAPIError

from app.db import SessionLocal, set_rls
from app.main import app
from app.models import Analyst, AuditEvent, Client, ContactItem, Creator, Profile, Settings

EMAIL, PHONE = "riddhi.drapes@gmail.com", "+91 98765 43210"
SETTINGS = {
    "plans": [{"name": "Starter", "price": 1, "credits": 10}], "flagPerHour": 30, "blockPerHour": 50, "reverifyDays": 90,
    "permissions": {"Add creators": {"analyst": True}, "Approve entries and lists": {"admin": True}, "Unlock creators": {"client": True}, "Search creators": {"client": True}},
    "niches": ["Fashion", "Food"], "limits": {"duplicateChecksPerDay": 5, "submissionsPerDay": 50, "statsLookupsPerDay": 50},
}


@pytest.fixture(scope="module", autouse=True)
def people():
    with SessionLocal() as db:
        db.merge(Settings(id=1, data=SETTINGS))
        db.merge(Client(id="CL-T", company="Brand", credits=10))
        for uid, role, name in [("an1", "analyst", "Asha"), ("an2", "analyst", "Ravi"), ("adm", "admin", "Owner"), ("cl", "client", "Brand")]:
            db.merge(Profile(uid=uid, email=f"{uid}@t.example", name=name, role=role, client_id="CL-T" if role == "client" else None))
        db.merge(Analyst(id="AN-1", name="Asha", email="an1@t.example", status="active"))
        db.merge(Analyst(id="AN-2", name="Ravi", email="an2@t.example", status="active"))
        db.commit()


http = TestClient(app)


def all_routes() -> list[tuple[str, str]]:
    """(METHOD, path) for every route, read from the OpenAPI schema so nested routers are included."""
    return [(m.upper(), path) for path, ops in app.openapi()["paths"].items() for m in ops]


def as_(uid):
    return {"Authorization": f"Bearer dev:{uid}"}


def new_entry(uid="an1", handle=None, email=EMAIL, phone=PHONE, submit=True) -> str:
    handle = handle or f"c_{uuid.uuid4().hex[:8]}"
    body = {
        "instagramUrl": f"https://www.instagram.com/{handle}/", "name": "Riddhi", "niches": ["Fashion"], "city": "Pune",
        "contacts": {"email": {"value": email, "source": "creator"}, "phone": {"value": phone, "source": "creator"}},
        "consent": {"given": True, "date": "2026-12-15", "method": "Instagram DM"},
    }
    r = http.post("/analyst/entries", json=body, headers=as_(uid))
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    if submit:
        r = http.post(f"/analyst/entries/{cid}/submit", headers=as_(uid))
        assert r.status_code == 204, r.text
    return cid


def approve(cid):
    assert http.post(f"/admin/entries/{cid}/review", json={"decision": "approve"}, headers=as_("adm")).status_code == 204


def unique_contacts():
    n = uuid.uuid4().int % 10**9
    return f"x{n}@mail.example", f"9{n:09d}"


# 1. An analyst cannot read any creator they did not create.
def test_analyst_reads_only_own_creators():
    email, phone = unique_contacts()
    theirs = new_entry("an2", email=email, phone=phone)
    assert http.get(f"/analyst/entries/{theirs}", headers=as_("an1")).status_code == 404
    assert theirs not in {e["id"] for e in http.get("/analyst/entries", headers=as_("an1")).json()}
    assert http.put(f"/analyst/entries/{theirs}", json={"city": "X"}, headers=as_("an1")).status_code == 404
    # And in Postgres itself: with the analyst's identity set, other rows don't exist.
    with SessionLocal() as db:
        set_rls(db, "analyst", "an1")
        assert db.get(Creator, theirs) is None
        assert db.scalar(select(func.count()).select_from(ContactItem).where(ContactItem.creator_id == theirs)) == 0
        assert db.scalar(select(func.count()).select_from(Creator).where(Creator.created_by != "an1")) == 0


def test_app_database_role_cannot_bypass_rls():
    with SessionLocal() as db:
        assert db.execute(text("select rolsuper or rolbypassrls from pg_roles where rolname = current_user")).scalar() is False


# 2. An analyst never receives a full contact value after submission (raw responses, not the UI).
def test_no_full_contact_after_submit():
    email, phone = unique_contacts()
    cid = new_entry(email=email, phone=phone, submit=False)
    draft = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).text
    assert email in draft  # While drafting, the analyst sees what they typed.
    assert http.post(f"/analyst/entries/{cid}/submit", headers=as_("an1")).status_code == 204
    for path in [f"/analyst/entries/{cid}", "/analyst/entries", "/analyst/dashboard", "/analyst/corrections"]:
        raw = http.get(path, headers=as_("an1")).text
        assert email not in raw and phone[-10:] not in raw and phone not in raw, path
    raw = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).text
    assert "•••" in raw
    # A proposed contact correction is never echoed back either.
    new_email = f"new{email}"
    assert http.post(f"/analyst/entries/{cid}/corrections", json={"field": "contacts.email", "value": new_email, "reason": "Updated by creator"}, headers=as_("an1")).status_code == 204
    assert new_email not in http.get("/analyst/corrections", headers=as_("an1")).text
    assert new_email not in http.get(f"/analyst/entries/{cid}", headers=as_("an1")).text


# 3. No API route or database permission allows deleting a creator.
def test_no_delete_anywhere():
    routes = all_routes()
    assert len(routes) > 40
    # Taking a creator off a brand's own shortlist deletes the list item, not the creator.
    deletes = [p for m, p in routes if m == "DELETE" and p != "/lists/{list_id}/creators/{creator_id}"]
    assert not [p for p in deletes if "creator" in p or "entries" in p or "/admin" in p or "/analyst" in p], deletes
    cid = new_entry(*[], **dict(zip(("email", "phone"), unique_contacts())))
    with SessionLocal() as db:
        with pytest.raises(DBAPIError, match="not allowed"):
            db.execute(delete(Creator).where(Creator.id == cid))
        db.rollback()
        with pytest.raises(DBAPIError):
            db.execute(delete(ContactItem).where(ContactItem.creator_id == cid))  # submitted: contacts are kept
        db.rollback()
        with pytest.raises(DBAPIError):
            db.execute(text("TRUNCATE creators CASCADE"))
        db.rollback()


# 4. A creator is not visible on the main site until an admin approves it.
def test_not_listed_until_approved():
    cid = new_entry(**dict(zip(("email", "phone"), unique_contacts())))
    listed = lambda: cid in {c["id"] for c in http.get("/creators", params={"pageSize": 100, "sort": "newest"}, headers=as_("cl")).json()["items"]}  # noqa: E731
    assert not listed()
    assert http.get(f"/creators/{cid}", headers=as_("cl")).status_code == 404
    approve(cid)
    assert listed()


# 5. A live creator changes only through an admin edit or an approved correction.
def test_live_changes_only_via_admin_or_correction():
    cid = new_entry(**dict(zip(("email", "phone"), unique_contacts())))
    approve(cid)
    assert http.put(f"/analyst/entries/{cid}", json={"city": "Goa"}, headers=as_("an1")).status_code == 409
    assert http.post(f"/analyst/entries/{cid}/corrections", json={"field": "city", "value": "Goa", "reason": "Moved"}, headers=as_("an1")).status_code == 204
    with SessionLocal() as db:
        assert db.get(Creator, cid).city == "Pune"
    queue = http.get("/admin/corrections", headers=as_("adm")).json()
    req = next(c for c in queue if c["creatorId"] == cid)
    assert req["current"] == "Pune" and req["value"] == "Goa"
    assert http.post(f"/admin/corrections/{req['id']}/review", json={"approve": True}, headers=as_("adm")).status_code == 204
    with SessionLocal() as db:
        assert db.get(Creator, cid).city == "Goa"
    assert http.patch(f"/admin/creators/{cid}", json={"city": "Mumbai"}, headers=as_("adm")).status_code == 204
    with SessionLocal() as db:
        assert db.get(Creator, cid).city == "Mumbai"


# 6. The duplicate check never returns any detail of the existing record.
def test_duplicate_check_reveals_nothing():
    email, phone = unique_contacts()
    handle = f"dup_{uuid.uuid4().hex[:6]}"
    new_entry("an2", handle=handle, email=email, phone=phone)
    for probe in [{"handle": f"instagram.com/{handle}"}, {"email": email.upper()}, {"phone": f"0{phone}"}]:
        r = http.post("/analyst/check", json=probe, headers=as_("an1"))
        assert r.json() == {"duplicate": True, "message": "Already in database — do not add."}, probe
    assert http.post("/analyst/check", json={"email": "nobody@else.example"}, headers=as_("an1")).json() == {"duplicate": False, "message": ""}
    # Submitting a second copy is blocked with the same fixed message.
    r = http.post("/analyst/entries", json={"instagramUrl": f"https://instagram.com/x{handle}", "contacts": {"phone": {"value": phone}}}, headers=as_("an1"))
    cid = r.json()["id"]
    http.put(f"/analyst/entries/{cid}", json={"niches": ["Food"], "city": "Pune", "consent": {"given": True}}, headers=as_("an1"))
    r = http.post(f"/analyst/entries/{cid}/submit", headers=as_("an1"))
    assert r.status_code == 422 and "Already in database" in r.text and handle not in r.text


def test_duplicate_check_is_rate_limited():
    for _ in range(10):
        r = http.post("/analyst/check", json={"email": "a@b.example"}, headers=as_("an2"))
    assert r.status_code == 429
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Alert: Daily limit reached")) >= 1


# 7. A suspended analyst's open sessions stop working immediately.
def test_suspension_is_immediate():
    with SessionLocal() as db:
        db.merge(Profile(uid="an3", email="an3@t.example", name="Temp", role="analyst"))
        db.merge(Analyst(id="AN-3", name="Temp", email="an3@t.example", status="active"))
        db.commit()
    assert http.get("/analyst/entries", headers=as_("an3")).status_code == 200
    assert http.post("/admin/analysts/AN-3/suspend", json={"suspended": True}, headers=as_("adm")).status_code == 204
    assert http.get("/analyst/entries", headers=as_("an3")).status_code == 403


# 8. Every contact decrypt by an admin creates an audit log entry.
def test_every_reveal_is_logged():
    email, phone = unique_contacts()
    cid = new_entry(email=email, phone=phone)
    count = lambda: SessionLocal().scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Contacts decrypted", AuditEvent.role == "admin"))  # noqa: E731
    before = count()
    queue = http.get("/admin/entries", headers=as_("adm")).text
    assert email not in queue  # The queue itself is masked.
    for _ in range(2):
        r = http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm"))
        assert r.json()["contacts"]["email"] == email
    assert count() == before + 2


# 9. Analysts cannot reach any admin route: 403, and the attempt is logged.
def test_admin_routes_refuse_analysts():
    routes = [(m, p.replace("{", "").replace("}", "")) for m, p in all_routes() if p.startswith("/admin")]
    assert len(routes) > 20
    with SessionLocal() as db:
        before = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Permission denied", AuditEvent.actor_id == "an1"))
    for method, path in routes:
        r = http.request(method, path, headers=as_("an1"), json={})
        assert r.status_code == 403, (method, path, r.status_code)
    with SessionLocal() as db:
        after = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.action == "Permission denied", AuditEvent.actor_id == "an1"))
    assert after - before == len(routes)


def test_submit_blocks_missing_and_invalid():
    r = http.post("/analyst/entries", json={"instagramUrl": "https://instagram.com/someone_new_1"}, headers=as_("an1"))
    cid = r.json()["id"]
    r = http.post(f"/analyst/entries/{cid}/submit", headers=as_("an1"))
    assert r.status_code == 422 and "niche" in r.text and "contact" in r.text and "agreed" in r.text
    assert http.put(f"/analyst/entries/{cid}", json={"contacts": {"phone": {"value": "12345"}}}, headers=as_("an1")).status_code == 422
    assert http.put(f"/analyst/entries/{cid}", json={"contacts": {"email": {"value": "not-an-email"}}}, headers=as_("an1")).status_code == 422
    assert http.post("/analyst/entries", json={"instagramUrl": "https://example.com/x"}, headers=as_("an1")).status_code == 422


def test_send_back_then_resubmit_records_history():
    cid = new_entry(**dict(zip(("email", "phone"), unique_contacts())))
    assert http.post(f"/admin/entries/{cid}/open", headers=as_("adm")).status_code == 204
    r = http.post(f"/admin/entries/{cid}/review", json={"decision": "changes", "fieldComments": {"city": "Which city exactly?"}}, headers=as_("adm"))
    assert r.status_code == 204
    entry = http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()
    assert entry["status"] == "changes" and entry["fieldComments"] == {"city": "Which city exactly?"}
    assert http.put(f"/analyst/entries/{cid}", json={"city": "Pune West"}, headers=as_("an1")).status_code == 204
    assert http.post(f"/analyst/entries/{cid}/submit", headers=as_("an1")).status_code == 204
    steps = [(h["from"], h["to"]) for h in http.get(f"/analyst/entries/{cid}", headers=as_("an1")).json()["history"]]
    assert steps == [(None, "draft"), ("draft", "pending"), ("pending", "review"), ("review", "changes"), ("changes", "pending")]
    assert http.post(f"/admin/entries/{cid}/review", json={"decision": "reject"}, headers=as_("adm")).status_code == 422  # reason required


def test_lead_claim_locks_handle_for_others():
    handle = f"lead_{uuid.uuid4().hex[:6]}"
    assert http.post("/analyst/leads", json={"handle": handle}, headers=as_("an1")).status_code == 200
    r = http.post("/analyst/leads", json={"handle": handle}, headers=as_("an2"))
    assert r.status_code == 409 and r.json()["detail"] == "Claimed by another analyst."
    assert http.post("/analyst/entries", json={"instagramUrl": f"instagram.com/{handle}"}, headers=as_("an2")).status_code == 409


def test_stored_contacts_are_ciphertext():
    email, phone = unique_contacts()
    cid = new_entry(email=email, phone=phone)
    with SessionLocal() as db:
        rows = db.execute(text("select value_encrypted, value_masked from contact_items where creator_id = :c"), {"c": cid}).all()
    dump = json.dumps([list(r) for r in rows])
    assert rows and email not in dump and phone[-10:] not in dump


def test_masked_value_never_overwrites_a_contact():
    email, phone = unique_contacts()
    cid = new_entry(email=email, phone=phone)
    masked = http.get("/admin/entries", headers=as_("adm")).json()
    m = next(e for e in masked if e["id"] == cid)["contacts"]["phone"]
    assert http.patch(f"/admin/creators/{cid}", json={"phone": m}, headers=as_("adm")).status_code == 422
    assert http.post(f"/admin/creators/{cid}/contacts/reveal", headers=as_("adm")).json()["contacts"]["phone"] == phone
