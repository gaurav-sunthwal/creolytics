"""Shared helpers for building responses."""

from collections.abc import Iterable
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuditEvent, Creator, CreatorContact
from app.schemas import CreatorFull

IST = ZoneInfo("Asia/Kolkata")  # Day and month boundaries follow Indian time, not the server's.


def ms(d: datetime | None) -> int | None:
    return None if d is None else int(d.timestamp() * 1000)


def fulls(db: Session, creators: list[Creator]) -> list[CreatorFull]:
    """Creators with their contact details, loaded in one query."""
    ids = [c.id for c in creators]
    contacts = {x.creator_id: x for x in db.scalars(select(CreatorContact).where(CreatorContact.creator_id.in_(ids)))} if ids else {}
    out = []
    for c in creators:
        x = contacts.get(c.id)
        base = {f: getattr(c, f) for f in CreatorFull.model_fields if hasattr(c, f)}
        out.append(CreatorFull(**base, **({"email": x.email, "phone": x.phone, "notes": x.notes, "dm_proof": x.dm_proof} if x else {})))
    return out


def per_day(times: Iterable[datetime], days: int) -> list[dict]:
    """Counts per calendar day (Indian time) for the last `days` days, oldest first."""
    today = datetime.now(IST).date()
    counts = {today - timedelta(days=i): 0 for i in range(days)}
    for t in times:
        d = t.astimezone(IST).date()
        if d in counts:
            counts[d] += 1
    return [{"day": f"{d.day} {d.strftime('%b')}", "count": counts[d]} for d in sorted(counts)]


def months_back(n: int) -> list[tuple[int, int]]:
    """(year, month) for the last n months, oldest first, ending with this month."""
    now = datetime.now(IST)
    y, m = now.year, now.month
    out = []
    for _ in range(n):
        out.append((y, m))
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return out[::-1]


def log(db: Session, actor: str, role: str, action: str, detail: str, request: Request | None = None) -> None:
    db.add(AuditEvent(actor=actor, role=role, action=action, detail=detail, ip=request.client.host if request and request.client else ""))


def plural(n: int, word: str) -> str:
    return f"{n} {word}{'' if n == 1 else 's'}"
