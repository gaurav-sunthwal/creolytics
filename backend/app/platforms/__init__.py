"""One adapter per platform. Each reads public data through the platform's official API only: no scraping.

An adapter is a module with LABEL, parse(link) -> handle | None and fetch(handle) -> PublicProfile. Add it to ADAPTERS and
the analyst portal, quotas and daily refresh pick it up.
"""

from dataclasses import dataclass, field
from datetime import datetime


class Unavailable(Exception):
    """kind: not_found (no such account, or one the API won't show) | rate_limited | blocked (our key or app is refused) | error. message is shown to people."""

    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind, self.message = kind, message


@dataclass
class Post:
    at: datetime
    is_video: bool
    views: int | None = None  # None means the platform didn't say. Never zero, never a guess.
    likes: int | None = None
    comments: int | None = None
    url: str = ""
    caption: str = ""
    thumb: str = ""  # A picture link. Instagram's stop working after a few days.
    description: str = ""  # Read for a business contact only; never stored.
    kind: str = ""  # One of creator_input.CONTENT_TYPES, when the platform says.


@dataclass
class PublicProfile:
    external_id: str  # The platform's own id. Survives a change of handle.
    handle: str
    name: str
    bio: str
    url: str
    followers: int | None  # None when the creator hides it.
    post_count: int
    posts: list[Post] = field(default_factory=list)
    posts_complete: bool = False  # True when these are all the posts there are, not just the newest page.
    follows: int | None = None  # How many accounts they follow, when the platform says.
    facts: dict = field(default_factory=dict)  # Plain public facts to show as they are: {totalViews, since}.
    website: str = ""  # The link in their profile.
    avatar: str = ""  # Their picture. Expires like thumb.
    units: int = 1  # What the fetch cost against the platform's quota.


from app.platforms import instagram, youtube  # noqa: E402  The adapters import the types above.

ADAPTERS = {"instagram": instagram, "youtube": youtube}
