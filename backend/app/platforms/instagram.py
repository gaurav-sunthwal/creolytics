"""Instagram Graph API, Business Discovery. Business and Creator accounts only.

Needs META_IG_USER_ID (our own Instagram Business account) and META_ACCESS_TOKEN (a long-lived token with instagram_basic,
instagram_manage_insights and pages_read_engagement).
"""

import os
import re
from datetime import datetime

import httpx

from app.platforms import Post, PublicProfile, Unavailable

LABEL = "Instagram"
GRAPH = "https://graph.facebook.com/v21.0"
PAGE = 25  # Meta limits by time spent as well as calls, and posts are the slow part.
MEDIA = f"media.limit({PAGE}){{caption,like_count,comments_count,view_count,timestamp,media_type,media_product_type,permalink,media_url,thumbnail_url}}"
BIO_FIELDS = "business_discovery.username({handle}){id,username,name,biography,website}"
FIELDS = f"business_discovery.username({{handle}}){{id,username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count,{MEDIA}}}"
HANDLE = re.compile(r"^[a-z0-9._]{1,30}$")
KINDS = {"VIDEO": "reels", "IMAGE": "static", "CAROUSEL_ALBUM": "carousels"}
NOT_PROFILES = {"p", "reel", "reels", "explore", "stories", "tv", "accounts"}


def parse(link: str) -> str | None:
    """instagram.com/Some.One/, @some.one or some.one → "some.one". None if it isn't an Instagram profile."""
    s = link.strip()
    if m := re.match(r"^(?:https?://)?(?:www\.|m\.)?instagram\.com/([^/?#]+)/?(?:[?#].*)?$", s, re.I):
        s = m.group(1)
    elif "/" in s:
        return None
    s = s.lstrip("@").lower()
    return s if HANDLE.match(s) and s not in NOT_PROFILES else None


def to_profile(d: dict) -> PublicProfile:
    media = (d.get("media") or {}).get("data", [])
    handle = d["username"].lower()
    return PublicProfile(
        external_id=str(d["id"]), handle=handle, name=d.get("name") or handle,
        bio="\n".join(x for x in (d.get("biography"), d.get("website")) if x), url=f"https://www.instagram.com/{handle}/",
        website=d.get("website") or "", avatar=d.get("profile_picture_url") or "", followers=d.get("followers_count"), follows=d.get("follows_count"), post_count=d.get("media_count") or 0, posts_complete=len(media) < PAGE,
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
    return fetch(handle, BIO_FIELDS)


def fetch(handle: str, fields: str = FIELDS) -> PublicProfile:
    user, token = os.environ.get("META_IG_USER_ID"), os.environ.get("META_ACCESS_TOKEN")
    if not user or not token:
        raise Unavailable("error", "Instagram isn't connected yet. Ask the admin to add the Instagram keys.")
    try:
        res = httpx.get(f"{GRAPH}/{user}", params={"fields": fields.replace("{handle}", handle), "access_token": token}, timeout=12)
        body = res.json()
    except (httpx.HTTPError, ValueError):
        raise Unavailable("error", "Couldn't reach Instagram. Try again.")
    if res.is_success and body.get("business_discovery"):
        return to_profile(body["business_discovery"])
    err = body.get("error", {})
    if err.get("code") in (4, 17, 32, 613, 80002):
        raise Unavailable("rate_limited", "Instagram's hourly limit is reached. Try again in an hour.")
    # Instagram gives the same answer for a missing account and for one that isn't Business or Creator.
    # shortcut: read from the message text as well as the subcode; check both against the live API once the keys exist.
    text = f"{err.get('message', '')} {err.get('error_user_msg', '')}".lower()
    if err.get("error_subcode") == 2207013 or "cannot be found" in text or "does not exist" in text and "username" in text:
        raise Unavailable("not_found", f"@{handle} doesn't exist, or it's a personal or private account. Only Business and Creator accounts can be added.")
    raise Unavailable("error", "Instagram didn't answer properly. Try again in a minute, and tell the admin if it keeps happening.")
