"""Instagram Graph API, Business Discovery. Business and Creator accounts only.

Needs META_IG_USER_ID (our own Instagram Business account) and META_ACCESS_TOKEN (a long-lived token with instagram_basic,
instagram_manage_insights and pages_read_engagement).
"""

import json
import os
import re
import time
from datetime import datetime, timedelta, timezone

import httpx

from app.metrics import WINDOW_DAYS
from app.platforms import Post, PublicProfile, Unavailable

LABEL = "Instagram"
GRAPH = "https://graph.facebook.com/v21.0"
PAGE = 25  # Meta limits by time spent as well as calls, and posts are the slow part.
MEDIA_FIELDS = "{caption,like_count,comments_count,view_count,timestamp,media_type,media_product_type,permalink,media_url,thumbnail_url}"
MEDIA = f"media.limit({PAGE}){MEDIA_FIELDS}"
OLDER = f"business_discovery.username({{handle}}){{media.after({{cursor}}).limit({PAGE}){MEDIA_FIELDS}}}"  # The next page of posts.
REFUSED = (10, 190, 200)  # No permission, expired token, or Meta blocked our app.
BIO_FIELDS = "business_discovery.username({handle}){id,username,name,biography,website}"
FIELDS = f"business_discovery.username({{handle}}){{id,username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count,{MEDIA}}}"
HANDLE = re.compile(r"^[a-z0-9._]{1,30}$")
KINDS = {"VIDEO": "reels", "IMAGE": "static", "CAROUSEL_ALBUM": "carousels"}
# First parts of Instagram addresses that are its own pages, not people.
NOT_PROFILES = {"p", "reel", "reels", "explore", "stories", "tv", "accounts", "share", "s", "direct", "about", "legal", "web", "ar", "invites", "popular", "audio", "locations"}


def parse(link: str) -> str | None:
    """instagram.com/Some.One/ (or a tab, reel or story opened from that profile), @some.one or some.one → "some.one". None if the link names nobody."""
    s = link.strip()
    if m := re.match(r"^(?:https?://)?(?:www\.|m\.)?instagram\.com/(?:stories/(?!highlights/))?([^/?#]+)(?:[/?#].*)?$", s, re.I):
        s = m.group(1)
    elif "/" in s:
        return None
    s = s.lstrip("@").lower()
    return s if HANDLE.match(s) and s not in NOT_PROFILES else None


def _cursors(d: dict) -> dict:
    """{"after": ...} when there are older posts."""
    media = d.get("media") or {}
    return media.get("paging", {}).get("cursors", {}) if len(media.get("data", [])) >= PAGE else {}


def to_profile(d: dict) -> PublicProfile:
    media = (d.get("media") or {}).get("data", [])
    handle = d["username"].lower()
    return PublicProfile(
        external_id=str(d["id"]), handle=handle, name=d.get("name") or handle,
        bio="\n".join(x for x in (d.get("biography"), d.get("website")) if x), url=f"https://www.instagram.com/{handle}/",
        website=d.get("website") or "", avatar=d.get("profile_picture_url") or "", followers=d.get("followers_count"), follows=d.get("follows_count"), post_count=d.get("media_count") or 0, posts_complete="after" not in _cursors(d),
        posts=[Post(
            at=datetime.fromisoformat(p["timestamp"].replace("+0000", "+00:00")),
            is_video=p.get("media_product_type") == "REELS" or p.get("media_type") == "VIDEO",
            views=p.get("view_count"), likes=p.get("like_count"), comments=p.get("comments_count"),
            url=p.get("permalink") or "", caption=p.get("caption") or "",
            # A video's media_url is the video itself.
            thumb=p.get("thumbnail_url") or (p.get("media_url") if p.get("media_type") != "VIDEO" else "") or "",
            kind="reels" if p.get("media_product_type") == "REELS" else KINDS.get(p.get("media_type"), ""),
        ) for p in media if p.get("timestamp")],
    )


def fetch_bio(handle: str) -> PublicProfile:
    """Name, bio and website only: much lighter on the hourly limit than fetch."""
    return to_profile(_discover(handle, BIO_FIELDS))


def fetch_newest(handle: str) -> PublicProfile:
    """One page of posts, so half the cost of fetch for someone who posts a lot."""
    return to_profile(_discover(handle, FIELDS))


def fetch(handle: str) -> PublicProfile:
    """Two pages of posts for someone who posts more than 25 times in our window, otherwise one."""
    d = _discover(handle, FIELDS)
    p = to_profile(d)
    cursor = _cursors(d).get("after")
    if cursor and min(x.at for x in p.posts) > datetime.now(timezone.utc) - timedelta(days=WINDOW_DAYS):
        try:
            older = _discover(handle, OLDER.replace("{cursor}", cursor))
        except Unavailable:  # The newest posts are enough to go on with.
            return p
        more = to_profile({"id": p.external_id, "username": p.handle, **older})
        p.posts, p.posts_complete, p.units = p.posts + more.posts, more.posts_complete, 2
    return p


_used = (0.0, 0)  # (when, the share of Meta's hourly limit used by then, %)


def nearly_full() -> bool:
    """Meta counts usage over an hour, so an old answer says nothing."""
    return _used[1] >= 70 and time.time() - _used[0] < 900


def _discover(handle: str, fields: str) -> dict:
    global _used
    user, token = os.environ.get("META_IG_USER_ID"), os.environ.get("META_ACCESS_TOKEN")
    if not user or not token:
        raise Unavailable("error", "Instagram isn't connected yet. Ask the admin to add the Instagram keys.")
    try:
        res = httpx.get(f"{GRAPH}/{user}", params={"fields": fields.replace("{handle}", handle), "access_token": token}, timeout=12)
        body = res.json()
        _used = (time.time(), max(json.loads(res.headers.get("x-app-usage") or "{}").values(), default=0))
    except (httpx.HTTPError, ValueError):
        raise Unavailable("error", "Couldn't reach Instagram. Try again.")
    if res.is_success and body.get("business_discovery"):
        return body["business_discovery"]
    err = body.get("error", {})
    if err.get("code") in (4, 17, 32, 613, 80002):
        raise Unavailable("rate_limited", "Instagram's hourly limit is reached. Try again in an hour.")
    if err.get("code") in REFUSED:
        raise Unavailable("blocked", "Instagram is refusing our connection. The admin has to fix it in the Meta app dashboard.")
    # Instagram gives the same answer for a missing account and for one that isn't Business or Creator.
    # shortcut: read from the message text as well as the subcode; check both against the live API once the keys exist.
    text = f"{err.get('message', '')} {err.get('error_user_msg', '')}".lower()
    if err.get("error_subcode") == 2207013 or "cannot be found" in text or "does not exist" in text and "username" in text:
        raise Unavailable("not_found", f"@{handle} doesn't exist, or it's a personal or private account. Only Business and Creator accounts can be added.")
    raise Unavailable("error", "Instagram didn't answer properly. Try again in a minute, and tell the admin if it keeps happening.")
