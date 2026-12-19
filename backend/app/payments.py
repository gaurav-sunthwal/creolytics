"""Razorpay. The amount always comes from our own settings, never the browser, and credits are added only by `settle`.

Two paths reach `settle`: the browser right after checkout, and Razorpay's webhook (which also covers a closed tab).
Both hold a lock on the order row, so whichever comes second finds it paid and changes nothing.
"""

import hashlib
import hmac
import logging

import httpx
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.config import RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
from app.models import Client, Order
from app.views import alert, audit

API = "https://api.razorpay.com/v1"
_log = logging.getLogger("uvicorn.error")


def ready() -> bool:
    return bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET)


def _matches(secret: str, message: bytes, signature: str) -> bool:
    expected = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())  # Constant time, and bytes so odd input can't raise.


def payment_signed(order_id: str, payment_id: str, signature: str) -> bool:
    """Checkout's signature: proves Razorpay issued this payment id for this order."""
    return _matches(RAZORPAY_KEY_SECRET, f"{order_id}|{payment_id}".encode(), signature)


def webhook_signed(body: bytes, signature: str) -> bool:
    """Must be checked on the raw bytes: parsed and re-encoded JSON would not match."""
    return _matches(RAZORPAY_WEBHOOK_SECRET, body, signature)


def call(method: str, path: str, json: dict | None = None) -> dict:
    try:
        r = httpx.request(method, f"{API}{path}", json=json, auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET), timeout=15)
    except httpx.HTTPError as e:
        _log.error("Razorpay %s %s failed: %s", method, path, type(e).__name__)
        raise HTTPException(502, "The payment service didn't answer. Try again in a minute.") from e
    if r.status_code >= 400:
        # Razorpay's error text never holds our keys; it's safe to log.
        _log.error("Razorpay %s %s answered %s: %s", method, path, r.status_code, r.text[:300])
        raise HTTPException(502, "The payment service refused that. Try again, or write to us.")
    return r.json()


def settle(db: Session, payment: dict) -> Order | None:
    """Applies Razorpay's own payment record (fetched from its API or from a signed webhook). Commits.

    Returns the order, or None if the payment isn't for one of ours.
    """
    order = db.get(Order, payment.get("order_id") or "", with_for_update=True, populate_existing=True)
    if not order:
        return None
    if order.status == "paid":
        return order
    if payment.get("amount") != order.amount_paise or payment.get("currency") != "INR":
        # Can't happen with an honest Razorpay record: the order fixes the amount. Never credit it; tell the admin.
        alert(db, "Payment amount mismatch", f"Order {order.id}, payment {payment.get('id')}: {payment.get('amount')} {payment.get('currency')}, expected {order.amount_paise} INR")
        db.commit()
        return order
    status = payment.get("status")
    if status == "authorized":
        # Only if auto-capture is off in the Razorpay dashboard. Uncaptured payments are refunded after a few days.
        try:
            call("POST", f"/payments/{payment['id']}/capture", {"amount": order.amount_paise, "currency": "INR"})
        except HTTPException:
            pass  # Usually Razorpay's auto-capture got there first. Either way, read where it stands now.
        status = call("GET", f"/payments/{payment['id']}").get("status")
    if status == "captured":
        client = db.get(Client, order.client_id, with_for_update=True, populate_existing=True)
        client.credits += order.credits
        if order.plan:
            client.plan = order.plan
        order.status = "paid"
        order.payment_id = payment["id"]
        order.invoice_no = f"INV-{order.id.removeprefix('order_')}"
        audit(db, client.company, "client", "Plan paid", f"{order.item}, {order.payment_id}, ₹{order.amount_paise / 100:,.2f}")
    elif status == "failed":
        order.status = "failed"  # Not final: the person can retry on the same order, and a later capture still settles it.
    db.commit()
    return order
