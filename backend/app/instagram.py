"""Public Instagram stats through the Graph API's Business Discovery endpoint. No scraping.

Needs META_IG_USER_ID (our own Instagram Business account) and META_ACCESS_TOKEN (a long-lived token with
instagram_basic and pages_read_engagement). Only Business and Creator accounts can be looked up.
"""

import os
from datetime import datetime
from statistics import mean

import httpx

GRAPH = "https://graph.facebook.com/v21.0"
MEDIA = "media.limit(12){like_count,comments_count,timestamp,media_type,media_product_type,permalink}"
FIELDS = f"business_discovery.username({{handle}}){{username,name,followers_count,media_count,profile_picture_url,{MEDIA}}}"


class Unavailable(Exception):
    """reason is "not_found: ..." or "not_business: ..." or "error: ..."; the part after the colon is shown to people."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


def summarise(data: dict) -> dict:
    """The preview card: public numbers only. Engagement = average (likes + comments) of the last 12 posts / followers."""
    posts = [{
        "likes": p.get("like_count"), "comments": p.get("comments_count"), "views": p.get("view_count"),
        "at": p.get("timestamp"), "type": (p.get("media_product_type") or p.get("media_type") or "").lower(),
    } for p in (data.get("media") or {}).get("data", [])]
    followers = data.get("followers_count") or 0
    interactions = [(p["likes"] or 0) + (p["comments"] or 0) for p in posts if p["likes"] is not None]
    views = [p["views"] for p in posts if p["views"]]
    last = max((p["at"] for p in posts if p["at"]), default=None)
    return {
        "handle": data.get("username"), "name": data.get("name") or data.get("username"), "picture": data.get("profile_picture_url"),
        "followers": followers, "mediaCount": data.get("media_count") or 0,
        "engagementRate": round(mean(interactions) / followers * 100, 2) if interactions and followers else None,
        # Business Discovery doesn't return views for every post type; null means unknown, never zero.
        "avgViews": round(mean(views)) if views else None,
        "lastPostAt": last and datetime.fromisoformat(last.replace("+0000", "+00:00")).isoformat(),
        "posts": posts,
    }


def fetch(handle: str) -> dict:
    user, token = os.environ.get("META_IG_USER_ID"), os.environ.get("META_ACCESS_TOKEN")
    if not user or not token:
        raise Unavailable("error: Instagram stats aren't set up yet (META_IG_USER_ID, META_ACCESS_TOKEN).")
    try:
        res = httpx.get(f"{GRAPH}/{user}", params={"fields": FIELDS.replace("{handle}", handle), "access_token": token}, timeout=15)
    except httpx.HTTPError:
        raise Unavailable("error: Couldn't reach Instagram. Try again.")
    body = res.json() if res.headers.get("content-type", "").startswith(("application/json", "text/javascript")) else {}
    if res.is_success and body.get("business_discovery"):
        return summarise(body["business_discovery"])
    err = body.get("error", {})
    # shortcut: classifies by error message text; switch to Graph error subcodes once seen against the live API.
    msg = (err.get("error_user_msg") or err.get("message") or "").lower()
    if "cannot be found" in msg or "does not exist" in msg or "invalid user id" in msg:
        raise Unavailable(f"not_found: No Instagram account is called @{handle}.")
    if res.status_code == 400:
        raise Unavailable("not_business: This is a personal or private account, so its stats can't be fetched. The admin will decide.")
    raise Unavailable("error: Instagram didn't answer. Try again in a minute.")
