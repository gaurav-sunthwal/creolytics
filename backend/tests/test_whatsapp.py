"""WhatsApp alerts: who gets one, what it may say, and what happens when Meta refuses. Meta is faked."""

from datetime import datetime, timedelta, timezone

import httpx
import pytest
from sqlalchemy import select, update

from app import whatsapp
from app.db import SessionLocal
from app.models import AuditEvent, Campaign, Deal, Profile, WhatsappAlert
from tests.test_creator_portal import SOON, call, campaign, joined, no_waiting, outside, people  # noqa: F401


def close_campaigns():
    """A brand can have 20 open, and the tests share one."""
    with SessionLocal() as db:
        db.execute(update(Campaign).values(status="closed"))
        db.commit()


@pytest.fixture(autouse=True)
def meta(monkeypatch):
    """Everything sent, as (number, template, values, link end). `reply` is what Meta answers."""
    class Meta:
        sent, reply = [], (200, {"messages": [{"id": "wamid.1"}]})
    Meta.sent = []

    def post(url, json, headers, timeout):
        t = json["template"]
        body, button = t["components"]
        Meta.sent.append((json["to"], t["name"], [p["text"] for p in body["parameters"]], button["parameters"][0]["text"]))
        return httpx.Response(Meta.reply[0], json=Meta.reply[1])

    class Now:
        submit = staticmethod(lambda f: f())
    close_campaigns()
    monkeypatch.setattr(whatsapp, "WHATSAPP_TOKEN", "t")
    monkeypatch.setattr(whatsapp, "WHATSAPP_PHONE_ID", "1")
    monkeypatch.setattr(whatsapp, "_pool", Now)
    monkeypatch.setattr(whatsapp.httpx, "post", post)
    yield Meta
    close_campaigns()
    with SessionLocal() as db:  # Other tests' creators mustn't hear about these campaigns.
        db.execute(update(Profile).values(whatsapp=None))
        db.execute(update(WhatsappAlert).where(WhatsappAlert.status == "queued").values(status="skipped"))
        db.commit()


def on(uid, phone="9876543210"):
    call("PUT", "/notifications/whatsapp", uid, 204, phone=phone)


def away(deal, side):
    """They last opened the chat an hour ago, before any alert."""
    with SessionLocal() as db:
        setattr(db.get(Deal, deal), f"{side}_seen_at", datetime.now(timezone.utc) - timedelta(hours=1))
        db.commit()


def test_turning_it_on_and_off(monkeypatch, outside):  # noqa: F811
    assert call("GET", "/notifications/whatsapp", "cl")["phone"] is None
    call("PUT", "/notifications/whatsapp", "cl", 422, phone="12345")
    on("cl", "+91 98765 43210")
    assert call("GET", "/notifications/whatsapp", "cl")["phone"] == "+919876543210"
    on("cl", "")
    assert call("GET", "/notifications/whatsapp", "cl")["phone"] is None
    call("PUT", "/notifications/whatsapp", "an1", 403, phone="9876543210")
    monkeypatch.setattr(whatsapp, "WHATSAPP_TOKEN", "")
    assert not call("GET", "/notifications/whatsapp", "cl")["ready"]
    call("PUT", "/notifications/whatsapp", "cl", 503, phone="9876543210")


def test_both_sides_hear_about_a_deal(meta, outside):  # noqa: F811
    uid, cid, h = joined(outside)
    c = campaign()["id"]
    d = call("POST", f"/creator/campaigns/{c}/apply", uid, price=25000, note="Secret words")["id"]
    assert meta.sent == []  # Nobody turned alerts on.
    on("cl", "9000000001"), on(uid, "9000000002")
    call("POST", f"/deals/{d}", "cl", 204, action="counter", price=18000)
    assert meta.sent.pop() == ("+919000000002", "creator_deal_update", ["Diwali sarees", "Brand", "Offered ₹18,000"], d)
    call("POST", f"/deals/{d}", uid, 204, action="accept")
    assert meta.sent.pop() == ("+919000000001", "brand_deal_update", ["Diwali sarees", "Riddhi Shah", "Accepted ₹18,000"], d)
    # An application from someone they haven't unlocked keeps the name hidden, and what was typed is never sent.
    uid2, _, _ = joined(outside)
    d2 = call("POST", f"/creator/campaigns/{c}/apply", uid2, price=9000, note="Secret words")["id"]
    assert meta.sent == [("+919000000001", "brand_deal_update", ["Diwali sarees", "Riddhi S.", "Applied for ₹9,000"], d2)]


def test_a_run_of_messages_is_one_alert(meta, outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    d = call("POST", f"/campaigns/{campaign(status='private')['id']}/offers", "cl", creatorId=cid, price=5000)["id"]
    on(uid)
    say = lambda: call("POST", "/deals/" + d, "cl", 204, action="message", text="Hello")  # noqa: E731
    say(), say()
    assert [m[2][2] for m in meta.sent] == ["New message"]
    call("GET", f"/creator/inbox/{d}", uid)
    say()
    assert len(meta.sent) == 1  # They have the chat open.
    away(d, "creator")
    with SessionLocal() as db:
        db.execute(update(WhatsappAlert).where(WhatsappAlert.ref == d).values(at=datetime.now(timezone.utc) - timedelta(hours=2)))
        db.commit()
    say()
    assert len(meta.sent) == 2
    call("POST", "/deals/" + d, "cl", 204, action="report", text="Rude")  # Goes to our team only.
    assert len(meta.sent) == 2


def test_a_new_campaign_reaches_creators_it_fits_once(meta, outside):  # noqa: F811
    uid, _, _ = joined(outside)
    on(uid)
    campaign(cities=["Delhi"])
    private = campaign(status="private")
    assert meta.sent == []
    form = dict(title="Holi sarees", brief="One reel showing our new silk sarees.", deliverables={"reel": 1}, pay="paid", budgetMax=30000, applyBy=SOON)
    call("PUT", f"/campaigns/{private['id']}", "cl", **form, status="open")
    [(_, name, values, ref)] = meta.sent
    assert name == "creator_new_campaign" and values[:3] == ["Holi sarees", "Brand", "up to ₹30,000"] and ref == private["id"]
    call("PUT", f"/campaigns/{private['id']}", "cl", **form, status="private")
    call("PUT", f"/campaigns/{private['id']}", "cl", **form, status="open")
    assert len(meta.sent) == 1
    for _ in range(4):
        campaign()
    assert len(meta.sent) == whatsapp.CAMPAIGNS_A_DAY


def test_when_meta_refuses(meta, outside):  # noqa: F811
    uid, cid, _ = joined(outside)
    on(uid)
    state = lambda ref: SessionLocal().scalar(select(WhatsappAlert.status).where(WhatsappAlert.ref == ref))  # noqa: E731
    offer = lambda: call("POST", f"/campaigns/{campaign(status='private')['id']}/offers", "cl", creatorId=cid, price=5000)["id"]  # noqa: E731
    meta.reply = (429, {"error": {"code": 130429, "message": "Slow down"}})
    waiting = offer()  # The offer itself still goes through.
    assert state(waiting) == "queued"
    meta.reply = (401, {"error": {"code": 190, "message": "Token expired"}})
    whatsapp.deliver()
    assert state(waiting) == "failed"
    offer()
    with SessionLocal() as db:
        assert len(list(db.scalars(select(AuditEvent).where(AuditEvent.action == "Alert: WhatsApp alerts are failing")))) == 1
    meta.reply, meta.sent[:] = (503, {}), []
    late = offer()
    assert state(late) == "queued"
    on(uid, "")
    whatsapp.deliver()
    assert state(late) == "skipped" and len(meta.sent) == 1


def test_leaving_forgets_the_number(outside):  # noqa: F811
    uid, _, _ = joined(outside)
    on(uid)
    call("DELETE", "/creator/account", uid, 204)
    with SessionLocal() as db:
        assert db.get(Profile, uid).whatsapp is None
