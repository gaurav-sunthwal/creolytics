"""Razorpay: credits come only from a payment Razorpay confirms, at the price in settings, and only once."""

import hashlib
import hmac
import json
import uuid

import pytest
from fastapi.testclient import TestClient

from app import payments
from app.db import SessionLocal
from app.main import app
from app.models import Client, Order, Profile, Settings
from app.routers import account

KEY, SECRET, HOOK = "rzp_test_x", "key-secret", "hook-secret"
PLANS = [{"name": "Basic", "price": 0, "yearly": None, "credits": 10}, {"name": "Plus", "price": 1999, "yearly": 12_000, "credits": 200}, {"name": "Max", "price": 49_999, "credits": 10_000}]
http = TestClient(app)


@pytest.fixture(autouse=True)
def razorpay(monkeypatch):
    """Fakes Razorpay's API. `paid` holds the payments it would report, by id."""
    for name, value in (("RAZORPAY_KEY_ID", KEY), ("RAZORPAY_KEY_SECRET", SECRET), ("RAZORPAY_WEBHOOK_SECRET", HOOK)):
        monkeypatch.setattr(payments, name, value)
    monkeypatch.setattr(account, "RAZORPAY_KEY_ID", KEY)
    paid: dict[str, dict] = {}

    def call(method, path, json=None):
        if path == "/orders":
            return {"id": f"order_{uuid.uuid4().hex[:14]}", "amount": json["amount"]}
        if path.endswith("/capture"):
            paid[path.split("/")[2]]["status"] = "captured"
            return {}
        return paid[path.removeprefix("/payments/")]

    monkeypatch.setattr(payments, "call", call)
    return paid


@pytest.fixture(scope="module", autouse=True)
def brands():
    with SessionLocal() as db:
        settings = db.get(Settings, 1)
        db.merge(Settings(id=1, data={**(settings.data if settings else {}), "plans": PLANS}))
        for n in ("1", "2"):
            db.merge(Client(id=f"CL-PAY{n}", company=f"Pay {n}", credits=10, plan="Basic"))
            db.merge(Profile(uid=f"pay{n}", email=f"pay{n}@t.example", name="Payer", role="client", phone="+919000000000", client_id=f"CL-PAY{n}"))
        db.commit()


def as_(uid):
    return {"Authorization": f"Bearer dev:{uid}"}


def credits(client_id="CL-PAY1"):
    with SessionLocal() as db:
        c = db.get(Client, client_id)
        return c.credits, c.plan


def checkout(paid, uid="pay1", status="captured", amount=None, yearly=False):
    """Starts a Plus payment and has the fake Razorpay hold a payment for it. Returns (order id, payment id, signature)."""
    r = http.post("/billing/plan", json={"plan": "Plus", "yearly": yearly, "amount": 1}, headers=as_(uid))  # A sent amount is ignored.
    assert r.status_code == 200, r.text
    order = r.json()
    assert order["amount"] == (1_200_000 if yearly else 199_900) and order["keyId"] == KEY and SECRET not in r.text
    pay = f"pay_{uuid.uuid4().hex[:14]}"
    paid[pay] = {"id": pay, "order_id": order["orderId"], "amount": amount or order["amount"], "currency": "INR", "status": status}
    sig = hmac.new(SECRET.encode(), f"{order['orderId']}|{pay}".encode(), hashlib.sha256).hexdigest()
    return order["orderId"], pay, sig


def hook(event, payment, secret=HOOK):
    body = json.dumps({"event": event, "payload": {"payment": {"entity": payment}}}).encode()
    sig = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return http.post("/webhooks/razorpay", content=body, headers={"x-razorpay-signature": sig, "content-type": "application/json"})


def test_paid_once_from_browser_and_webhook(razorpay):
    before, _ = credits()
    order, pay, sig = checkout(razorpay)
    r = http.post("/billing/verify", json={"orderId": order, "paymentId": pay, "signature": sig}, headers=as_("pay1"))
    assert r.status_code == 200, r.text
    assert credits() == (before + 200, "Plus")
    # The browser again, and the webhook twice (Razorpay retries): nothing more.
    http.post("/billing/verify", json={"orderId": order, "paymentId": pay, "signature": sig}, headers=as_("pay1"))
    assert hook("payment.captured", razorpay[pay]).status_code == 200
    assert hook("order.paid", razorpay[pay]).status_code == 200
    assert credits()[0] == before + 200
    with SessionLocal() as db:
        o = db.get(Order, order)
        assert (o.status, o.payment_id, o.invoice_no) == ("paid", pay, f"INV-{order.removeprefix('order_')}")
    invoices = http.get("/billing", headers=as_("pay1")).json()["invoices"]
    assert any(i["amount"] == 1999 and i["item"] == "Plus plan, 1 month, 200 credits" for i in invoices)


def test_a_year_is_paid_once_with_all_its_credits(razorpay):
    before, _ = credits()
    _, pay, _ = checkout(razorpay, yearly=True)
    for _ in range(2):  # Razorpay retries.
        assert hook("payment.captured", razorpay[pay]).status_code == 200
    assert credits() == (before + 2400, "Plus")
    assert any(i["amount"] == 12_000 and i["item"] == "Plus plan, 1 year, 2,400 credits" for i in http.get("/billing", headers=as_("pay1")).json()["invoices"])
    for plan in ("Basic", "Max", "Gold"):  # Free, no yearly price set, unknown.
        assert http.post("/billing/plan", json={"plan": plan, "yearly": True}, headers=as_("pay1")).status_code == 422


def test_webhook_alone_settles_a_closed_tab(razorpay):
    before, _ = credits()
    _, pay, _ = checkout(razorpay)
    assert hook("payment.captured", razorpay[pay]).status_code == 200
    assert credits()[0] == before + 200


def test_refused(razorpay):
    before = credits()
    order, pay, sig = checkout(razorpay)
    bad = [
        ({"orderId": order, "paymentId": pay, "signature": "0" * 64}, "pay1"),  # forged signature
        ({"orderId": order, "paymentId": pay, "signature": "é" * 64}, "pay1"),  # junk mustn't crash the check
        ({"orderId": order, "paymentId": pay, "signature": sig}, "pay2"),  # someone else's order
    ]
    for body, uid in bad:
        assert http.post("/billing/verify", json=body, headers=as_(uid)).status_code == 400
    assert hook("payment.captured", razorpay[pay], secret="wrong").status_code == 400
    assert http.post("/webhooks/razorpay", content=b"{}").status_code == 400
    assert http.post("/billing/plan", json={"plan": "Basic"}, headers=as_("pay1")).status_code == 422
    assert http.post("/billing/plan", json={"plan": "Plus"}).status_code == 401
    assert credits() == before and credits("CL-PAY2")[0] == 10


def test_wrong_amount_is_never_credited(razorpay):
    before = credits()
    order, pay, sig = checkout(razorpay, amount=100)
    assert hook("payment.captured", razorpay[pay]).status_code == 200
    assert http.post("/billing/verify", json={"orderId": order, "paymentId": pay, "signature": sig}, headers=as_("pay1")).status_code == 409
    assert credits() == before


def test_failed_then_retried(razorpay):
    before, _ = credits()
    order, pay, sig = checkout(razorpay, status="failed")
    hook("payment.failed", razorpay[pay])
    with SessionLocal() as db:
        assert db.get(Order, order).status == "failed"
    assert credits()[0] == before
    # Same order, second attempt, left uncaptured (auto-capture off): we capture it.
    retry = f"pay_{uuid.uuid4().hex[:14]}"
    razorpay[retry] = {**razorpay[pay], "id": retry, "status": "authorized"}
    assert hook("payment.authorized", razorpay[retry]).status_code == 200
    assert credits()[0] == before + 200


def test_closed_without_keys(monkeypatch):
    monkeypatch.setattr(payments, "RAZORPAY_WEBHOOK_SECRET", "")
    assert http.post("/billing/plan", json={"plan": "Plus"}, headers=as_("pay1")).status_code == 503
