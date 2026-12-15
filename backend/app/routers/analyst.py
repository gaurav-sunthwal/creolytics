"""The analyst portal. Everything is limited to the signed-in analyst's own entries; row-level security repeats the rule in Postgres.

Analysts can add and propose corrections. They can't delete, export, browse the database, or read a contact in full
once it has been submitted.
"""

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app import contacts as vault, instagram
from app.auth import AnalystMe, Db, load_settings, require
from app.creator_input import DUPLICATE, EntryIn, apply, handle_taken, parse_handle, quality_flags, submit_errors
from app.db import elevated
from app.models import Analyst, AuditEvent, CorrectionRequest, Creator, CreatorSnapshot, EntryHistory, Lead
from app.views import IST, alert, audit, fulls, move, per_day

router = APIRouter(prefix="/analyst", tags=["analyst"])
EDITABLE = ("draft", "changes")
CORRECTABLE = ("pending", "review", "live")
CLAIM_DAYS = 7
LIMITS = {"Duplicate check": "duplicateChecksPerDay", "Entry submitted": "submissionsPerDay", "Stats lookup": "statsLookupsPerDay"}
DEFAULT_LIMITS = {"duplicateChecksPerDay": 100, "submissionsPerDay": 60, "statsLookupsPerDay": 200}


def _own(db: Db, me: AnalystMe, creator_id: str) -> Creator:
    creator = db.get(Creator, creator_id)
    # Same answer for "not yours" and "doesn't exist", so ids can't be probed.
    if not creator or creator.created_by != me.uid:
        raise HTTPException(404, "This entry doesn't exist.")
    return creator


def _limit(db: Db, me: AnalystMe, action: str, request: Request) -> None:
    """Counts today's uses of `action` from the audit log; refuses (and alerts once) past the admin's daily limit."""
    key = LIMITS[action]
    cap = {**DEFAULT_LIMITS, **load_settings(db).get("limits", {})}[key]
    today = datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    used = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.actor_id == me.uid, AuditEvent.action == action, AuditEvent.at >= today))
    if used >= cap:
        if used == cap:  # Alert once, then count the refusals so the next one doesn't alert again.
            alert(db, "Daily limit reached", f"{me.name} reached {cap} × {action.lower()} today", request=request)
            audit(db, me.name, "analyst", action, "refused: daily limit", request=request, actor_id=me.uid)
            db.commit()
        raise HTTPException(429, f"You've reached today's limit of {cap}. It resets at midnight.")


def _log(db: Db, me: AnalystMe, action: str, detail: str, request: Request, **meta: Any) -> None:
    audit(db, me.name, "analyst", action, detail, request=request, actor_id=me.uid, meta=meta or None)


def _commit(db: Db) -> None:
    try:
        db.commit()
    except IntegrityError:  # The unique handle index: someone added this creator first.
        db.rollback()
        raise HTTPException(409, DUPLICATE)


@router.get("/dashboard")
def dashboard(me: AnalystMe, db: Db):
    own = list(db.scalars(select(Creator).where(Creator.created_by == me.uid)))
    moves = list(db.execute(
        select(EntryHistory.to_status, EntryHistory.from_status, EntryHistory.at).join(Creator, Creator.id == EntryHistory.creator_id)
        .where(Creator.created_by == me.uid)
    ))
    now = datetime.now(IST)
    today, month = now.replace(hour=0, minute=0, second=0, microsecond=0), now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    def counts(since: datetime) -> dict:
        def n(to: str, frm: tuple = ()):
            return sum(m.to_status == to and m.at >= since and (not frm or m.from_status in frm) for m in moves)
        return {
            "drafts": sum(c.status == "draft" and c.added_at >= since for c in own),
            # A resubmit after "needs changes" isn't a new submission.
            "submitted": n("pending", ("draft",)), "approved": n("live", ("pending", "review")),
            "sentBack": n("changes"), "rejected": n("rejected"),
        }

    t = db.scalar(select(Analyst).where(Analyst.email == (me.email or "").lower()))
    decided = [c for c in own if c.status in ("live", "inactive", "rejected")]
    approved = sum(c.status != "rejected" for c in decided)
    m = counts(month)
    return {
        "today": counts(today), "month": m,
        "approvalRate": round(approved / len(decided) * 100) if decided else None,
        "target": {"daily": t.target_daily if t else 5, "monthly": t.target_monthly if t else 100},
        "perDay": per_day((x.at for x in moves if x.to_status == "pending" and x.from_status == "draft"), 14),
        "needsChanges": sum(c.status == "changes" for c in own),
    }


@router.get("/entries")
def entries(me: AnalystMe, db: Db, status: str | None = None):
    q = select(Creator).where(Creator.created_by == me.uid).order_by(Creator.added_at.desc())
    return fulls(db, list(db.scalars(q.where(Creator.status == status) if status else q)))


@router.get("/entries/{creator_id}")
def entry(creator_id: str, me: AnalystMe, db: Db, request: Request):
    creator = _own(db, me, creator_id)
    out = fulls(db, [creator])[0].model_dump(by_alias=True)
    if creator.status == "draft":
        # Still being typed: the analyst sees what they typed. After submit only masked values ever leave the server.
        full = vault.decrypt_contacts(db, [creator.id], actor=me.name, role="analyst", reason="own draft", ip=request.client.host if request.client else "")
        out["contacts"] = full[creator.id]
        db.commit()
    out["contactSources"] = vault.sources(db, creator.id)
    out["history"] = [
        {"from": h.from_status, "to": h.to_status, "comment": h.comment, "at": int(h.at.timestamp() * 1000)}
        for h in db.scalars(select(EntryHistory).where(EntryHistory.creator_id == creator.id).order_by(EntryHistory.at))
    ]
    out["corrections"] = [_correction_out(c) for c in db.scalars(select(CorrectionRequest).where(CorrectionRequest.creator_id == creator.id).order_by(CorrectionRequest.at.desc()))]
    return out


@router.post("/entries")
def create(body: EntryIn, me: AnalystMe, db: Db, request: Request):
    require(db, "Add creators", "analyst")
    creator = Creator(id=f"cr_{uuid.uuid4().hex[:12]}", verified_by=me.name or "Analyst", created_by=me.uid, status="draft")
    if body.instagram_url:
        _check_claim(db, me, parse_handle(body.instagram_url) or "")
    apply(db, creator, body, me.uid)
    db.add(EntryHistory(creator_id=creator.id, from_status=None, to_status="draft", actor_id=me.uid))
    _log(db, me, "Draft created", f"@{creator.handle}" if creator.handle else creator.id, request)
    _commit(db)
    return {"id": creator.id}


@router.put("/entries/{creator_id}", status_code=204)
def edit(creator_id: str, body: EntryIn, me: AnalystMe, db: Db, request: Request):
    creator = _own(db, me, creator_id)
    if creator.status not in EDITABLE:
        raise HTTPException(409, "You can edit only drafts and entries sent back to you. Propose a correction instead.")
    if body.instagram_url:
        _check_claim(db, me, parse_handle(body.instagram_url) or "")
    apply(db, creator, body, me.uid)
    _log(db, me, "Entry edited", f"@{creator.handle}", request)
    _commit(db)


def _store_stats(db: Db, creator: Creator) -> None:
    """Fetched on the server at submit, so the numbers a reviewer sees were never typed or sent by the analyst."""
    try:
        s = instagram.fetch(creator.handle)
    except instagram.Unavailable as e:
        creator.stats_unavailable = e.reason[:200]
        return
    creator.stats_unavailable = None
    creator.name = creator.name or s["name"] or creator.handle
    creator.followers, creator.posts = s["followers"], s["mediaCount"]
    creator.engagement_rate, creator.avg_reel_views = s["engagementRate"], s["avgViews"]
    creator.recent_posts = s["posts"]
    snap = db.get(CreatorSnapshot, (creator.id, date.today())) or CreatorSnapshot(creator_id=creator.id, day=date.today())
    snap.followers, snap.avg_reel_views, snap.engagement_rate, snap.media_count, snap.posts = s["followers"], s["avgViews"], s["engagementRate"], s["mediaCount"], s["posts"]
    db.add(snap)


@router.post("/entries/{creator_id}/submit", status_code=204)
def submit(creator_id: str, me: AnalystMe, db: Db, request: Request):
    require(db, "Add creators", "analyst")
    creator = _own(db, me, creator_id)
    if creator.status not in EDITABLE:
        raise HTTPException(409, "This entry has already been submitted.")
    if creator.handle:
        _store_stats(db, creator)
    with elevated(db):  # Duplicates are checked across every analyst's entries; only a yes/no comes back.
        errors = submit_errors(db, creator)
        if DUPLICATE not in errors and vault.shares_contact(db, creator.id):
            errors.append(DUPLICATE)
    if errors:
        db.rollback()
        raise HTTPException(422, " ".join(errors))
    _limit(db, me, "Entry submitted", request)
    creator.flags = quality_flags(creator, load_settings(db), vault.sources(db, creator.id))
    creator.field_comments = {}
    creator.added_at = creator.added_at if creator.status == "changes" else datetime.now(timezone.utc)
    move(db, creator, "pending", me.uid)
    for lead in db.scalars(select(Lead).where(Lead.analyst_id == me.uid, Lead.instagram_handle == creator.handle)):
        lead.stage = "submitted"
    _log(db, me, "Entry submitted", f"@{creator.handle}", request)
    _commit(db)


class CheckIn(BaseModel):
    handle: str | None = Field(default=None, max_length=300)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=30)
    exclude: str | None = None  # The entry being edited, so it doesn't match itself.


@router.post("/check")
def check(body: CheckIn, me: AnalystMe, db: Db, request: Request):
    """Live duplicate check. Returns only yes/no and a fixed message: never anything about the existing record."""
    if body.exclude:
        _own(db, me, body.exclude)
    _limit(db, me, "Duplicate check", request)
    _log(db, me, "Duplicate check", ", ".join(k for k in ("handle", "email", "phone") if getattr(body, k)), request)
    db.commit()
    with elevated(db):
        if body.handle:
            if not (h := parse_handle(body.handle)):
                return {"duplicate": False, "message": "This isn't a valid Instagram profile link."}
            if handle_taken(db, h, exclude=body.exclude):
                return {"duplicate": True, "message": DUPLICATE}
            if _claimed_by_other(db, me, h):
                return {"duplicate": True, "message": "Claimed by another analyst."}
        for kind in ("email", "phone"):
            value = getattr(body, kind)
            if value and not vault.valid(kind, value) and vault.duplicate(db, kind, value, exclude=body.exclude):
                return {"duplicate": True, "message": DUPLICATE}
    return {"duplicate": False, "message": ""}


@router.get("/stats")
def stats(url: str, me: AnalystMe, db: Db, request: Request):
    """The preview card after a link is pasted. Public numbers only."""
    if not (handle := parse_handle(url)):
        raise HTTPException(422, "This isn't a valid Instagram profile link.")
    _limit(db, me, "Stats lookup", request)
    _log(db, me, "Stats lookup", f"@{handle}", request)
    db.commit()
    try:
        return {"available": True, **instagram.fetch(handle)}
    except instagram.Unavailable as e:
        kind, _, message = e.reason.partition(":")
        return {"available": False, "reason": kind, "message": message.strip()}


# Corrections ----------------------------------------------------------------------------------------------------------

CORRECTABLE_FIELDS = set(EntryIn.model_fields) - {"contacts"} | {f"contacts.{t}" for t in vault.TYPES}
PUBLIC = {"instagram_url", "youtube_url", "niches", "sub_niche", "content_types", "languages", "city", "state", "gender", "name"}


class CorrectionIn(BaseModel):
    field: str
    value: Any
    source: Literal["creator", "agency", "bio", "other"] = "creator"
    reason: str = Field(min_length=3, max_length=2000)


def _validated(field: str, value: Any, source: str) -> EntryIn:
    """The proposed value, checked exactly as the form would check it."""
    try:
        if field.startswith("contacts."):
            kind = field.split(".", 1)[1]
            if why := vault.valid(kind, str(value)):
                raise HTTPException(422, why)
            return EntryIn(contacts={kind: {"value": str(value), "source": source}})
        return EntryIn(**{field: value})
    except ValidationError:
        raise HTTPException(422, "This value isn't valid for that field.")


def _correction_out(c: CorrectionRequest) -> dict:
    return {
        "id": c.id, "creatorId": c.creator_id, "field": c.field, "reason": c.reason, "status": c.status, "comment": c.comment,
        "at": int(c.at.timestamp() * 1000), "decidedAt": c.decided_at and int(c.decided_at.timestamp() * 1000),
        # A proposed contact is never sent back, even to the analyst who typed it.
        "value": c.new_value.get("masked") if "encrypted" in c.new_value else c.new_value.get("value"),
    }


@router.post("/entries/{creator_id}/corrections", status_code=204)
def propose(creator_id: str, body: CorrectionIn, me: AnalystMe, db: Db, request: Request):
    creator = _own(db, me, creator_id)
    if creator.status not in CORRECTABLE:
        raise HTTPException(409, "Corrections are for submitted and live entries. Edit drafts directly.")
    field = body.field if body.field.startswith("contacts.") else {**{f: f for f in EntryIn.model_fields}, **{EntryIn.model_fields[f].alias: f for f in EntryIn.model_fields}}.get(body.field, "")
    if field not in CORRECTABLE_FIELDS:
        raise HTTPException(422, "This field can't be corrected.")
    _validated(field, body.value, body.source)
    rid = f"cq_{uuid.uuid4().hex[:12]}"
    if field.startswith("contacts."):
        kind = field.split(".", 1)[1]
        value = {"encrypted": vault.encrypt(rid, kind, str(body.value)), "masked": vault.mask(kind, str(body.value)), "source": body.source}
    else:
        value = {"value": body.value}
    db.add(CorrectionRequest(id=rid, creator_id=creator.id, field=field, new_value=value, reason=body.reason.strip(), requested_by=me.uid))
    _log(db, me, "Correction proposed", f"@{creator.handle}: {field}", request)
    db.commit()


@router.get("/corrections")
def corrections(me: AnalystMe, db: Db):
    return [_correction_out(c) for c in db.scalars(select(CorrectionRequest).where(CorrectionRequest.requested_by == me.uid).order_by(CorrectionRequest.at.desc()).limit(200))]


# Leads ----------------------------------------------------------------------------------------------------------------

STAGES = ("to_contact", "contacted", "replied", "agreed", "submitted")


def _claimed_by_other(db: Db, me: AnalystMe, handle: str) -> bool:
    now = datetime.now(timezone.utc)
    return db.scalar(select(Lead.id).where(Lead.instagram_handle == handle, Lead.analyst_id != me.uid, Lead.claimed_until > now, Lead.stage != "submitted").limit(1)) is not None


def _check_claim(db: Db, me: AnalystMe, handle: str) -> None:
    if handle and _claimed_by_other(db, me, handle):
        raise HTTPException(409, "Claimed by another analyst.")


class LeadIn(BaseModel):
    handle: str = Field(max_length=300)
    note: str = Field(default="", max_length=2000)


class LeadPatch(BaseModel):
    stage: Literal[STAGES] | None = None  # type: ignore[valid-type]
    note: str | None = Field(default=None, max_length=2000)


def _lead_out(lead: Lead) -> dict:
    return {"id": lead.id, "handle": lead.instagram_handle, "stage": lead.stage, "note": lead.note, "claimedUntil": int(lead.claimed_until.timestamp() * 1000)}


@router.get("/leads")
def leads(me: AnalystMe, db: Db):
    return [_lead_out(x) for x in db.scalars(select(Lead).where(Lead.analyst_id == me.uid).order_by(Lead.created_at.desc()))]


@router.post("/leads")
def claim(body: LeadIn, me: AnalystMe, db: Db, request: Request):
    if not (handle := parse_handle(body.handle)):
        raise HTTPException(422, "This isn't a valid Instagram profile link.")
    with elevated(db):
        if handle_taken(db, handle):
            raise HTTPException(409, DUPLICATE)
        _check_claim(db, me, handle)
    until = datetime.now(timezone.utc) + timedelta(days=CLAIM_DAYS)
    lead = db.scalar(select(Lead).where(Lead.analyst_id == me.uid, Lead.instagram_handle == handle))
    if lead:
        lead.claimed_until = until
    else:
        db.add(lead := Lead(id=f"ld_{uuid.uuid4().hex[:12]}", instagram_handle=handle, analyst_id=me.uid, note=body.note, claimed_until=until))
    _log(db, me, "Lead claimed", f"@{handle}", request)
    db.commit()
    return _lead_out(lead)


@router.patch("/leads/{lead_id}")
def update_lead(lead_id: str, body: LeadPatch, me: AnalystMe, db: Db):
    lead = db.get(Lead, lead_id)
    if not lead or lead.analyst_id != me.uid:
        raise HTTPException(404, "This lead doesn't exist.")
    if body.stage:
        lead.stage = body.stage
        lead.claimed_until = max(lead.claimed_until, datetime.now(timezone.utc) + timedelta(days=CLAIM_DAYS))  # Activity renews the claim.
    if body.note is not None:
        lead.note = body.note
    db.commit()
    return _lead_out(lead)


@router.get("/guide")
def guide(_: AnalystMe, db: Db):
    """Read-only: the niche list, outreach templates and guidelines the admin wrote."""
    s = load_settings(db)
    return {"niches": s.get("niches", []), "templates": s.get("templates", []), "guidelines": s.get("guidelines", "")}
