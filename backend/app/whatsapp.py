"""WhatsApp alerts through Meta's Cloud API: something moved in a deal, a new message, or a new campaign that fits.

An alert is saved in the same transaction as the thing it is about, and a background thread sends it once that commits. So a slow or
broken WhatsApp never slows down or undoes a deal. The words live in templates Meta approves: docs/whatsapp.md.
Only people who turned alerts on (Profile.whatsapp) get them, and what people write to each other never leaves the portal.
"""

import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy import event, func, select
from sqlalchemy.orm import Session

from app.config import WHATSAPP_PHONE_ID, WHATSAPP_TOKEN
from app.db import SessionLocal
from app.deals import OTHER, mismatch, pay_text, rupees
from app.models import AuditEvent, Campaign, Client, Creator, CreatorAccount, Deal, Profile, WhatsappAlert
from app.routers.creators import has_access
from app.rules import mask_name
from app.views import alert

API = "https://graph.facebook.com/v26.0"
TO_BRAND, TO_CREATOR, NEW_CAMPAIGN = "brand_deal_update", "creator_deal_update", "creator_new_campaign"
READING = timedelta(minutes=2)  # Seen this recently: they have the chat open.
CAMPAIGNS_A_DAY = 3  # For one creator. More would get our number blocked, and Meta charges for each.
TRIES = 5
# Meta's error codes. The first can work later; the second are about one person's number, not our setup.
TEMPORARY = {1, 2, 4, 80007, 130429, 131000, 131016, 131056, 131057, 133004}
THEIR_NUMBER = {130403, 131021, 131026, 131049, 131050}
_log = logging.getLogger("uvicorn.error")
_pool = ThreadPoolExecutor(1, "whatsapp")


def ready() -> bool:
    return bool(WHATSAPP_TOKEN and WHATSAPP_PHONE_ID)


# What to send, and to whom -----------------------------------------------------------------------------------------------


def _queue(db: Session, uids: list[str], template: str, ref: str, *params: str) -> None:
    # Meta refuses line breaks and long gaps in a template's values.
    clean = [" ".join(p.split())[:100] for p in params]
    db.add_all(WhatsappAlert(uid=uid, template=template, ref=ref, params=clean) for uid in uids)
    if uids:
        db.info["whatsapp"] = True


def deal_moved(db: Session, d: Deal, side: str, what: str | None) -> None:
    """Tells the other side. `what` is the move, or None for a plain message."""
    if not ready():
        return
    other = OTHER[side]
    q = select(Profile.uid).where(Profile.whatsapp.is_not(None), Profile.status == "active")
    if other == "brand":
        q = q.where(Profile.client_id == d.client_id, Profile.role == "client")
    else:
        q = q.where(Profile.uid.in_(select(CreatorAccount.uid).where(CreatorAccount.creator_id == d.creator_id)))
    if not what:  # One alert for a run of messages, until they open the chat. A move always gets its own.
        seen = getattr(d, f"{other}_seen_at")
        if seen and datetime.now(timezone.utc) - seen < READING:
            return
        told = select(WhatsappAlert.uid).where(WhatsappAlert.ref == d.id, WhatsappAlert.status.in_(("queued", "sent")))
        q = q.where(Profile.uid.not_in(told.where(WhatsappAlert.at > seen) if seen else told))
    if not (uids := list(db.scalars(q))):
        return
    if other == "creator":
        who = db.get(Client, d.client_id).company
    else:
        name = db.get(Creator, d.creator_id).name
        who = name if has_access(db, d.client_id, d.creator_id) else mask_name(name)  # As under the bell: applying mustn't give the name away.
    _queue(db, uids, TO_BRAND if other == "brand" else TO_CREATOR, d.id, db.get(Campaign, d.campaign_id).title, who, what or "New message")


def campaign_opened(db: Session, c: Campaign, client: Client) -> None:
    """Tells every creator it fits, once per campaign."""
    if not ready():
        return
    told = select(WhatsappAlert.uid).where(WhatsappAlert.ref == c.id)
    today = (select(func.count()).where(WhatsappAlert.uid == Profile.uid, WhatsappAlert.template == NEW_CAMPAIGN,
                                        WhatsappAlert.at > datetime.now(timezone.utc) - timedelta(days=1)).correlate(Profile).scalar_subquery())
    # shortcut: checks every creator who turned alerts on, inside the brand's request. Move to a job when thousands have.
    rows = db.execute(
        select(Profile.uid, Creator).join(CreatorAccount, CreatorAccount.uid == Profile.uid).join(Creator, Creator.id == CreatorAccount.creator_id)
        .where(Profile.whatsapp.is_not(None), Profile.status == "active", CreatorAccount.paused_at.is_(None), Creator.status == "live",
               Creator.id.not_in(select(Deal.creator_id).where(Deal.campaign_id == c.id)), Profile.uid.not_in(told), today < CAMPAIGNS_A_DAY)
    )
    pay = f"up to {rupees(c.budget_max)}" if c.pay == "paid" else pay_text(c, 0)
    _queue(db, list({uid for uid, creator in rows if not mismatch(c, creator)}), NEW_CAMPAIGN, c.id, c.title, client.company, pay, f"{c.apply_by:%d %b %Y}")


# Sending -----------------------------------------------------------------------------------------------------------------


@event.listens_for(Session, "after_commit")
def _send_soon(db: Session) -> None:
    if db.info.pop("whatsapp", None):
        _pool.submit(_run)


def _run() -> None:
    try:
        deliver()
    except Exception:  # noqa: BLE001  Nobody waits for this thread, so an error would vanish.
        _log.exception("WhatsApp alerts stopped. The rest go out with the next alert.")


def deliver() -> None:
    """Sends what is waiting, one at a time. A day-old alert is no news, so it is left."""
    # shortcut: one that failed for a passing reason waits for the next alert, whoever it is for. Add a timer if that gets too slow.
    last = 0
    while True:
        with SessionLocal() as db:
            a = db.scalar(select(WhatsappAlert).where(WhatsappAlert.status == "queued", WhatsappAlert.id > last, WhatsappAlert.at > datetime.now(timezone.utc) - timedelta(days=1))
                          .order_by(WhatsappAlert.id).limit(1).with_for_update(skip_locked=True))
            if not a:
                return
            last, p = a.id, db.get(Profile, a.uid)
            if not p or not p.whatsapp or p.status != "active":
                a.status = "skipped"  # They turned alerts off in the meantime.
            else:
                a.tries += 1
                code, a.error = _send(p.whatsapp, a)
                a.status = "sent" if code is None else "queued" if code in TEMPORARY and a.tries < TRIES else "failed"
                if a.status == "failed" and code not in THEIR_NUMBER:
                    _tell_admin(db, a.error)
            db.commit()


def _send(phone: str, a: WhatsappAlert) -> tuple[int | None, str | None]:
    """(None, None) once Meta has accepted it, else (its error code, its words)."""
    text = lambda v: {"type": "text", "text": v}  # noqa: E731
    body = {
        "messaging_product": "whatsapp", "recipient_type": "individual", "to": phone, "type": "template",
        "template": {"name": a.template, "language": {"code": "en"}, "components": [
            {"type": "body", "parameters": [text(v) for v in a.params]},
            {"type": "button", "sub_type": "url", "index": "0", "parameters": [text(a.ref)]},  # The end of the button's link.
        ]},
    }
    try:
        r = httpx.post(f"{API}/{WHATSAPP_PHONE_ID}/messages", json=body, headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}, timeout=15)
    except httpx.HTTPError as e:
        return 2, type(e).__name__
    if r.is_success:
        return None, None
    try:
        error = r.json()["error"]
        code, words = int(error["code"]), str(error.get("message", ""))
    except (ValueError, KeyError, TypeError):
        code, words = 2 if r.status_code >= 500 else 0, f"HTTP {r.status_code}"
    _log.error("WhatsApp refused an alert: %s %s", code, words[:200])
    return code, f"{code}: {words}"[:300]


def _tell_admin(db: Session, error: str | None) -> None:
    """Once a day: an expired token fails every alert the same way."""
    subject = "WhatsApp alerts are failing"
    if not db.scalar(select(AuditEvent.id).where(AuditEvent.action == f"Alert: {subject}", AuditEvent.at > datetime.now(timezone.utc) - timedelta(days=1)).limit(1)):
        alert(db, subject, f"Meta said: {error}. Check the token and the templates (docs/whatsapp.md).")
