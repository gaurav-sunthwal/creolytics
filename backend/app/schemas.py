from datetime import datetime
from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer
from pydantic.alias_generators import to_camel

# The frontend uses epoch milliseconds everywhere.
Ms = Annotated[datetime, PlainSerializer(lambda d: int(d.timestamp() * 1000), return_type=int)]
# Ids and dates the frontend keeps as text.
Text = Annotated[str, BeforeValidator(str)]


class Out(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class ClientCreator(Out):
    """A creator as a client may see it. Contact details are missing, not just hidden, until it is unlocked."""

    id: str
    name: str
    handle: str
    platform: str
    category: str
    city: str
    tier: str
    languages: list[str]
    gender: str
    followers: int
    posts: int
    avg_reel_views: int | None
    engagement_rate: float | None
    fake_follower_pct: float | None
    quality_score: int | None
    follower_growth_30d: float | None = Field(alias="followerGrowth30d")  # to_camel would give "followerGrowth30D"
    rate_per_reel: int | None
    rate_per_story: int | None
    is_rising: bool
    recent_posts: list[dict[str, Any]]
    verified_by: str
    last_verified_at: Ms
    added_at: Ms
    status: str
    decided_at: Ms | None = None
    estimated: list[str] = []
    summary: str = ""
    content_types: list[str] = []
    brands: list[str] = []  # Named in their sponsored posts.
    median_views: int | None = None
    view_range: list[int] | None = None  # 25th to 75th percentile of recent videos' views.
    ad_views: int | None = None  # Median views of sponsored videos and of the rest. Null when there are too few of either.
    normal_views: int | None = None
    stats_at: Ms | None = None
    score_parts: list[dict[str, Any]] = []  # [{key, points}], points null when not known.
    audience: str | None = None  # clear | check | careful
    best_for: list[str] = []  # Kinds of product that fit, from the AI.
    avatar: str | None = None
    bio: str | None = None  # Public platform text with contact details removed.
    usual: dict[str, Any] | None = None  # {views, engagement} that is usual for creators this size.
    joined: bool = False  # They run their own profile here, so they can get an offer.
    price_confirmed: bool = False  # The creator gave us this price themselves.
    confirmed_rates: dict[str, int] | None = None
    audience_shared: bool = False
    shared: dict[str, Any] | None = None  # {at, audience, source} from the creator; source is "instagram" when Instagram gave it to us with their permission. Only after an unlock.
    analysis: dict[str, Any] | None = None  # The full report (app.score.build). Only after an unlock.
    unlocked: bool
    contacts: list[str] = []  # Which of email and phone are on file. Only after an unlock. The values come one at a time from POST /creators/{id}/contact.
    notes: str | None = None
    also: list["ClientCreator"] = []  # The same person's other platform, live, on one login. Its numbers open when either one is unlocked.
    manager: bool = False  # After an unlock: the contact is the manager's, not the creator's.


class ClientOut(Out):
    id: str
    company: str
    type: str
    plan: str
    credits: int
    seats: int
    status: str
    last_active_at: Ms
    job_role: str | None = None
    needs_setup: bool = False


class Me(Out):
    uid: str
    email: str | None
    name: str | None
    phone: str | None
    phone_verified: bool
    role: str
    client: ClientOut | None


class Benchmark(Out):
    label: str
    average: int
    diff_pct: int
    sample: int


class CreatorSuggestion(Out):
    """One row under the search box while a client types. Public identity only."""
    id: str
    name: str
    handle: str
    avatar: str | None
    category: str
    city: str


class CreatorPage(Out):
    total: int
    items: list[ClientCreator]
    similar_names: bool = False  # Nobody has the exact name typed, so these are close spellings of it.
    widen: dict[str, Any] | None = None  # With no results: {field, total} for the filter that removes the most people.


class CreatorDetail(Out):
    media_kit: dict[str, Any] | None = None
    creator: ClientCreator
    page: dict[str, Any] | None = None  # {bio, posts}: their public page. Only after an unlock.
    reported: bool
    benchmark: Benchmark | None
    similar: list[ClientCreator]
    key_numbers: dict[str, Any] | None = None  # app.signs.key_numbers: each against similar creators, with strengths and concerns.
    signs: list[dict[str, Any]] = []  # Warning signs, each with its reason.
    new_score: dict[str, Any] | None = None  # The trial score with its parts. Only after an unlock, like the current score's parts.


class ContactValue(Out):
    value: str
    manager: str | None = None  # Whose contact it is, when it isn't the creator's own.


class UnlockResult(Out):
    name: str
    credits: int


class UnlockedCreator(ClientCreator):
    unlocked_at: Ms
    via: str


class Dashboard(Out):
    client: ClientOut
    plan_credits: int
    unlocked_this_month: int
    lists: int
    pending: int
    fresh: list[ClientCreator]
    rising: list[ClientCreator]
    categories: list[str]


class SavedSearchOut(Out):
    id: str
    client_id: str
    name: str
    filters: dict[str, Any]


class CreatorFull(Out):
    """A creator for the analyst who added it and for admins. Contacts are masked; admins reveal them one by one."""

    id: str
    name: str
    handle: str
    platform: str
    category: str
    city: str
    tier: str
    languages: list[str]
    gender: str
    followers: int
    posts: int
    avg_reel_views: int | None
    engagement_rate: float | None
    fake_follower_pct: float | None
    quality_score: int | None
    follower_growth_30d: float | None = Field(alias="followerGrowth30d")
    rate_per_reel: int
    rate_per_story: int
    is_rising: bool
    recent_posts: list[dict[str, Any]]
    verified_by: str
    last_verified_at: Ms
    added_at: Ms
    status: str
    decided_at: Ms | None = None
    review_comment: str | None = None
    report: dict[str, Any] | None = None
    youtube_url: str | None = None
    niches: list[str] = []
    sub_niche: str = ""
    content_types: list[str] = []
    state: str = ""
    payment_types: list[str] = []
    rate_card: dict[str, Any] = {}
    collabs: list[dict[str, Any]] = []
    consent: dict[str, Any] | None = None
    stats_unavailable: str | None = None
    flags: list[str] = []
    field_comments: dict[str, str] = {}
    # Masked, always: {type: "r••••@gmail.com"}. email and phone repeat the masked values for older screens.
    contacts: dict[str, str] = {}
    email: str = ""
    phone: str = ""
    notes: str = ""
    dm_proof: str = ""
    # Creators added from a link.
    external_id: str | None = None
    profile_url: str | None = None
    website: str = ""
    secondary_category: str = ""
    summary: str = ""
    metrics: dict[str, Any] | None = None
    ai: dict[str, Any] | None = None
    shared: dict[str, Any] | None = None
    estimated: list[str] = []
    stats_at: Ms | None = None


class ListRequestOut(Out):
    id: str
    client_id: str
    list_id: str | None
    list_name: str
    creator_ids: list[str]
    campaign: str
    purpose: str
    start_date: Text
    status: str
    at: Ms
    comment: str | None = None
    decided_at: Ms | None = None


class MemberOut(Out):
    id: str
    client_id: str
    name: str
    email: str
    role: str
    status: str


class AnalystOut(Out):
    id: str
    name: str
    email: str
    avg_minutes: int
    weekly_target: int
    status: str


class AuditOut(Out):
    id: Text
    at: Ms
    actor: str
    role: str
    action: str
    detail: str
    ip: str


class Notification(Out):
    id: str
    at: Ms
    title: str
    text: str
    href: str
