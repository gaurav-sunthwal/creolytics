import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import extract, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from firebase_admin import auth as fb_auth

from app import contacts as vault
from app.auth import AdminMe, Db, load_settings, require
from app.creator_input import CreatorPatch, EntryIn, apply, handle_taken, parse_handle
from app.db import elevated
from app.models import Analyst, AuditEvent, Client, CorrectionRequest, Creator, EntryHistory, ListRequest, Member, Order, Profile, Settings, ShortlistItem, Unlock
from app.routers.account import flagged_clients
from app.rules import peak_per_hour
from app.schemas import AnalystOut, AuditOut, ClientOut, ListRequestOut
from app.views import IST, audit, client_ip, fulls, log, months_back, move, per_day, plural

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/overview")
def overview(_: AdminMe, db: Db):
    now = datetime.now(timezone.utc)
    by_status = dict(db.execute(select(Creator.status, func.count()).group_by(Creator.status)).all())
    months = months_back(6)
    def by_month(col, value, *where):
        """Totals per (year, month) in Indian time."""
        local = func.timezone("Asia/Kolkata", col)
        y, m = extract("year", local), extract("month", local)
        return {(int(a), int(b)): v for a, b, v in db.execute(select(y, m, value).where(*where).group_by(y, m))}

    paid = by_month(Order.created_at, func.sum(Order.amount_paise), Order.status == "paid")
    signups = by_month(Client.created_at, func.count())
    label = lambda y, m: datetime(y, m, 1).strftime("%b")  # noqa: E731
    return {
        "total": sum(by_status.values()),
        "live": by_status.get("live", 0),
        "pending": by_status.get("pending", 0) + by_status.get("review", 0),
        "pendingLists": db.scalar(select(func.count()).select_from(ListRequest).where(ListRequest.status == "pending")),
        "clients": db.scalar(select(func.count()).select_from(Client)),
        "creditsSpent": db.scalar(select(func.count()).select_from(Unlock)),
        "flagged": [ClientOut.model_validate(c) for c, _ in flagged_clients(db)],
        "revenue": [{"month": label(y, m), "value": (paid.get((y, m)) or 0) / 100} for y, m in months],
        "signups": [{"month": label(y, m), "value": signups.get((y, m), 0)} for y, m in months],
        "byCategory": [{"name": n, "count": c} for n, c in db.execute(
            select(Creator.category, func.count()).where(Creator.status == "live").group_by(Creator.category).order_by(func.count().desc())
        )],
        "unlocks": per_day(db.scalars(select(Unlock.at).where(Unlock.at >= now - timedelta(days=15))), 14),
        "recent": [AuditOut.model_validate(a) for a in db.scalars(select(AuditEvent).order_by(AuditEvent.at.desc()).limit(6))],
    }


QUEUE = ("pending", "review")


@router.get("/entries")
def entry_queue(_: AdminMe, db: Db):
    """Oldest first. Contacts are masked; the reviewer reveals them one entry at a time, and each reveal is logged."""
    queued = list(db.scalars(select(Creator).where(Creator.status.in_(QUEUE)).order_by(Creator.added_at)))
    out = []
    for c in fulls(db, queued):
        dup = handle_taken(db, c.handle, exclude=c.id) or vault.shares_contact(db, c.id)
        out.append({**c.model_dump(by_alias=True), "duplicateWarning": dup})
    return out


@router.post("/entries/{creator_id}/open", status_code=204)
def open_entry(creator_id: str, me: AdminMe, db: Db):
    """Opening a submitted entry moves it to "in review", so the analyst can see someone is on it."""
    creator = _creator(db, creator_id)
    if creator.status == "pending":
        move(db, creator, "review", me.uid)
        db.commit()


@router.post("/creators/{creator_id}/contacts/reveal")
def reveal(creator_id: str, me: AdminMe, db: Db, request: Request):
    """The only route that returns contacts in full. decrypt_contacts writes the audit entry."""
    _creator(db, creator_id)
    out = vault.decrypt_contacts(db, [creator_id], actor=me.name or "Admin", role="admin", reason="admin reveal", ip=client_ip(request))
    db.commit()
    return {"contacts": out[creator_id], "sources": vault.sources(db, creator_id)}


@router.get("/creators/{creator_id}/history")
def history(creator_id: str, _: AdminMe, db: Db):
    return [
        {"from": h.from_status, "to": h.to_status, "actorId": h.actor_id, "comment": h.comment, "at": int(h.at.timestamp() * 1000)}
        for h in db.scalars(select(EntryHistory).where(EntryHistory.creator_id == creator_id).order_by(EntryHistory.at))
    ]


def _with_clients(db: Db, requests: list[ListRequest]) -> list[dict]:
    if not requests:
        return []
    client_ids = {r.client_id for r in requests}
    clients = {c.id: c for c in db.scalars(select(Client).where(Client.id.in_(client_ids)))}
    creator_ids = {x for r in requests for x in r.creator_ids}
    creators = {c.id: c for c in fulls(db, list(db.scalars(select(Creator).where(Creator.id.in_(creator_ids)))))}
    unlocked = set(db.execute(select(Unlock.client_id, Unlock.creator_id).where(Unlock.client_id.in_(client_ids), Unlock.creator_id.in_(creator_ids))).all())
    single = {}
    for cid, at in db.execute(select(Unlock.client_id, Unlock.at).where(Unlock.client_id.in_(client_ids), Unlock.via == "single")):
        single.setdefault(cid, []).append(at)
    flag_at = load_settings(db)["flagPerHour"]
    return [{
        **ListRequestOut.model_validate(r).model_dump(by_alias=True),
        "client": ClientOut.model_validate(clients[r.client_id]),
        "creators": [creators[x] for x in r.creator_ids if x in creators],
        "cost": sum(1 for x in r.creator_ids if x in creators and (r.client_id, x) not in unlocked),
        "peak": peak_per_hour(single.get(r.client_id, [])),
        "flagAt": flag_at,
    } for r in requests]


@router.get("/requests")
def request_queue(_: AdminMe, db: Db):
    pending = list(db.scalars(select(ListRequest).where(ListRequest.status == "pending").order_by(ListRequest.at)))
    # shortcut: shows the latest 50 decided requests. Add paging when the history matters.
    decided = list(db.scalars(select(ListRequest).where(ListRequest.status != "pending").order_by(ListRequest.decided_at.desc()).limit(50)))
    return {"pending": _with_clients(db, pending), "decided": _with_clients(db, decided)}


REJECT_REASONS = ("Duplicate", "Fake or low-quality account", "No consent", "Wrong or unverifiable contact", "Outside our niches", "Other")


class ReviewIn(BaseModel):
    decision: Literal["approve", "reject", "changes"]
    comment: str = Field(default="", max_length=2000)
    reason: Literal[REJECT_REASONS] | None = None  # type: ignore[valid-type]  Required to reject.
    field_comments: dict[str, str] = Field(default={}, alias="fieldComments", max_length=40)


DECISIONS = {"approve": ("live", "Creator approved"), "reject": ("rejected", "Creator rejected"), "changes": ("changes", "Changes requested")}


@router.post("/entries/{creator_id}/review", status_code=204)
def review_creator(creator_id: str, body: ReviewIn, me: AdminMe, db: Db, request: Request):
    require(db, "Approve entries and lists", "admin")
    comments = {k: v.strip() for k, v in body.field_comments.items() if v.strip()}
    if body.decision == "changes" and not (body.comment.strip() or comments):
        raise HTTPException(422, "Say what needs to change, so the analyst can fix it.")
    if body.decision == "reject" and not body.reason:
        raise HTTPException(422, "Pick a reason for rejecting.")
    status, text = DECISIONS[body.decision]
    # Locks the row and decides only a queued entry, so two admins deciding at once can't both win.
    creator = db.get(Creator, creator_id, with_for_update=True)
    if not creator or creator.status not in QUEUE:
        db.rollback()
        raise HTTPException(409, "Someone else already decided this entry.")
    note = " — ".join(x for x in (body.reason, body.comment.strip()) if x) or None
    creator.review_comment, creator.decided_at, creator.field_comments = note, datetime.now(timezone.utc), comments
    if status == "live":
        creator.approved_by, creator.approved_at, creator.last_verified_at = me.uid, creator.decided_at, creator.decided_at
    move(db, creator, status, me.uid, note)
    log(db, me.name or "Admin", "admin", text, f"@{creator.handle}", request)
    db.commit()


class RequestReviewIn(BaseModel):
    approve: bool
    comment: str = Field(default="", max_length=2000)


@router.post("/requests/{request_id}/review", status_code=204)
def review_request(request_id: str, body: RequestReviewIn, me: AdminMe, db: Db, request: Request):
    require(db, "Approve entries and lists", "admin")
    refused = "This request can't be approved. It may already be decided, or the client is short of credits."
    if not body.approve and not body.comment.strip():
        raise HTTPException(422, "Tell the client why, so they can fix the request.")
    r = db.get(ListRequest, request_id, with_for_update=True)
    if not r or r.status != "pending":
        raise HTTPException(409, refused)
    # Locking the client row makes single unlocks wait, so nobody is charged twice for the same creator.
    client = db.get(Client, r.client_id, with_for_update=True)
    have = set(db.scalars(select(Unlock.creator_id).where(Unlock.client_id == client.id, Unlock.creator_id.in_(r.creator_ids))))
    live = set(db.scalars(select(Creator.id).where(Creator.id.in_(r.creator_ids))))
    charged = [x for x in r.creator_ids if x in live and x not in have] if body.approve else []
    if client.credits < len(charged):
        db.rollback()
        raise HTTPException(409, refused)
    client.credits -= len(charged)
    if charged:
        db.execute(insert(Unlock).values([{"client_id": client.id, "creator_id": x, "via": "list"} for x in charged]).on_conflict_do_nothing())
    r.status, r.comment, r.decided_at = ("approved" if body.approve else "rejected"), body.comment.strip() or None, datetime.now(timezone.utc)
    extra = f", {plural(len(charged), 'credit')}" if charged else ""
    log(db, me.name or "Admin", "admin", "List approved" if body.approve else "List rejected", f"{r.list_name}, {client.company}{extra}", request)
    db.commit()


@router.get("/creators")
def creators(_: AdminMe, db: Db):
    # shortcut: returns every creator; fine into the low thousands. Page it on the server before ~10k.
    return fulls(db, list(db.scalars(select(Creator).order_by(Creator.added_at.desc()))))


@router.get("/duplicates")
def duplicates(_: AdminMe, db: Db):
    """Records that share a name are probably the same person under an old handle."""
    names = select(func.lower(Creator.name)).where(Creator.status != "rejected").group_by(func.lower(Creator.name)).having(func.count() > 1)
    rows = fulls(db, list(db.scalars(select(Creator).where(func.lower(Creator.name).in_(names), Creator.status != "rejected").order_by(Creator.last_verified_at.desc()))))
    groups: dict[str, list] = {}
    for c in rows:
        groups.setdefault(c.name.lower(), []).append(c)
    return list(groups.values())


def _creator(db: Db, creator_id: str) -> Creator:
    if not (c := db.get(Creator, creator_id)):
        raise HTTPException(404, "This creator doesn't exist.")
    return c


@router.patch("/creators/{creator_id}", status_code=204)
def edit_creator(creator_id: str, body: CreatorPatch, me: AdminMe, db: Db, request: Request):
    creator = _creator(db, creator_id)
    apply(db, creator, body, me.uid)
    log(db, me.name or "Admin", "admin", "Creator edited", f"@{creator.handle}", request)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Another creator already has this handle.")


class ActiveIn(BaseModel):
    active: bool


@router.post("/creators/{creator_id}/active", status_code=204)
def set_creator_active(creator_id: str, body: ActiveIn, me: AdminMe, db: Db, request: Request):
    creator = _creator(db, creator_id)
    if creator.status != ("inactive" if body.active else "live"):
        raise HTTPException(409, "This creator is already in that state.")
    # Archiving hides a creator from brands. Nothing is ever hard-deleted.
    creator.archived_at = None if body.active else datetime.now(timezone.utc)
    move(db, creator, "live" if body.active else "inactive", me.uid)
    log(db, me.name or "Admin", "admin", "Creator reactivated" if body.active else "Creator deactivated", f"@{creator.handle}", request)
    db.commit()


class MergeIn(BaseModel):
    keep_id: str = Field(alias="keepId")
    drop_id: str = Field(alias="dropId")


@router.post("/merge", status_code=204)
def merge(body: MergeIn, me: AdminMe, db: Db, request: Request):
    keep, drop = _creator(db, body.keep_id), _creator(db, body.drop_id)
    if keep.id == drop.id:
        raise HTTPException(409, "Pick two different records.")
    # A client that paid for either record keeps access to the one that stays.
    for u in list(db.scalars(select(Unlock).where(Unlock.creator_id == drop.id))):
        db.execute(insert(Unlock).values(client_id=u.client_id, creator_id=keep.id, at=u.at, via=u.via).on_conflict_do_nothing())
        db.delete(u)
    for item in list(db.scalars(select(ShortlistItem).where(ShortlistItem.creator_id == drop.id))):
        twin = db.get(ShortlistItem, (item.list_id, keep.id))
        if twin:
            twin.note = twin.note or item.note
        else:
            db.add(ShortlistItem(list_id=item.list_id, creator_id=keep.id, note=item.note, added_at=item.added_at))
        db.delete(item)
    for r in db.scalars(select(ListRequest).where(ListRequest.creator_ids.contains([drop.id]))):
        r.creator_ids = list(dict.fromkeys(keep.id if x == drop.id else x for x in r.creator_ids))
    # The duplicate is archived, not deleted: the database refuses deletes on creators.
    drop.archived_at, drop.review_comment = datetime.now(timezone.utc), f"Merged into @{keep.handle}"
    move(db, drop, "inactive", me.uid, f"Merged into {keep.id}")
    log(db, me.name or "Admin", "admin", "Duplicates merged", f"@{drop.handle} into @{keep.handle}", request)
    db.commit()


@router.get("/clients")
def clients(_: AdminMe, db: Db):
    flag_at = load_settings(db)["flagPerHour"]
    counts = dict(db.execute(select(Unlock.client_id, func.count()).group_by(Unlock.client_id)).all())
    seats = dict(db.execute(select(Member.client_id, func.count()).group_by(Member.client_id)).all())
    open_requests = set(db.scalars(select(ListRequest.client_id).where(ListRequest.status == "pending")))
    single: dict[str, list] = {}
    # Same 30-day window as the flag, so the number shown matches why it is flagged.
    for cid, at in db.execute(select(Unlock.client_id, Unlock.at).where(Unlock.via == "single", Unlock.at >= datetime.now(timezone.utc) - timedelta(days=30))):
        single.setdefault(cid, []).append(at)
    out = []
    for c in db.scalars(select(Client).order_by(Client.last_active_at.desc())):
        peak = peak_per_hour(single.get(c.id, []))
        out.append({
            **ClientOut.model_validate(c).model_dump(by_alias=True), "unlocks": counts.get(c.id, 0), "seatsUsed": max(1, seats.get(c.id, 0)),
            "peak": peak, "flagged": peak >= flag_at, "flagAt": flag_at, "openRequest": c.id in open_requests,
        })
    return out


class StatusIn(BaseModel):
    status: Literal["active", "limited", "suspended"]


@router.post("/clients/{client_id}/status", status_code=204)
def set_client_status(client_id: str, body: StatusIn, me: AdminMe, db: Db, request: Request):
    client = db.get(Client, client_id)
    if not client or client.status == body.status:
        raise HTTPException(409, "This account is already in that state.")
    client.status = body.status
    log(db, me.name or "Admin", "admin", {"active": "Client restored", "limited": "Client unlocks paused", "suspended": "Client suspended"}[body.status], client.company, request)
    db.commit()


class CreditsIn(BaseModel):
    credits: int = Field(ge=1, le=10_000)


@router.post("/clients/{client_id}/credits", status_code=204)
def add_credits(client_id: str, body: CreditsIn, me: AdminMe, db: Db, request: Request):
    company = db.scalar(update(Client).where(Client.id == client_id).values(credits=Client.credits + body.credits).returning(Client.company))
    if company is None:
        db.rollback()
        raise HTTPException(404, "This account doesn't exist.")
    log(db, me.name or "Admin", "admin", "Credits added", f"{company}, {plural(body.credits, 'credit')}", request)
    db.commit()


def _analyst_profile(db: Db, a: Analyst) -> Profile | None:
    return db.scalar(select(Profile).where(Profile.email == a.email, Profile.role == "analyst"))


@router.get("/analysts")
def analysts(_: AdminMe, db: Db):
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    uids = {p.email: p.uid for p in db.scalars(select(Profile).where(Profile.role == "analyst"))}
    rows = db.execute(select(Creator.created_by, Creator.status, Creator.added_at).where(Creator.status != "draft")).all()
    out = []
    for a in db.scalars(select(Analyst).order_by(Analyst.name)):
        own = [r for r in rows if r.created_by and r.created_by == uids.get(a.email)]
        decided = [r for r in own if r.status in ("live", "inactive", "rejected")]
        out.append({
            **AnalystOut.model_validate(a).model_dump(by_alias=True),
            "targetDaily": a.target_daily, "targetMonthly": a.target_monthly, "niches": a.niches, "cities": a.cities,
            "inviteExpired": a.status == "invited" and (a.invited_at or datetime.min.replace(tzinfo=timezone.utc)) < datetime.now(timezone.utc) - timedelta(hours=48),
            "entries": len(own),
            "week": sum(r.added_at >= week_ago for r in own),
            "pending": sum(r.status in QUEUE for r in own),
            "approvalRate": round(sum(r.status != "rejected" for r in decided) / len(decided) * 100) if decided else None,
        })
    return out


class AnalystIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr


@router.post("/analysts", status_code=204)
def invite_analyst(body: AnalystIn, me: AdminMe, db: Db, request: Request):
    email = body.email.lower()
    existing = db.scalar(select(Analyst).where(Analyst.email == email))
    if existing and existing.status != "invited":
        raise HTTPException(409, "An analyst with this email already exists.")
    # Sending again renews an invite: it is valid for 48 hours from now.
    a = existing or Analyst(id=f"AN-{uuid.uuid4().hex[:8]}", email=email)
    a.name, a.status, a.invited_at = body.name.strip(), "invited", datetime.now(timezone.utc)
    db.add(a)
    log(db, me.name or "Admin", "admin", "Analyst invited", email, request)
    db.commit()


class AnalystPatch(BaseModel):
    target_daily: int | None = Field(default=None, alias="targetDaily", ge=0, le=1000)
    target_monthly: int | None = Field(default=None, alias="targetMonthly", ge=0, le=30000)
    niches: list[str] | None = Field(default=None, max_length=50)
    cities: list[str] | None = Field(default=None, max_length=200)


def _analyst(db: Db, analyst_id: str) -> Analyst:
    if not (a := db.get(Analyst, analyst_id)):
        raise HTTPException(404, "This analyst doesn't exist.")
    return a


@router.patch("/analysts/{analyst_id}", status_code=204)
def update_analyst(analyst_id: str, body: AnalystPatch, me: AdminMe, db: Db, request: Request):
    a = _analyst(db, analyst_id)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(a, k, v)
    log(db, me.name or "Admin", "admin", "Analyst updated", a.email, request)
    db.commit()


class SuspendIn(BaseModel):
    suspended: bool


@router.post("/analysts/{analyst_id}/suspend", status_code=204)
def suspend_analyst(analyst_id: str, body: SuspendIn, me: AdminMe, db: Db, request: Request):
    """Takes effect on the analyst's very next request: every request re-reads the profile's status."""
    a = _analyst(db, analyst_id)
    a.status = "suspended" if body.suspended else "active"
    if p := _analyst_profile(db, a):
        p.status = a.status
    log(db, me.name or "Admin", "admin", "Analyst suspended" if body.suspended else "Analyst restored", a.email, request)
    db.commit()
    if p and body.suspended:
        try:  # Also stops new ID tokens being minted. Best effort: the status check above already blocks them.
            fb_auth.revoke_refresh_tokens(p.uid)
        except Exception:  # noqa: BLE001  Firebase not configured locally, or the user was deleted there.
            pass


@router.get("/analysts/performance")
def performance(_: AdminMe, db: Db):
    """Per analyst: submitted, approved, rejected, approval rate, average review time and top rejection reasons."""
    names = {p.uid: p.name or p.email for p in db.scalars(select(Profile).where(Profile.role == "analyst"))}
    rows = db.execute(
        select(Creator.created_by, EntryHistory.creator_id, EntryHistory.to_status, EntryHistory.at, EntryHistory.comment)
        .join(Creator, Creator.id == EntryHistory.creator_id).order_by(EntryHistory.at)
    ).all()
    out: dict[str, dict] = {}
    submitted_at: dict[str, datetime] = {}
    for owner, cid, to, at, comment in rows:
        if owner not in names:
            continue
        o = out.setdefault(owner, {"analystId": owner, "name": names[owner], "submitted": 0, "approved": 0, "rejected": 0, "sentBack": 0, "reviewMinutes": [], "reasons": {}})
        if to == "pending":
            o["submitted"] += 1
            submitted_at[cid] = at
        elif to in ("live", "rejected", "changes") and cid in submitted_at:
            o["reviewMinutes"].append((at - submitted_at.pop(cid)).total_seconds() / 60)
            o[{"live": "approved", "rejected": "rejected", "changes": "sentBack"}[to]] += 1
            if to == "rejected" and comment:
                reason = comment.split(" — ")[0]
                o["reasons"][reason] = o["reasons"].get(reason, 0) + 1
    for o in out.values():
        decided = o["approved"] + o["rejected"]
        o["approvalRate"] = round(o["approved"] / decided * 100) if decided else None
        mins = o.pop("reviewMinutes")
        o["avgReviewMinutes"] = round(sum(mins) / len(mins)) if mins else None
        o["topReasons"] = sorted(o.pop("reasons").items(), key=lambda x: -x[1])[:3]
    return list(out.values())


@router.get("/corrections")
def correction_queue(_: AdminMe, db: Db):
    rows = db.execute(select(CorrectionRequest, Creator.handle).join(Creator, Creator.id == CorrectionRequest.creator_id).where(CorrectionRequest.status == "pending").order_by(CorrectionRequest.at)).all()
    names = {p.uid: p.name or p.email for p in db.scalars(select(Profile).where(Profile.role == "analyst"))}
    return [{
        "id": c.id, "creatorId": c.creator_id, "handle": h, "field": c.field, "reason": c.reason, "analyst": names.get(c.requested_by, ""),
        "at": int(c.at.timestamp() * 1000), "value": c.new_value.get("masked") if "encrypted" in c.new_value else c.new_value.get("value"),
        "current": None if c.field.startswith("contacts.") else getattr(db.get(Creator, c.creator_id), c.field, None),
    } for c, h in rows]


class CorrectionReviewIn(BaseModel):
    approve: bool
    comment: str = Field(default="", max_length=2000)


@router.post("/corrections/{correction_id}/review", status_code=204)
def review_correction(correction_id: str, body: CorrectionReviewIn, me: AdminMe, db: Db, request: Request):
    """Approving applies the change: the only way, besides an admin edit, that a live entry's data changes."""
    c = db.get(CorrectionRequest, correction_id, with_for_update=True)
    if not c or c.status != "pending":
        raise HTTPException(409, "This correction is already decided.")
    if not body.approve and not body.comment.strip():
        raise HTTPException(422, "Tell the analyst why.")
    creator = _creator(db, c.creator_id)
    if body.approve:
        if c.field.startswith("contacts."):
            kind = c.field.split(".", 1)[1]
            value = vault.decrypt_value(c.id, kind, c.new_value["encrypted"])
            audit(db, me.name or "Admin", "admin", "Contacts decrypted", f"@{creator.handle}: correction {c.id}", request=request, actor_id=me.uid)
            patch = EntryIn(contacts={kind: {"value": value, "source": c.new_value.get("source", "other")}})
        else:
            patch = EntryIn(**{c.field: c.new_value["value"]})
        with elevated(db):
            if c.field == "instagram_url" and handle_taken(db, parse_handle(patch.instagram_url or "") or "", exclude=creator.id):
                raise HTTPException(409, "Another creator already has this handle.")
        apply(db, creator, patch, me.uid)
        db.add(EntryHistory(creator_id=creator.id, from_status=creator.status, to_status=creator.status, actor_id=me.uid, comment=f"Correction {c.id}: {c.field}"))
    c.status, c.reviewed_by, c.comment, c.decided_at = ("approved" if body.approve else "rejected"), me.uid, body.comment.strip() or None, datetime.now(timezone.utc)
    log(db, me.name or "Admin", "admin", "Correction approved" if body.approve else "Correction rejected", f"@{creator.handle}: {c.field}", request)
    db.commit()


@router.get("/audit")
def audit_log(_: AdminMe, db: Db, q: str = "", action: str = ""):
    # shortcut: the newest 2,000 matches. Add server-side paging and date filters when the log outgrows that.
    query = select(AuditEvent).order_by(AuditEvent.at.desc()).limit(2000)
    if q:
        like = f"%{q}%"
        query = query.where(AuditEvent.actor.ilike(like) | AuditEvent.detail.ilike(like) | AuditEvent.ip.ilike(like) | AuditEvent.user_agent.ilike(like))
    if action:
        query = query.where(AuditEvent.action == action)
    return [AuditOut.model_validate(a) for a in db.scalars(query)]


class ExportIn(BaseModel):
    count: int = Field(ge=0, le=1_000_000)


@router.post("/audit/export", status_code=204)
def log_export(body: ExportIn, me: AdminMe, db: Db, request: Request):
    require(db, "Export the audit log", "admin")
    log(db, me.name or "Admin", "admin", "Audit log exported", plural(body.count, "event"), request)
    db.commit()


Role = Literal["client", "analyst", "admin"]


class PlanIn(BaseModel):
    name: Literal["Starter", "Growth", "Agency"]
    price: float | None = Field(default=None, gt=0)
    credits: int = Field(ge=1, le=1_000_000)


class TemplateIn(BaseModel):
    channel: Literal["dm", "email", "whatsapp"]
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=5000)


class QualityIn(BaseModel):
    minFollowers: int = Field(ge=0, le=10_000_000)  # noqa: N815
    minEngagement: float = Field(ge=0, le=100)  # noqa: N815
    maxEngagement: float = Field(ge=0, le=100)  # noqa: N815


class LimitsIn(BaseModel):
    duplicateChecksPerDay: int = Field(ge=1, le=10_000)  # noqa: N815
    submissionsPerDay: int = Field(ge=1, le=10_000)  # noqa: N815
    statsLookupsPerDay: int = Field(ge=1, le=10_000)  # noqa: N815


class SettingsIn(BaseModel):
    plans: list[PlanIn] = Field(min_length=1, max_length=10)
    flagPerHour: int = Field(ge=1, le=10_000)  # noqa: N815  keys match the stored JSON
    blockPerHour: int = Field(ge=1, le=10_000)  # noqa: N815
    reverifyDays: int = Field(ge=1, le=3650)  # noqa: N815
    permissions: dict[str, dict[Role, bool]] = Field(max_length=50)
    # Analyst portal. Optional so older admin screens that don't send them keep the stored values.
    niches: list[str] | None = Field(default=None, max_length=100)
    templates: list[TemplateIn] | None = Field(default=None, max_length=30)
    guidelines: str | None = Field(default=None, max_length=20_000)
    quality: QualityIn | None = None
    limits: LimitsIn | None = None


@router.get("/settings")
def get_settings(_: AdminMe, db: Db):
    return load_settings(db)


@router.put("/settings", status_code=204)
def update_settings(body: SettingsIn, me: AdminMe, db: Db, request: Request):
    db.merge(Settings(id=1, data={**load_settings(db), **body.model_dump(exclude_none=True)}))
    log(db, me.name or "Admin", "admin", "Settings changed", "Plans, limits or roles", request)
    db.commit()
