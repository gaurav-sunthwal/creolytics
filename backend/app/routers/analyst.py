"""The analyst portal: paste a link, and the server fills in the creator. Analysts see and edit only creators they added.

Contacts are always masked here, and the platform's numbers can't be edited. Row-level security repeats "only their own" in Postgres.
"""

import uuid

from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from app import contacts as vault, intake
from app.auth import AnalystMe, Db, load_settings, require, self_managed
from app.creator_input import EntryIn, apply
from app.db import elevated
from app.models import Analyst, AuditEvent, Creator, EntryHistory, Lead, Submission
from app.platforms import ADAPTERS
from app.platforms.instagram import parse as parse_handle
from app.routers import creator_requests
from app.views import IST, alert, audit, fulls, move, ms, per_day

router = APIRouter(prefix="/analyst", tags=["analyst"])
Platform = Literal[tuple(ADAPTERS)]  # type: ignore[valid-type]
ADDED = ("saved", "review")
LIMIT_ALERT = "Alert: Daily limit reached"


def _today() -> datetime:
    return datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)


def _added_today(db: Db, me: AnalystMe) -> int:
    return db.scalar(select(func.count()).select_from(Submission).where(Submission.analyst_id == me.uid, Submission.at >= _today(), Submission.result.in_(ADDED)))


@router.get("/board")
def board(platform: Platform, me: AnalystMe, db: Db):
    recent = db.scalars(select(Submission).where(Submission.analyst_id == me.uid).order_by(Submission.id.desc()).limit(10))
    target = db.scalar(select(Analyst.target_daily).where(Analyst.email == (me.email or "").lower()))
    return {
        "platforms": [{"id": k, "label": a.LABEL} for k, a in ADAPTERS.items()],
        "categories": intake.board(db, intake.config(db), platform),
        "today": _added_today(db, me),
        "target": target,
        "recent": [{"id": s.id, "platform": s.platform, "handle": s.handle, "result": s.result, "creatorId": s.creator_id, "at": ms(s.at)} for s in recent],
    }


class LinkIn(BaseModel):
    platform: Platform
    url: str = Field(min_length=1, max_length=300)


@router.post("/links")
def add_link(body: LinkIn, me: AnalystMe, db: Db, request: Request):
    require(db, "Add creators", "analyst")
    adapter = ADAPTERS[body.platform]
    if not (handle := adapter.parse(body.url)):
        hint = " Open the channel and copy the link with @ in it." if body.platform == "youtube" else ""
        return {"result": "invalid", "message": f"This isn't {'an' if adapter.LABEL[0] in 'AEIO' else 'a'} {adapter.LABEL} profile link.{hint}", "today": _added_today(db, me)}
    # Every link counts towards the limit, so it also limits duplicate checks.
    cap = intake.config(db)["linksPerDay"]
    used = db.scalar(select(func.count()).select_from(Submission).where(Submission.analyst_id == me.uid, Submission.at >= _today()))
    if used >= cap:
        if not db.scalar(select(AuditEvent.id).where(AuditEvent.action == LIMIT_ALERT, AuditEvent.detail.contains(me.uid), AuditEvent.at >= _today()).limit(1)):
            alert(db, "Daily limit reached", f"{me.name} ({me.uid}) submitted {cap} links today", request=request)
            db.commit()
        raise HTTPException(429, f"You've reached today's limit of {cap} links. It resets at midnight.")
    out = intake.add(db, me, body.platform, handle)
    db.add(Submission(analyst_id=me.uid, platform=body.platform, handle=out.handle[:100], result=out.result, creator_id=out.creator_id))
    creator_requests.close(db, body.platform, {handle, out.handle}, out.result, out.message)
    audit(db, me.name or me.uid, "analyst", "Link submitted", f"{adapter.LABEL} @{out.handle}: {out.result}", request=request, actor_id=me.uid)
    db.commit()
    return {"result": out.result, "message": out.message, "today": _added_today(db, me), "creatorId": out.creator_id}


# Their own creators -----------------------------------------------------------------------------------------------------

EDITABLE = ("pending", "review", "changes", "live")


def _own(db: Db, me: AnalystMe, creator_id: str, lock: bool = False) -> Creator:
    creator = db.get(Creator, creator_id, with_for_update=lock)
    # Same answer for "not yours" and "doesn't exist", so ids can't be probed.
    if not creator or creator.created_by != me.uid:
        raise HTTPException(404, "This creator doesn't exist, or someone else added it.")
    return creator


@router.get("/dashboard")
def dashboard(me: AnalystMe, db: Db):
    today = _today()
    month, fortnight = today.replace(day=1), today - timedelta(days=13)
    links = db.execute(select(Submission.result, Submission.at).where(Submission.analyst_id == me.uid, Submission.at >= min(month, fortnight))).all()
    status = dict(db.execute(select(Creator.status, func.count()).where(Creator.created_by == me.uid).group_by(Creator.status)).all())
    target = db.execute(select(Analyst.target_daily, Analyst.target_monthly).where(Analyst.email == (me.email or "").lower())).first()
    live, rejected = status.get("live", 0) + status.get("inactive", 0), status.get("rejected", 0)

    def counts(since: datetime) -> dict:
        results = [r for r, at in links if at >= since]
        added = sum(r in ADDED for r in results)
        return {"added": added, "needsCheck": results.count("review"), "duplicates": results.count("duplicate"), "refused": len(results) - added - results.count("duplicate")}

    return {
        "today": counts(today), "month": counts(month), "live": status.get("live", 0), "waiting": status.get("pending", 0) + status.get("review", 0),
        "needsChanges": status.get("changes", 0), "rejected": rejected,
        "approvalRate": round(live / (live + rejected) * 100) if live + rejected else None,
        "target": {"daily": target.target_daily if target else 5, "monthly": target.target_monthly if target else 100},
        "perDay": per_day((at for r, at in links if r in ADDED), 14),
    }


@router.get("/entries")
def entries(me: AnalystMe, db: Db, status: str | None = None):
    # shortcut: returns all of this analyst's creators; fine into the low thousands. Page it on the server before that.
    q = select(Creator).where(Creator.created_by == me.uid).order_by(Creator.added_at.desc())
    return fulls(db, list(db.scalars(q.where(Creator.status == status) if status else q)))


@router.get("/entries/{creator_id}")
def entry(creator_id: str, me: AnalystMe, db: Db):
    creator = _own(db, me, creator_id)
    return {
        **fulls(db, [creator])[0].model_dump(by_alias=True),
        "contactSources": vault.sources(db, creator.id),
        "history": [
            {"from": h.from_status, "to": h.to_status, "comment": h.comment, "at": ms(h.at)}
            for h in db.scalars(select(EntryHistory).where(EntryHistory.creator_id == creator.id).order_by(EntryHistory.at))
        ],
    }


@router.put("/entries/{creator_id}", status_code=204)
def edit(creator_id: str, body: EntryIn, me: AnalystMe, db: Db, request: Request):
    """Changes go straight in, and the audit log says who changed which fields."""
    require(db, "Add creators", "analyst")
    creator = _own(db, me, creator_id, lock=True)
    if creator.status not in EDITABLE:
        raise HTTPException(409, "This creator was rejected or archived, so it can't be changed.")
    if self_managed(db, creator_id):
        raise HTTPException(409, "This creator has their own login and changes these details themselves.")
    apply(db, creator, body, me.uid)
    audit(db, me.name or me.uid, "analyst", "Creator edited", f"@{creator.handle}: {', '.join(sorted(body.model_fields_set))}", request=request, actor_id=me.uid)
    db.commit()


@router.post("/entries/{creator_id}/submit", status_code=204)
def resubmit(creator_id: str, me: AnalystMe, db: Db, request: Request):
    """Sends a creator the admin returned back to the admin's queue."""
    creator = _own(db, me, creator_id, lock=True)
    if creator.status != "changes":
        raise HTTPException(409, "This creator isn't waiting for changes.")
    creator.field_comments, creator.review_comment = {}, None
    move(db, creator, "pending", me.uid)
    audit(db, me.name or me.uid, "analyst", "Entry submitted", f"@{creator.handle}", request=request, actor_id=me.uid)
    db.commit()


# Leads ----------------------------------------------------------------------------------------------------------------

STAGES = ("to_contact", "contacted", "replied", "agreed", "submitted")
CLAIM_DAYS = 7


class LeadIn(BaseModel):
    handle: str = Field(max_length=300)
    note: str = Field(default="", max_length=2000)


class LeadPatch(BaseModel):
    stage: Literal[STAGES] | None = None  # type: ignore[valid-type]
    note: str | None = Field(default=None, max_length=2000)


def _lead_out(lead: Lead) -> dict:
    return {"id": lead.id, "handle": lead.instagram_handle, "stage": lead.stage, "note": lead.note, "claimedUntil": ms(lead.claimed_until)}


@router.get("/leads")
def leads(me: AnalystMe, db: Db):
    return [_lead_out(x) for x in db.scalars(select(Lead).where(Lead.analyst_id == me.uid).order_by(Lead.created_at.desc()))]


@router.post("/leads")
def claim(body: LeadIn, me: AnalystMe, db: Db, request: Request):
    if not (handle := parse_handle(body.handle)):
        raise HTTPException(422, "This isn't a valid Instagram profile link.")
    # A claim also says whether a handle is known, so it counts towards the same daily limit as links.
    used = db.scalar(select(func.count()).select_from(AuditEvent).where(AuditEvent.actor_id == me.uid, AuditEvent.action == "Lead claimed", AuditEvent.at >= _today()))
    if used >= intake.config(db)["linksPerDay"]:
        raise HTTPException(429, "You've reached today's limit. It resets at midnight.")
    audit(db, me.name or me.uid, "analyst", "Lead claimed", f"@{handle}", request=request, actor_id=me.uid)
    db.commit()
    with elevated(db):
        if intake.known(db, "instagram", handle):
            raise HTTPException(409, intake.DUPLICATE)
        if intake.claimed_by_other(db, me.uid, handle):
            raise HTTPException(409, intake.CLAIMED)
    until = datetime.now(timezone.utc) + timedelta(days=CLAIM_DAYS)
    lead = db.scalar(select(Lead).where(Lead.analyst_id == me.uid, Lead.instagram_handle == handle))
    if lead:
        lead.claimed_until = until
    else:
        db.add(lead := Lead(id=f"ld_{uuid.uuid4().hex[:12]}", instagram_handle=handle, analyst_id=me.uid, stage="to_contact", note=body.note, claimed_until=until))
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
    """Read-only: the categories, outreach templates and guidelines the admin wrote."""
    s = load_settings(db)
    return {"categories": intake.config(db)["categories"], "templates": s.get("templates", []), "guidelines": s.get("guidelines", "")}
