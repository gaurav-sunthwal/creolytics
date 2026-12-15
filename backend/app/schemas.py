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
    rate_per_reel: int
    rate_per_story: int
    is_rising: bool
    recent_posts: list[dict[str, Any]]
    verified_by: str
    last_verified_at: Ms
    added_at: Ms
    status: str
    decided_at: Ms | None = None
    unlocked: bool
    email: str | None = None
    phone: str | None = None
    notes: str | None = None


class ClientOut(Out):
    id: str
    company: str
    type: str
    plan: str
    credits: int
    seats: int
    status: str
    last_active_at: Ms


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


class CreatorPage(Out):
    total: int
    items: list[ClientCreator]


class CreatorDetail(Out):
    creator: ClientCreator
    reported: bool
    benchmark: Benchmark | None
    similar: list[ClientCreator]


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
