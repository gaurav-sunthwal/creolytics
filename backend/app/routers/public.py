"""What the public website needs without an account: the contact and demo forms, and the reel rate calculator."""

import uuid
from datetime import date as Date
from datetime import datetime, timedelta, timezone
from statistics import quantiles
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, EmailStr, Field, StringConstraints, model_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.estimate import SHARE_OF_REEL, tidy, typical_rates
from app.models import Creator, WebsiteMessage
from app.rules import real_rate

router = APIRouter(prefix="/public", tags=["public website"])
Db = Annotated[Session, Depends(get_db)]
Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]

# Below this many real prices, a range could give one creator's price away.
ENOUGH = 10
PER_EMAIL, PER_DAY = 5, 300


class MessageIn(BaseModel):
    kind: Literal["contact", "demo"]
    name: Line = Field(min_length=2)
    email: EmailStr
    company: Line = ""
    message: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] = ""
    date: Date | None = None
    time: Annotated[str, StringConstraints(max_length=20)] = ""

    @model_validator(mode="after")
    def complete(self):
        if self.kind == "contact" and len(self.message) < 10:
            raise ValueError("Write at least a short sentence.")
        if self.kind == "demo" and not (self.company and self.date and self.time):
            raise ValueError("A demo needs a company, a date and a time.")
        return self


@router.post("/messages", status_code=204)
def send(body: MessageIn, db: Db):
    email = body.email.lower()
    since = datetime.now(timezone.utc) - timedelta(days=1)
    # shortcut: a daily cap for everyone together, so a flood could block real messages for a day. Add a captcha if that happens.
    total, mine = db.execute(select(func.count(), func.count().filter(WebsiteMessage.email == email)).where(WebsiteMessage.at >= since)).one()
    if mine >= PER_EMAIL or total >= PER_DAY:
        raise HTTPException(429, "We've already got several messages today. Try again tomorrow.")
    db.add(WebsiteMessage(
        id=f"ms_{uuid.uuid4().hex[:12]}", kind=body.kind, name=body.name, email=email, company=body.company, message=body.message,
        wanted=f"{body.date.isoformat()} {body.time}" if body.kind == "demo" else "",
    ))
    db.commit()


@router.get("/reel-rate")
def reel_rate(
    category: Annotated[str, Query(min_length=1, max_length=40)], followers: Annotated[int, Query(ge=10_000, le=100_000_000)], db: Db, response: Response,
):
    """A usual price for one reel and one story. Real prices when enough similar creators gave one, else the published market range."""
    response.headers["Cache-Control"] = "public, max-age=3600"
    similar = select(Creator).where(
        Creator.status == "live", Creator.platform == "instagram", Creator.category == category,
        Creator.followers.between(followers // 2, followers * 2), Creator.rate_per_reel > 0,
    )
    prices = [c.rate_per_reel for c in db.scalars(similar) if real_rate(c)]
    if len(prices) >= ENOUGH:
        low, _, high = quantiles(prices, n=4)
        reel = [tidy(low), tidy(high)]
        return {"source": "creators", "count": len(prices), "reel": reel, "story": [tidy(n * SHARE_OF_REEL["story"]) for n in reel]}
    usual = typical_rates("instagram", followers)
    return {"source": "market", "count": 0, **{k: [usual[k]["min"], usual[k]["max"]] for k in ("reel", "story")}}
