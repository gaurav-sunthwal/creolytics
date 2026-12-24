import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from pydantic.alias_generators import to_camel
from sqlalchemy import and_, exists, func, select
from starlette.concurrency import run_in_threadpool

from app import contacts as vault, payments, whatsapp
from app.config import RAZORPAY_KEY_ID
from app.auth import ClientMe, CurrentProfile, Db, load_settings
from app.deals import mismatch
from app.models import AuditEvent, Campaign, Client, Creator, CreatorAccount, CreatorRequest, Deal, DealMessage, ListRequest, Member, Order, Profile, Unlock, WebsiteMessage
from app.rules import mask_name, peak_per_hour
from app.schemas import ClientOut, MemberOut, Notification
from app.views import IST, alert, log, per_day

router = APIRouter(tags=["account"])

PAYMENTS_SOON = "Online payments open soon. Write to us and we'll add credits to your account."


@router.get("/plans")
def plans(db: Db, response: Response):
    """Public: the pricing page reads this. The only response that may be cached."""
    response.headers["Cache-Control"] = "public, max-age=300"
    return load_settings(db)["plans"]


@router.get("/billing")
def billing(me: ClientMe, db: Db):
    _, client = me
    times = list(db.scalars(select(Unlock.at).where(Unlock.client_id == client.id)))
    paid = db.scalars(select(Order).where(Order.client_id == client.id, Order.status == "paid").order_by(Order.created_at.desc()))
    return {
        "client": ClientOut.model_validate(client),
        "plan": next((p for p in load_settings(db)["plans"] if p["name"] == client.plan), None),
        "used": len(times),
        "usage": per_day(times, 14),
        "invoices": [{"id": o.invoice_no or o.id, "clientId": o.client_id, "at": int(o.created_at.timestamp() * 1000), "item": o.item, "amount": o.amount_paise / 100} for o in paid],
    }


# Credits only ever come from a verified payment (or an admin). Until Razorpay is connected these refuse.
@router.post("/billing/top-up", status_code=503)
def top_up(_: ClientMe):
    raise HTTPException(503, PAYMENTS_SOON)


class PlanIn(BaseModel):
    plan: str = Field(max_length=20)
    yearly: bool = False


@router.post("/billing/plan")
def start_payment(body: PlanIn, me: ClientMe, db: Db, request: Request):
    """Opens a Razorpay order for a plan. The price is read from settings here; the browser only names the plan and the period.

    A year is one payment, so its 12 months of credits are added together."""
    profile, client = me
    if not payments.ready():
        raise HTTPException(503, PAYMENTS_SOON)
    plan = next((p for p in load_settings(db)["plans"] if p["name"] == body.plan), None)
    price = plan and plan.get("yearly" if body.yearly else "price")
    if not price:
        raise HTTPException(422, "Pick a paid plan. To move to Basic, write to us.")
    amount = round(price * 100)
    credits = plan["credits"] * (12 if body.yearly else 1)
    item = f"{plan['name']} plan, 1 {'year' if body.yearly else 'month'}, {credits:,} credits"
    order = payments.call("POST", "/orders", {"amount": amount, "currency": "INR", "receipt": client.id[:40], "notes": {"client_id": client.id, "plan": plan["name"]}})
    db.add(Order(id=order["id"], client_id=client.id, plan=plan["name"], item=item, credits=credits, amount_paise=amount))
    log(db, client.company, "client", "Payment started", f"{item}, {order['id']}", request)
    db.commit()
    # The key id is public by design; the secret never leaves the server.
    return {"orderId": order["id"], "keyId": RAZORPAY_KEY_ID, "amount": amount, "item": item, "name": profile.name, "email": profile.email, "phone": profile.phone}


class PaidIn(BaseModel):
    orderId: str = Field(max_length=40)
    paymentId: str = Field(max_length=40, pattern=r"^pay_\w+$")
    signature: str = Field(max_length=128)


@router.post("/billing/verify")
def verify_payment(body: PaidIn, me: ClientMe, db: Db, request: Request):
    """Called by checkout on success. Checks the signature, then trusts only Razorpay's own record of the payment."""
    _, client = me
    if not payments.ready():
        raise HTTPException(503, PAYMENTS_SOON)
    order = db.get(Order, body.orderId)
    if not order or order.client_id != client.id or not payments.payment_signed(body.orderId, body.paymentId, body.signature):
        alert(db, "Payment check failed", f"{client.company} sent a payment that didn't check out: {body.orderId}, {body.paymentId}", request=request)
        db.commit()
        raise HTTPException(400, "We couldn't confirm this payment. If money left your account, write to us with the payment id.")
    payment = payments.call("GET", f"/payments/{body.paymentId}")
    if payment.get("order_id") != order.id:
        raise HTTPException(400, "We couldn't confirm this payment. If money left your account, write to us with the payment id.")
    payments.settle(db, payment)
    if order.status != "paid":
        raise HTTPException(409, "Your payment hasn't gone through yet. We'll add the credits as soon as it does.")
    return {"plan": client.plan, "credits": client.credits}


@router.post("/webhooks/razorpay")
async def razorpay_webhook(request: Request, db: Db):
    """Razorpay calls this after every payment, also when the person closed the tab. No sign-in: the signature is the proof."""
    body = await request.body()
    if not payments.ready() or not payments.webhook_signed(body, request.headers.get("x-razorpay-signature", "")):
        raise HTTPException(400, "Bad signature.")
    event = json.loads(body)
    if event.get("event") in ("payment.authorized", "payment.captured", "payment.failed", "order.paid"):
        payment = event["payload"]["payment"]["entity"]
        # Sync database and HTTP calls: off the event loop. An error here answers 500, and Razorpay retries.
        await run_in_threadpool(payments.settle, db, payment)
    return {"ok": True}


@router.get("/account")
def account(me: ClientMe, db: Db):
    _, client = me
    members = db.scalars(select(Member).where(Member.client_id == client.id).order_by(Member.role.desc(), Member.name))
    return {"client": ClientOut.model_validate(client), "members": [MemberOut.model_validate(m) for m in members]}


class CompanyIn(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=200)
    phone: str | None = Field(default=None, max_length=20)  # The signed-in person's own, for the watermark on their screens.


def _set_phone(profile: Profile, phone: str) -> None:
    if problem := vault.valid("phone", phone):
        raise HTTPException(422, problem)
    profile.phone = f"+91{vault.normalise('phone', phone)}"


@router.patch("/account", status_code=204)
def rename(body: CompanyIn, me: ClientMe, db: Db, request: Request):
    profile, client = me
    if body.phone is not None:
        _set_phone(profile, body.phone)
    if body.company is not None:
        client.company = body.company.strip()
    log(db, client.company, "client", "Company details updated", client.company, request)
    db.commit()


class SetupIn(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel)
    job_role: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    type: Literal["Brand", "Agency"]
    phone: str | None = Field(default=None, max_length=20)  # Asked of people who signed up with Google.


@router.post("/account/setup", status_code=204)
def set_up(body: SetupIn, me: ClientMe, db: Db, request: Request):
    """The last page of signing up."""
    profile, client = me
    if not client.needs_setup:  # A repeat of a request that already worked, or someone who joined a team that is set up.
        return
    if body.phone is not None:
        _set_phone(profile, body.phone)
    if not profile.phone:
        raise HTTPException(422, "Enter your phone number.")
    client.job_role, client.type, client.needs_setup = body.job_role, body.type, False
    log(db, client.company, "client", "Account set up", f"{body.type}, {body.job_role}", request)
    db.commit()


class InviteIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr


@router.post("/account/members", status_code=204)
def invite(body: InviteIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    team = list(db.scalars(select(Member).where(Member.client_id == client.id)))
    email = body.email.lower()
    if any(m.email == email for m in team):
        raise HTTPException(409, "This person is already on your team.")
    if len(team) >= client.seats:
        raise HTTPException(409, f"All {client.seats} seats are taken. Remove someone or move to a bigger plan.")
    db.add(Member(id=f"mb_{uuid.uuid4().hex[:12]}", client_id=client.id, name=body.name.strip(), email=email))
    log(db, client.company, "client", "Member invited", email, request)
    db.commit()


@router.delete("/account/members/{member_id}", status_code=204)
def remove_member(member_id: str, me: ClientMe, db: Db, request: Request):
    _, client = me
    member = db.get(Member, member_id)
    if not member or member.client_id != client.id or member.role == "Owner":
        raise HTTPException(409, "The owner can't be removed.")
    # Their sign-in stops reaching this brand's data straight away.
    for p in db.scalars(select(Profile).where(Profile.client_id == client.id, func.lower(Profile.email) == member.email)):
        p.client_id = None
    db.delete(member)
    log(db, client.company, "client", "Member removed", member.email, request)
    db.commit()


@router.get("/notifications")
def notifications(profile: CurrentProfile, db: Db):
    now = datetime.now(timezone.utc)
    items: list[Notification] = []
    if profile.role == "client" and profile.client_id:
        for r in db.scalars(select(ListRequest).where(ListRequest.client_id == profile.client_id, ListRequest.decided_at.is_not(None)).order_by(ListRequest.decided_at.desc()).limit(8)):
            items.append(Notification(id=r.id, at=r.decided_at, title=f"{r.list_name} was {r.status}", text=r.comment or "Open it to see every contact.", href="/app/requests"))
        asked = select(CreatorRequest).where(CreatorRequest.client_id == profile.client_id)
        for r in db.scalars(asked.where(CreatorRequest.closed_at.is_not(None)).order_by(CreatorRequest.closed_at.desc()).limit(8)):
            items.append(Notification(id=f"ask-{r.platform}-{r.handle}", at=r.closed_at, title=f"We couldn't add @{r.handle}", text=r.reason or "", href=f"/app/lookup/{r.platform}/{r.handle}"))
        added = func.greatest(func.coalesce(Creator.approved_at, Creator.added_at), CreatorRequest.at)
        for r, cid, at in db.execute(
            select(CreatorRequest, Creator.id, added).join(Creator, and_(Creator.platform == CreatorRequest.platform, func.lower(Creator.handle) == CreatorRequest.handle, Creator.status == "live"))
            .where(CreatorRequest.client_id == profile.client_id).order_by(added.desc()).limit(8)
        ):
            items.append(Notification(id=f"ask-{cid}", at=at, title=f"@{r.handle} is now in Discover", text="You asked for them. Unlock to get their contact.", href=f"/app/creator/{cid}"))
        fresh_count, fresh_at = db.execute(select(func.count(), func.max(Creator.added_at)).where(Creator.status == "live", Creator.added_at >= now - timedelta(days=7))).one()
        if fresh_count:
            items.append(Notification(id="fresh", at=fresh_at, title=f"{fresh_count} new creators this week", text="All checked and ready to unlock.", href="/app/discover?sort=newest"))
        items += _deal_news(db, "brand", profile.client_id)
    elif profile.role == "creator":
        for cid in db.scalars(select(CreatorAccount.creator_id).where(CreatorAccount.uid == profile.uid, CreatorAccount.creator_id.is_not(None))):
            c = db.get(Creator, cid)
            items += _deal_news(db, "creator", c.id)
            if c.decided_at and c.status in ("live", "changes", "rejected"):
                title = {"live": "Your profile is live", "changes": "Your profile needs a change"}.get(c.status, "We can't list your profile")
                items.append(Notification(id=f"{c.id}-decided", at=c.decided_at, title=title, text=c.review_comment or "Brands can find you in Discover.", href="/home"))
            asked = exists().where(Deal.campaign_id == Campaign.id, Deal.creator_id == c.id)
            for x in db.scalars(select(Campaign).where(Campaign.status == "open", Campaign.apply_by >= now.astimezone(IST).date(), ~asked).order_by(Campaign.created_at.desc()).limit(50)):
                if c.status == "live" and not mismatch(x, c):
                    items.append(Notification(id=x.id, at=x.created_at, title="A campaign fits you", text=x.title, href="/campaigns"))
    elif profile.role == "analyst":
        mine = select(Creator).where(Creator.created_by == profile.uid)
        for c in db.scalars(mine.where(Creator.report.is_not(None))):
            items.append(Notification(id=f"{c.id}-report", at=datetime.fromtimestamp(c.report["at"] / 1000, timezone.utc), title=f"A client reported {c.name}", text=c.report["reason"], href=f"/analyst/entries/{c.id}"))
        for c in db.scalars(mine.where(Creator.status.in_(("live", "changes", "rejected")), Creator.decided_at >= now - timedelta(days=45)).order_by(Creator.decided_at.desc()).limit(8)):
            title = {"changes": "changes requested", "rejected": "rejected"}.get(c.status, "approved")
            items.append(Notification(id=c.id, at=c.decided_at, title=f"{c.name}: {title}", text=c.review_comment or "Live in client search.", href=f"/analyst/entries/{c.id}"))
    elif profile.role == "admin":
        for r, company in db.execute(select(ListRequest, Client.company).join(Client).where(ListRequest.status == "pending").order_by(ListRequest.at.desc()).limit(8)):
            items.append(Notification(id=r.id, at=r.at, title=f"{company} asked for a list", text=f"{r.list_name}, {len(r.creator_ids)} creators", href="/admin/approvals?tab=lists"))
        for c in db.scalars(select(Creator).where(Creator.status == "pending").order_by(Creator.added_at.desc()).limit(8)):
            items.append(Notification(id=c.id, at=c.added_at, title=f"{c.verified_by} added {c.name}", text="Waiting for your check.", href="/admin/approvals"))
        for m in db.scalars(select(WebsiteMessage).where(WebsiteMessage.done_at.is_(None)).order_by(WebsiteMessage.at.desc()).limit(8)):
            items.append(Notification(id=m.id, at=m.at, title=f"{m.name} {'asked for a demo' if m.kind == 'demo' else 'wrote to us'}", text=m.wanted or m.message[:120], href="/admin/messages"))
        for a in db.scalars(select(AuditEvent).where(AuditEvent.action.like("Alert: %"), AuditEvent.at >= now - timedelta(days=7)).order_by(AuditEvent.at.desc()).limit(8)):
            items.append(Notification(id=f"alert-{a.id}", at=a.at, title=a.action.removeprefix("Alert: "), text=a.detail, href="/admin/audit"))
        items += [Notification(id=c.id, at=c.last_active_at, title=f"{c.company} is flagged", text=f"{peak} unlocks in one hour.", href="/admin/clients") for c, peak in flagged_clients(db)]
    items = sorted(items, key=lambda n: n.at, reverse=True)[:8]
    read_at = profile.read_at or datetime.fromtimestamp(0, timezone.utc)
    return {"items": items, "unread": sum(n.at > read_at for n in items)}


def _deal_news(db: Db, side: str, owner_id: str) -> list[Notification]:
    """The other side's newest move in each deal."""
    last = (
        select(DealMessage.deal_id, func.max(DealMessage.id).label("id")).join(Deal, Deal.id == DealMessage.deal_id)
        .where((Deal.client_id if side == "brand" else Deal.creator_id) == owner_id, DealMessage.by != side).group_by(DealMessage.deal_id).subquery()
    )
    rows = db.execute(
        select(DealMessage, Campaign.title, Client.company, Creator, Unlock.at).join(last, last.c.id == DealMessage.id).join(Deal, Deal.id == DealMessage.deal_id)
        .join(Campaign, Campaign.id == Deal.campaign_id).join(Client, Client.id == Deal.client_id).join(Creator, Creator.id == Deal.creator_id)
        .outerjoin(Unlock, and_(Unlock.client_id == Deal.client_id, Unlock.creator_id == Deal.creator_id)).order_by(DealMessage.at.desc()).limit(8)
    )
    out = []
    for m, title, company, c, opened in rows:
        who = company if side == "creator" else c.name if opened else mask_name(c.name)  # Free to apply, so an application mustn't give the name away.
        href = f"/messages?deal={m.deal_id}" if side == "creator" else f"/app/messages?deal={m.deal_id}"
        out.append(Notification(id=f"deal-{m.id}", at=m.at, title=f"{who}: {m.event.lower() if m.event else 'new message'}", text=title, href=href))
    return out


@router.post("/notifications/read", status_code=204)
def mark_read(profile: CurrentProfile, db: Db):
    profile.read_at = datetime.now(timezone.utc)
    db.commit()


@router.get("/notifications/whatsapp")
def whatsapp_alerts(profile: CurrentProfile):
    return {"ready": whatsapp.ready(), "phone": profile.whatsapp, "suggested": profile.phone}


class WhatsappIn(BaseModel):
    phone: str = Field(max_length=20)  # Empty turns alerts off.


@router.put("/notifications/whatsapp", status_code=204)
def set_whatsapp(body: WhatsappIn, profile: CurrentProfile, db: Db, request: Request):
    """Saving a number is the permission Meta asks for, so each change is in the audit log."""
    if profile.role not in ("client", "creator"):
        raise HTTPException(403, "WhatsApp alerts are for brands and creators.")
    if body.phone.strip():
        if not whatsapp.ready():
            raise HTTPException(503, "WhatsApp alerts open soon.")
        if problem := vault.valid("phone", body.phone):
            raise HTTPException(422, problem)
        profile.whatsapp = f"+91{vault.normalise('phone', body.phone)}"
    else:
        profile.whatsapp = None
    log(db, profile.name or profile.email or profile.uid, profile.role, f"WhatsApp alerts {'on' if profile.whatsapp else 'off'}", vault.mask("phone", profile.whatsapp or ""), request)
    db.commit()


def flagged_clients(db: Db) -> list[tuple[Client, int]]:
    """Active clients whose busiest hour of single unlocks reached the flag limit."""
    limit = load_settings(db)["flagPerHour"]
    # shortcut: looks at the last 30 days only, so old bursts stop flagging. Fine for an abuse alarm.
    rows = db.execute(select(Unlock.client_id, Unlock.at).where(Unlock.via == "single", Unlock.at >= datetime.now(timezone.utc) - timedelta(days=30)))
    times: dict[str, list] = {}
    for client_id, at in rows:
        times.setdefault(client_id, []).append(at)
    peaks = {cid: peak_per_hour(t) for cid, t in times.items()}
    flagged = [cid for cid, p in peaks.items() if p >= limit]
    if not flagged:
        return []
    return [(c, peaks[c.id]) for c in db.scalars(select(Client).where(Client.id.in_(flagged), Client.status == "active"))]
