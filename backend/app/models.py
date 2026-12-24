from datetime import date, datetime
from typing import Any

from sqlalchemy import BigInteger, Boolean, Computed, Date, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint, false, func, text
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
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
    plan: Mapped[str] = mapped_column(String(20), default="Basic")
    credits: Mapped[int] = mapped_column(Integer, default=0)
    seats: Mapped[int] = mapped_column(Integer, default=2)
    status: Mapped[str] = mapped_column(String(10), default="active")  # active | limited | suspended
    job_role: Mapped[str | None] = mapped_column(String(60))  # Of the person who signed up, in their words if they chose Other.
    needs_setup: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())  # Signed up, and hasn't given their role yet.
    last_active_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class Profile(Base):
    """One per Firebase user. Analyst and admin roles are set by hand in the database."""

    __tablename__ = "profiles"
    uid: Mapped[str] = mapped_column(String(128), primary_key=True)
    email: Mapped[str | None] = mapped_column(String(320))
    name: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(String(20))
    role: Mapped[str] = mapped_column(String(10), default="client")  # client | creator | analyst | admin
    client_id: Mapped[str | None] = mapped_column(ForeignKey("clients.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(Now)  # When notifications were last opened.
    status: Mapped[str] = mapped_column(String(10), default="active", server_default="active")  # active | suspended
    last_seen_at: Mapped[datetime | None] = mapped_column(Now)  # For the idle timeout; written at most once a minute.
    last_auth_at: Mapped[datetime | None] = mapped_column(Now)  # Firebase auth_time of the last sign-in we saw.
    whatsapp: Mapped[str | None] = mapped_column(String(20))  # Where their alerts go, as +91 and ten digits. Null: they haven't turned them on.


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
    monthly_credits: Mapped[int | None] = mapped_column(Integer)  # Most credits this person may spend in a calendar month. Null: no limit.


class Analyst(Base):
    """Our data team. Signing in with a listed, verified email makes that person an analyst."""

    __tablename__ = "analysts"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True)  # Stored lower-case.
    avg_minutes: Mapped[int] = mapped_column(Integer, default=0)
    weekly_target: Mapped[int] = mapped_column(Integer, default=10)
    target_daily: Mapped[int] = mapped_column(Integer, default=5, server_default="5")
    target_monthly: Mapped[int] = mapped_column(Integer, default=100, server_default="100")
    niches: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")  # Assigned by the admin; empty means any.
    cities: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    status: Mapped[str] = mapped_column(String(10), default="invited")  # active | invited | suspended
    invited_at: Mapped[datetime | None] = mapped_column(Now, server_default=func.now())  # Invites expire after 48 hours.


# What a topic search reads. A change here needs a migration that rebuilds the column.
SEARCH_WORDS = """to_tsvector('english'::regconfig, coalesce(name, '') || ' ' || coalesce(sub_niche, '') || ' ' || coalesce(summary, ''))
 || to_tsvector('english'::regconfig, coalesce(niches, '[]'::jsonb))
 || to_tsvector('english'::regconfig, coalesce(page -> 'bio', '""'::jsonb))
 || to_tsvector('english'::regconfig, coalesce(jsonb_path_query_array(page, '$.posts[*].text'), '[]'::jsonb))"""


class Creator(Base):
    """Public numbers only. Contact details are encrypted in ContactItem, so a query here can never leak them."""

    __tablename__ = "creators"
    # Optional published fields only. Fetch on detail reads, never in discovery batches.
    media_kit: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True), deferred=True)
    # One record per handle and per platform account on each platform. A handle can change; external_id can't.
    __table_args__ = (
        Index("uq_creators_handle", "platform", func.lower(text("handle")), unique=True, postgresql_where=text("status <> 'rejected' AND handle <> ''")),
        Index("uq_creators_external_id", "platform", "external_id", unique=True),
        Index("ix_creators_search_words", "search_words", postgresql_using="gin"),
    )
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), default="")
    handle: Mapped[str] = mapped_column(String(100), index=True, default="")
    platform: Mapped[str] = mapped_column(String(20), default="instagram")
    category: Mapped[str] = mapped_column(String(40), index=True, default="")
    city: Mapped[str] = mapped_column(String(60), index=True, default="")
    tier: Mapped[str] = mapped_column(String(10), default="")
    languages: Mapped[list[str]] = mapped_column(JSONB, default=list)
    gender: Mapped[str] = mapped_column(String(12), default="")
    followers: Mapped[int] = mapped_column(BigInteger, index=True, default=0)
    posts: Mapped[int] = mapped_column(Integer, default=0)
    # Null means the source doesn't give this number. Never fill it with a guess.
    avg_reel_views: Mapped[int | None] = mapped_column(BigInteger)
    engagement_rate: Mapped[float | None] = mapped_column(Float)
    fake_follower_pct: Mapped[float | None] = mapped_column(Float)
    quality_score: Mapped[int | None] = mapped_column(Integer, index=True)
    follower_growth_30d: Mapped[float | None] = mapped_column(Float)
    rate_per_reel: Mapped[int] = mapped_column(Integer, default=0)
    rate_per_story: Mapped[int] = mapped_column(Integer, default=0)
    is_rising: Mapped[bool] = mapped_column(default=False)
    recent_posts: Mapped[list[Json]] = mapped_column(JSONB, default=list)
    verified_by: Mapped[str] = mapped_column(String(200))  # Display name, shown to clients.
    last_verified_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    added_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    # draft | pending (submitted) | review (in review) | changes (needs changes) | live | rejected | inactive (archived)
    status: Mapped[str] = mapped_column(String(10), default="draft", index=True)
    review_comment: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(Now)
    # Who owns the entry: an analyst sees only rows where this is their uid. Row-level security enforces it too.
    created_by: Mapped[str | None] = mapped_column(String(128), index=True)
    approved_by: Mapped[str | None] = mapped_column(String(128))
    approved_at: Mapped[datetime | None] = mapped_column(Now)
    archived_at: Mapped[datetime | None] = mapped_column(Now)
    instagram_url: Mapped[str | None] = mapped_column(String(300))
    youtube_url: Mapped[str | None] = mapped_column(String(300))
    niches: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    sub_niche: Mapped[str] = mapped_column(String(100), default="", server_default="")
    content_types: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    state: Mapped[str] = mapped_column(String(60), default="", server_default="")
    payment_types: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    rate_card: Mapped[Json] = mapped_column(JSONB, default=dict, server_default="{}")  # {reel|story|post|youtube: {min, max}} in INR
    collabs: Mapped[list[Json]] = mapped_column(JSONB, default=list, server_default="[]")  # [{brand, link}]
    consent: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # {given, date, method}
    stats_unavailable: Mapped[str | None] = mapped_column(String(200))  # Why Business Discovery had no data; null when it did.
    flags: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")  # Quality warnings for the reviewer.
    field_comments: Mapped[Json] = mapped_column(JSONB, default=dict, server_default="{}")  # Send-back comment per field.
    report: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # {reason, at} from a client. SQL NULL when cleared.
    # Link-only creators (analyst portal v2). external_id is set only on these: their numbers came from the platform's API.
    external_id: Mapped[str | None] = mapped_column(String(64))
    profile_url: Mapped[str | None] = mapped_column(String(300))
    website: Mapped[str] = mapped_column(String(300), default="", server_default="")  # The link in their public profile.
    secondary_category: Mapped[str] = mapped_column(String(40), default="", server_default="")
    summary: Mapped[str] = mapped_column(Text, default="", server_default="")
    metrics: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # app.metrics.compute
    ai: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # {category, confidence, isBrand, model, at}: what the model said, kept when an admin changes it.
    # Fields filled with an estimate that nobody has corrected yet: city, state, gender, paymentTypes, collabs, rate.reel ...
    estimated: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    stats_at: Mapped[datetime | None] = mapped_column(Now, index=True)  # When the platform last answered.
    refresh_failures: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # In a row. Each one doubles the wait, up to 14 days.
    refresh_tried_at: Mapped[datetime | None] = mapped_column(Now)
    # What the creator told us on their own link: {at, rates: {reel: 25000}, audience: {women, men, ages: {"18-24": 40}, cities: [{name, pct}]}}.
    shared: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))
    # Their public page as of stats_at: {avatar, bio, posts: [...]}. It names the creator, so clients get it only after an unlock.
    page: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))
    search_words: Mapped[str | None] = mapped_column(TSVECTOR, Computed(SEARCH_WORDS, persisted=True), deferred=True)


class CreatorLink(Base):
    """A one-time link for a creator to share their details. We keep only the token's hash, so a copy of this table opens nothing."""

    __tablename__ = "creator_links"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), index=True)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(Now)
    used_at: Mapped[datetime | None] = mapped_column(Now)


class CreatorContact(Base):
    """Internal notes. The contact details themselves are encrypted in ContactItem."""

    __tablename__ = "creator_contacts"
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id", ondelete="CASCADE"), primary_key=True)
    notes: Mapped[str] = mapped_column(Text, default="")
    dm_proof: Mapped[str] = mapped_column(Text, default="")


class ContactItem(Base):
    """One contact value, encrypted. Read it only through app.contacts."""

    __tablename__ = "contact_items"
    __table_args__ = (UniqueConstraint("creator_id", "type"),)
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), index=True)
    type: Mapped[str] = mapped_column(String(20))  # email | phone | whatsapp | manager_name | manager_email | manager_phone
    value_encrypted: Mapped[str] = mapped_column(Text)
    value_masked: Mapped[str] = mapped_column(String(100))
    blind_index: Mapped[str | None] = mapped_column(String(64), index=True)  # HMAC of the normalised value; creator's own contacts only.
    source: Mapped[str] = mapped_column(String(10), default="creator")  # creator | agency | bio | other
    created_by: Mapped[str | None] = mapped_column(String(128))


class EntryHistory(Base):
    __tablename__ = "entry_history"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), index=True)
    from_status: Mapped[str | None] = mapped_column(String(10))
    to_status: Mapped[str] = mapped_column(String(10))
    actor_id: Mapped[str] = mapped_column(String(128))
    comment: Mapped[str | None] = mapped_column(Text)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class CorrectionRequest(Base):
    __tablename__ = "correction_requests"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), index=True)
    field: Mapped[str] = mapped_column(String(40))
    new_value: Mapped[Json] = mapped_column(JSONB)  # {"value": ...}; a contact's value is stored encrypted ({"encrypted": ...}).
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending | approved | rejected
    requested_by: Mapped[str] = mapped_column(String(128), index=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(128))
    comment: Mapped[str | None] = mapped_column(Text)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    decided_at: Mapped[datetime | None] = mapped_column(Now)


class Lead(Base):
    """An analyst's claim on a handle they are contacting. Locks it from other analysts until claimed_until."""

    __tablename__ = "leads"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    instagram_handle: Mapped[str] = mapped_column(String(100), index=True)
    analyst_id: Mapped[str] = mapped_column(String(128), index=True)
    stage: Mapped[str] = mapped_column(String(12), default="to_contact")  # to_contact | contacted | replied | agreed | submitted
    note: Mapped[str] = mapped_column(Text, default="")
    claimed_until: Mapped[datetime] = mapped_column(Now)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class CreatorSnapshot(Base):
    """One row per creator per day, written by the daily refresh. Trend charts and the score read these."""

    __tablename__ = "creator_snapshots"
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    followers: Mapped[int] = mapped_column(BigInteger)
    avg_reel_views: Mapped[int | None] = mapped_column(BigInteger)
    engagement_rate: Mapped[float | None] = mapped_column(Float)
    media_count: Mapped[int | None] = mapped_column(Integer)
    posts: Mapped[list[Json] | None] = mapped_column(JSONB)  # Recent posts as Business Discovery returned them.


class Benchmark(Base):
    """What is usual for creators of one size, per platform and category ("All" for every category). Rebuilt weekly by app.jobs
    benchmarks from live creators' measured numbers, and only where at least 30 creators have the number (app.metrics.MIN_SAMPLE)."""

    __tablename__ = "benchmarks"
    platform: Mapped[str] = mapped_column(String(20), primary_key=True)
    category: Mapped[str] = mapped_column(String(40), primary_key=True)
    size: Mapped[str] = mapped_column(String(10), primary_key=True)  # app.metrics.SIZES
    metric: Mapped[str] = mapped_column(String(30), primary_key=True)  # engagement | median_views | views_per_follower | comments_per_like
    p5: Mapped[float] = mapped_column(Float)
    p10: Mapped[float] = mapped_column(Float)
    p25: Mapped[float] = mapped_column(Float)
    p50: Mapped[float] = mapped_column(Float)
    p75: Mapped[float] = mapped_column(Float)
    p95: Mapped[float] = mapped_column(Float)
    sample_size: Mapped[int] = mapped_column(Integer)
    calculated_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class LookupReading(Base):
    """A follower count read by Look up, one per profile per day. The profile needn't be in our database."""

    __tablename__ = "lookup_readings"
    platform: Mapped[str] = mapped_column(String(20), primary_key=True)
    handle: Mapped[str] = mapped_column(String(100), primary_key=True)  # Lower-case.
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    followers: Mapped[int] = mapped_column(BigInteger)


class SavedLookup(Base):
    """What Look up read last for a profile, so the same search is paid for once a day at most. Rows over 30 days old are deleted."""

    __tablename__ = "saved_lookups"
    platform: Mapped[str] = mapped_column(String(20), primary_key=True)
    handle: Mapped[str] = mapped_column(String(100), primary_key=True)  # As searched, lower-case.
    result: Mapped[Json] = mapped_column(JSONB)  # The sites' own Lookup type: lib/context-dev.ts.
    read_at: Mapped[datetime] = mapped_column(Now, index=True)


class WebsiteMessage(Base):
    """Sent from the contact or demo form on the website, by someone with no account."""

    __tablename__ = "website_messages"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    kind: Mapped[str] = mapped_column(String(10))  # contact | demo
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320))
    company: Mapped[str] = mapped_column(String(200), default="", server_default="")
    message: Mapped[str] = mapped_column(Text, default="", server_default="")
    wanted: Mapped[str] = mapped_column(String(40), default="", server_default="")  # The day and time asked for, in Indian time.
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)
    done_at: Mapped[datetime | None] = mapped_column(Now)


class CreatorRequest(Base):
    """A client asked us to add this creator. It is answered once the creator is live, or closed with a reason."""

    __tablename__ = "creator_requests"
    platform: Mapped[str] = mapped_column(String(20), primary_key=True)
    handle: Mapped[str] = mapped_column(String(100), primary_key=True)  # Lower-case.
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), primary_key=True, index=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    closed_at: Mapped[datetime | None] = mapped_column(Now)
    reason: Mapped[str | None] = mapped_column(String(300))


class CreatorAccount(Base):
    """A creator's login and one account they have proved is theirs: a row per platform, so one login can run Instagram and YouTube.

    Design: docs/creator-portal.md. ig_user_id and ig_scoped_id are Instagram's; channel_id is YouTube's. token is that platform's own login.
    """

    __tablename__ = "creator_accounts"
    media_kit: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))
    uid: Mapped[str] = mapped_column(ForeignKey("profiles.uid"), primary_key=True)
    platform: Mapped[str] = mapped_column(String(20), primary_key=True, default="instagram", server_default="instagram")
    channel_id: Mapped[str | None] = mapped_column(String(64), unique=True)  # The same id as Creator.external_id.
    creator_id: Mapped[str | None] = mapped_column(ForeignKey("creators.id"), unique=True)  # Null until they pass the checks.
    handle: Mapped[str] = mapped_column(String(100), default="", server_default="")
    ig_user_id: Mapped[str | None] = mapped_column(String(64), unique=True)  # The same id as Creator.external_id.
    ig_scoped_id: Mapped[str | None] = mapped_column(String(64), index=True)  # The id Meta uses for them in its callbacks to our app.
    proof: Mapped[str | None] = mapped_column(String(10))  # instagram | google | bio (a code in the bio or channel description)
    verified_at: Mapped[datetime | None] = mapped_column(Now)
    code: Mapped[str | None] = mapped_column(String(20))  # To put in their bio. Cleared once seen.
    token: Mapped[str | None] = mapped_column(Text)  # Instagram access token or Google refresh token, encrypted with app.contacts.
    token_expires_at: Mapped[datetime | None] = mapped_column(Now)
    audience_at: Mapped[datetime | None] = mapped_column(Now)
    problem: Mapped[str | None] = mapped_column(String(300))  # Why they aren't listed, in words for them.
    tried_at: Mapped[datetime | None] = mapped_column(Now)  # Last time we asked the platform for them.
    paused_at: Mapped[datetime | None] = mapped_column(Now)  # They hid themselves. Only they can undo it.
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class Campaign(Base):
    """What a brand wants made. Open ones are shown to creators who fit; private ones only to creators who get an offer."""

    __tablename__ = "campaigns"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    title: Mapped[str] = mapped_column(String(100))
    brief: Mapped[str] = mapped_column(Text)
    product_url: Mapped[str] = mapped_column(String(500), default="", server_default="")
    deliverables: Mapped[Json] = mapped_column(JSONB)  # {reel|story|post: how many}
    pay: Mapped[str] = mapped_column(String(10))  # paid | barter | commission
    commission: Mapped[int | None] = mapped_column(Integer)  # Percent of sales, when pay is commission.
    budget_min: Mapped[int | None] = mapped_column(Integer)  # Rupees for one creator, for everything in deliverables.
    budget_max: Mapped[int | None] = mapped_column(Integer)
    categories: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")  # Empty means any, here and below.
    cities: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    languages: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    min_followers: Mapped[int | None] = mapped_column(BigInteger)
    max_followers: Mapped[int | None] = mapped_column(BigInteger)
    apply_by: Mapped[date] = mapped_column(Date)
    go_live: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(10), index=True)  # open | private | closed
    competitors: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")  # Brand handles; a recent post for one is a clash.
    closed_reason: Mapped[str | None] = mapped_column(String(300))  # Set when an admin closed it.
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class Deal(Base):
    """One creator in one campaign, from the first offer or application to the last post. Moves are in app.deals."""

    __tablename__ = "deals"
    __table_args__ = (UniqueConstraint("campaign_id", "creator_id"),)
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id"))
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), index=True)
    started_by: Mapped[str] = mapped_column(String(10))  # brand | creator
    status: Mapped[str] = mapped_column(String(10), default="offered")  # offered | agreed | posted | done | declined | cancelled
    turn: Mapped[str] = mapped_column(String(10))  # While offered: who has to answer.
    price: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # Rupees for everything. 0 for barter, and for commission until the brand reports sales.
    sales: Mapped[int | None] = mapped_column(Integer)  # Commission only: rupees in total, as the brand reported them.
    terms: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # The agreement as it was when accepted. The campaign can change later.
    post_urls: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    report: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))  # {by, text, at}: a problem for our team.
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    agreed_at: Mapped[datetime | None] = mapped_column(Now)
    done_at: Mapped[datetime | None] = mapped_column(Now)
    paid_at: Mapped[datetime | None] = mapped_column(Now)  # The creator said the money arrived.
    brand_seen_at: Mapped[datetime | None] = mapped_column(Now)
    creator_seen_at: Mapped[datetime | None] = mapped_column(Now)


class DealMessage(Base):
    """Everything said and done in a deal, in order. An event is a move, such as an offer; text is what the person typed."""

    __tablename__ = "deal_messages"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    deal_id: Mapped[str] = mapped_column(ForeignKey("deals.id"), index=True)
    by: Mapped[str] = mapped_column(String(10))  # brand | creator
    event: Mapped[str | None] = mapped_column(String(200))
    text: Mapped[str] = mapped_column(Text, default="", server_default="")
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class WhatsappAlert(Base):
    """One WhatsApp message to one person (app.whatsapp). The number isn't kept here, so turning alerts off stops waiting ones too."""

    __tablename__ = "whatsapp_alerts"
    __table_args__ = (Index("ix_whatsapp_alerts_queued", "id", postgresql_where=text("status = 'queued'")),)
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    uid: Mapped[str] = mapped_column(String(128), index=True)
    template: Mapped[str] = mapped_column(String(40))
    ref: Mapped[str] = mapped_column(String(40), index=True)  # The deal or campaign it is about, and the end of its link.
    params: Mapped[list[str]] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(10), default="queued", server_default="queued")  # queued | sent (Meta took it) | failed | skipped
    tries: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    error: Mapped[str | None] = mapped_column(String(300))
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class Submission(Base):
    """One pasted link and what happened to it. The analyst's own list and the admin's counts read this."""

    __tablename__ = "submissions"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    analyst_id: Mapped[str] = mapped_column(String(128), index=True)
    platform: Mapped[str] = mapped_column(String(20))
    handle: Mapped[str] = mapped_column(String(100))
    # saved | review (saved, waiting for an admin) | duplicate | quota_full | below_minimum | idle | not_found | error
    result: Mapped[str] = mapped_column(String(20))
    creator_id: Mapped[str | None] = mapped_column(ForeignKey("creators.id"))
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)


class ApiUsage(Base):
    """Calls to each outside service per day (Indian time), for quotas and the AI budget."""

    __tablename__ = "api_usage"
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    service: Mapped[str] = mapped_column(String(20), primary_key=True)  # instagram | youtube | llm
    calls: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[int] = mapped_column(Integer, default=0)
    units: Mapped[int] = mapped_column(Integer, default=0)
    input_tokens: Mapped[int] = mapped_column(BigInteger, default=0)
    output_tokens: Mapped[int] = mapped_column(BigInteger, default=0)
    cost_inr: Mapped[float] = mapped_column(Float, default=0)


class JobRun(Base):
    __tablename__ = "job_runs"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    job: Mapped[str] = mapped_column(String(20))  # refresh | classify
    started_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(Now)  # Null while running, or if it crashed.
    done: Mapped[int] = mapped_column(Integer, default=0)
    failed: Mapped[int] = mapped_column(Integer, default=0)
    note: Mapped[str] = mapped_column(Text, default="")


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
    campaign_id: Mapped[str | None] = mapped_column(ForeignKey("campaigns.id", ondelete="SET NULL"), index=True)  # A list made for one campaign.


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
    plan: Mapped[str | None] = mapped_column(String(20))  # The plan the client moves to once it's paid.
    credits: Mapped[int] = mapped_column(Integer)
    amount_paise: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(10), default="created")  # created | paid | failed
    invoice_no: Mapped[str | None] = mapped_column(String(30), unique=True)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class AuditEvent(Base):
    __tablename__ = "audit_events"
    __table_args__ = (Index("ix_audit_events_action_actor", "action", "actor_id", "at"),)  # Credits each person spent this month.
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now(), index=True)
    actor: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(10))
    action: Mapped[str] = mapped_column(String(100))
    detail: Mapped[str] = mapped_column(Text)
    ip: Mapped[str] = mapped_column(String(45), default="")
    actor_id: Mapped[str | None] = mapped_column(String(128), index=True)
    user_agent: Mapped[str] = mapped_column(String(400), default="", server_default="")
    meta: Mapped[Json | None] = mapped_column(JSONB(none_as_null=True))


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


class TrackingLink(Base):
    """One short link per creator in a campaign. The brand approves the destination by setting it."""

    __tablename__ = "tracking_links"
    code: Mapped[str] = mapped_column(String(16), primary_key=True)
    deal_id: Mapped[str] = mapped_column(ForeignKey("deals.id"), unique=True)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id"), index=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    destination: Mapped[str] = mapped_column(String(1000))  # http or https only.
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class LinkClick(Base):
    """A visit through a tracked link. visitor is a hash with a salt that changes daily: we never keep the IP address."""

    __tablename__ = "link_clicks"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(ForeignKey("tracking_links.code"), index=True)
    at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
    visitor: Mapped[str] = mapped_column(String(32))
    is_bot: Mapped[bool] = mapped_column(default=False)
    device: Mapped[str] = mapped_column(String(10), default="")


class Conversion(Base):
    """An order the brand reported against a tracked link."""

    __tablename__ = "conversions"
    __table_args__ = (UniqueConstraint("code", "order_ref"),)
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(ForeignKey("tracking_links.code"), index=True)
    order_ref: Mapped[str] = mapped_column(String(100))
    value: Mapped[int] = mapped_column(Integer)  # Rupees.
    occurred_at: Mapped[datetime] = mapped_column(Now)
    is_returned: Mapped[bool] = mapped_column(default=False)


class ReportShare(Base):
    """A read-only link to one campaign's report. Only the token's hash is kept."""

    __tablename__ = "report_shares"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id"), index=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    expires_at: Mapped[datetime] = mapped_column(Now)
    created_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())


class CreatorNote(Base):
    """A brand's own record of a creator: tags, who looks after them, a rating, their own fields and a note. Only that brand sees it."""

    __tablename__ = "creator_notes"
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id", ondelete="CASCADE"), primary_key=True)
    creator_id: Mapped[str] = mapped_column(ForeignKey("creators.id"), primary_key=True)
    tags: Mapped[list[str]] = mapped_column(JSONB, default=list, server_default="[]")
    owner: Mapped[str] = mapped_column(String(200), default="", server_default="")
    rating: Mapped[int | None] = mapped_column(Integer)  # 1 to 5.
    fields: Mapped[Json] = mapped_column(JSONB, default=dict, server_default="{}")
    note: Mapped[str] = mapped_column(Text, default="", server_default="")
    updated_by: Mapped[str] = mapped_column(String(200), default="", server_default="")
    updated_at: Mapped[datetime] = mapped_column(Now, server_default=func.now())
