from datetime import date, datetime
from typing import Any

from sqlalchemy import BigInteger, Date, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

Json = dict[str, Any]
Now = DateTime(timezone=True)


class Client(Base):
    """A brand or agency account. Credits live here; unlocks and orders explain every change."""

    __tablename__ = "clients"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    company: Mapped[str] = mapped_column(String(200))
    type: Mapped[str] = mapped_column(String(10), default="Brand")  # Brand | Agency
    plan: Mapped[str] = mapped_column(String(20), default="Starter")
    credits: Mapped[int] = mapped_column(Integer, default=0)
    seats: Mapped[int] = mapped_column(Integer, default=2)
    status: Mapped[str] = mapped_column(String(10), default="active")  # active | limited | suspended
    last_active_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class Profile(Base):
    """One per Firebase user. Analyst and admin roles are set by hand in the database."""

    __tablename__ = "profiles"
    uid: Mapped[str] = mapped_column(String(128), primary_key=True)
    email: Mapped[str | None] = mapped_column(String(320))
    name: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(String(20))
    role: Mapped[str] = mapped_column(String(10), default="client")  # client | analyst | admin
    client_id: Mapped[str | None] = mapped_column(ForeignKey("clients.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(Now)  # When notifications were last opened.


class Member(Base):
    """A brand's team, including invites not yet accepted. Signing in with an invited, verified email joins that brand."""

    __tablename__ = "members"
    __table_args__ = (UniqueConstraint("client_id", "email"),)
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), index=True)  # Stored lower-case.
    role: Mapped[str] = mapped_column(String(10), default="Member")  # Owner | Member
    status: Mapped[str] = mapped_column(String(10), default="invited")  # active | invited


class Analyst(Base):
    """Our data team. Signing in with a listed, verified email makes that person an analyst."""

    __tablename__ = "analysts"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True)  # Stored lower-case.
    avg_minutes: Mapped[int] = mapped_column(Integer, default=0)
    weekly_target: Mapped[int] = mapped_column(Integer, default=10)
    status: Mapped[str] = mapped_column(String(10), default="invited")  # active | invited


class Creator(Base):
    """Public numbers only. Contact details are in CreatorContact, so a query here can never leak them."""

    __tablename__ = "creators"
    # One record per handle, except rejected ones, which can be submitted again.
    __table_args__ = (Index("uq_creators_handle", func.lower(text("handle")), unique=True, postgresql_where=text("status <> 'rejected'")),)
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    handle: Mapped[str] = mapped_column(String(100), index=True)
    platform: Mapped[str] = mapped_column(String(20), default="instagram")
    category: Mapped[str] = mapped_column(String(40), index=True)
    city: Mapped[str] = mapped_column(String(60), index=True)
    tier: Mapped[str] = mapped_column(String(10))
    languages: Mapped[list[str]] = mapped_column(JSONB, default=list)
    gender: Mapped[str] = mapped_column(String(12))
    followers: Mapped[int] = mapped_column(BigInteger, index=True)
    posts: Mapped[int] = mapped_column(Integer)
    # Null means the source doesn't give this number. Never fill it with a guess.
    avg_reel_views: Mapped[int | None] = mapped_column(BigInteger)
    engagement_rate: Mapped[float | None] = mapped_column(Float)
    fake_follower_pct: Mapped[float | None] = mapped_column(Float)
    quality_score: Mapped[int | None] = mapped_column(Integer, index=True)
    follower_growth_30d: Mapped[float | None] = mapped_column(Float)
    rate_per_reel: Mapped[int] = mapped_column(Integer)
    rate_per_story: Mapped[int] = mapped_column(Integer, default=0)
    is_rising: Mapped[bool] = mapped_column(default=False)
    recent_posts: Mapped[list[Json]] = mapped_column(JSONB, default=list)
    verified_by: Mapped[str] = mapped_column(String(200))
    last_verified_at: Mapped[datetime] = mapped_column(Now)
    added_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    status: Mapped[str] = mapped_column(String(10), default="pending", index=True)  # pending | changes | live | rejected | inactive
    review_comment: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(Now)
    report: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # {reason, at} from a client. SQL NULL when cleared.


class CreatorContact(Base):
    __tablename__ = "creator_contacts"
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id", ondelete="CASCADE"), primary_key=True)
    email: Mapped[str] = mapped_column(String(320), default="")
    phone: Mapped[str] = mapped_column(String(30), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    dm_proof: Mapped[str] = mapped_column(Text, default="")


class CreatorSnapshot(Base):
    """One row per creator per day, written by the daily refresh. Trend charts and the score read these."""

    __tablename__ = "creator_snapshots"
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    followers: Mapped[int] = mapped_column(BigInteger)
    avg_reel_views: Mapped[int | None] = mapped_column(BigInteger)
    engagement_rate: Mapped[float | None] = mapped_column(Float)


class Unlock(Base):
    # The primary key stops a client paying twice for the same creator.
    __tablename__ = "unlocks"
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), primary_key=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), primary_key=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)
    via: Mapped[str] = mapped_column(String(10), default="single")  # single | list


class Shortlist(Base):
    __tablename__ = "shortlists"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class ShortlistItem(Base):
    __tablename__ = "shortlist_items"
    list_id: Mapped[str] = mapped_column(ForeignKey("shortlists.id", ondelete="CASCADE"), primary_key=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), primary_key=True)
    note: Mapped[str] = mapped_column(Text, default="")
    added_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())  # Keeps the list in the order creators were added.


class ListRequest(Base):
    """Holds its own copy of the creator ids, so the admin approves exactly what the client gets."""

    __tablename__ = "list_requests"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    list_id: Mapped[str] = mapped_column(ForeignKey("shortlists.id", ondelete="SET NULL"), nullable=True, index=True)
    list_name: Mapped[str] = mapped_column(String(200))
    creator_ids: Mapped[list[str]] = mapped_column(JSONB)
    campaign: Mapped[str] = mapped_column(String(200))
    purpose: Mapped[str] = mapped_column(Text)
    start_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending | approved | rejected
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    comment: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(Now)


class SavedSearch(Base):
    __tablename__ = "saved_searches"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    filters: Mapped[Json] = mapped_column(JSONB)


class Order(Base):
    """A Razorpay order. Credits are added once, when the verified webhook marks it paid."""

    __tablename__ = "orders"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)  # Razorpay order id
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    payment_id: Mapped[str | None] = mapped_column(String(40), unique=True)
    item: Mapped[str] = mapped_column(String(200))
    credits: Mapped[int] = mapped_column(Integer)
    amount_paise: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(10), default="created")  # created | paid | failed
    invoice_no: Mapped[str | None] = mapped_column(String(30), unique=True)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)
    actor: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(10))
    action: Mapped[str] = mapped_column(String(100))
    detail: Mapped[str] = mapped_column(Text)
    ip: Mapped[str] = mapped_column(String(45), default="")


class SearchEvent(Base):
    """Every search a client runs, for the admin's most-used filters."""

    __tablename__ = "search_events"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    filters: Mapped[Json] = mapped_column(JSONB)
    results: Mapped[int] = mapped_column(Integer)


class Settings(Base):
    """A single row (id 1) of admin-editable settings: plans, prices, unlock limits, permissions."""

    __tablename__ = "settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    data: Mapped[Json] = mapped_column(JSONB)
