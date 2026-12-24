"""YouTube Data API v3. Needs YOUTUBE_API_KEY. One fetch costs 3 of the 10,000 free units a day, and one search costs 101.

YouTube's policies: statistics may not be kept for more than 30 days without approval (app.jobs deletes them), and calculated
metrics need approval (the youtubeEngagement setting stays off until then). The "View email address" button is never automated.
"""

import os
import re
from datetime import datetime
from urllib.parse import unquote

import httpx

from app.platforms import Post, PublicProfile, Unavailable

LABEL = "YouTube"
API = "https://www.googleapis.com/youtube/v3"
PAGE = 50
CHANNEL_ID = re.compile(r"^UC[\w-]{22}$")


def parse(link: str) -> str | None:
    """youtube.com/@Name → "name"; youtube.com/channel/UC… → the id. None for videos and old /c/ links, which the API can't look up."""
    s = unquote(link.strip())
    if m := re.match(r"^(?:https?://)?(?:www\.|m\.)?youtube\.com/(?:channel/(UC[\w-]{22})|@([^/?#\s]+))(?:[/?#].*)?$", s, re.I):
        return m.group(1) or m.group(2).lower()
    if CHANNEL_ID.match(s):
        return s
    return s[1:].lower() if re.match(r"^@[^/?#\s]{3,60}$", s) else None


def _get(path: str, **params) -> dict:
    try:
        # The key goes in a header, so it can't end up in a logged URL.
        res = httpx.get(f"{API}/{path}", params=params, headers={"x-goog-api-key": os.environ["YOUTUBE_API_KEY"]}, timeout=10)
        body = res.json()
    except (httpx.HTTPError, ValueError):
        raise Unavailable("error", "Couldn't reach YouTube. Try again.")
    if res.is_success:
        return body
    reasons = {e.get("reason") for e in body.get("error", {}).get("errors", [])}
    if reasons & {"quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"}:
        raise Unavailable("rate_limited", "YouTube's daily limit is reached. Try again tomorrow.")
    if "playlistNotFound" in reasons:  # A channel with no uploads has no uploads playlist.
        return {}
    raise Unavailable("error", "YouTube didn't answer properly. Try again in a minute, and tell the admin if it keeps happening.")


def _int(stats: dict, key: str) -> int | None:
    return int(stats[key]) if key in stats else None


def _picture(snippet: dict) -> str:
    return snippet.get("thumbnails", {}).get("medium", {}).get("url", "")


def to_profile(channel: dict, videos: list[dict], complete: bool) -> PublicProfile:
    snippet, stats = channel["snippet"], channel.get("statistics", {})
    handle = (snippet.get("customUrl") or channel["id"]).lstrip("@")
    return PublicProfile(
        external_id=channel["id"], handle=handle if CHANNEL_ID.match(handle) else handle.lower(), name=snippet.get("title") or handle,
        bio=snippet.get("description") or "", avatar=_picture(snippet), url=f"https://www.youtube.com/channel/{channel['id']}",
        followers=None if stats.get("hiddenSubscriberCount") else _int(stats, "subscriberCount"),
        post_count=_int(stats, "videoCount") or 0, posts_complete=complete, units=3,
        facts={"totalViews": _int(stats, "viewCount"), "since": snippet.get("publishedAt")},
        posts=[Post(
            at=datetime.fromisoformat(v["snippet"]["publishedAt"].replace("Z", "+00:00")), is_video=True,
            views=_int(v.get("statistics", {}), "viewCount"), likes=_int(v.get("statistics", {}), "likeCount"), comments=_int(v.get("statistics", {}), "commentCount"),
            url=f"https://www.youtube.com/watch?v={v['id']}", caption=v["snippet"].get("title") or "", description=v["snippet"].get("description") or "",
            thumb=_picture(v["snippet"]),
        ) for v in videos if v["snippet"].get("liveBroadcastContent", "none") == "none"],
    )


SEARCH_UNITS = 101
MIN_SUBSCRIBERS = 1000  # Below this, results are mostly shops and empty channels.


def search(q: str) -> list[dict]:
    """Up to 50 channels about `q`, best match first."""
    if not os.environ.get("YOUTUBE_API_KEY"):
        raise Unavailable("error", "YouTube isn't connected yet. Ask the admin to add the YouTube key.")
    ids = [i["id"]["channelId"] for i in _get("search", part="snippet", type="channel", q=q, regionCode="IN", maxResults=PAGE).get("items", [])]
    found = {c["id"]: c for c in _get("channels", part="snippet,statistics", id=",".join(ids)).get("items", [])} if ids else {}
    out = []
    for c in (found[i] for i in ids if i in found):  # The second call doesn't keep the order.
        stats, handle = c.get("statistics", {}), c["snippet"].get("customUrl", "").lstrip("@")
        followers = None if stats.get("hiddenSubscriberCount") else _int(stats, "subscriberCount")
        if handle and (followers is None or followers >= MIN_SUBSCRIBERS):
            out.append({"handle": handle.lower(), "name": c["snippet"].get("title") or handle, "followers": followers})
    return out


def fetch(handle: str) -> PublicProfile:
    if not os.environ.get("YOUTUBE_API_KEY"):
        raise Unavailable("error", "YouTube isn't connected yet. Ask the admin to add the YouTube key.")
    which = {"id": handle} if CHANNEL_ID.match(handle) else {"forHandle": f"@{handle}"}
    items = _get("channels", part="snippet,statistics,contentDetails", **which).get("items")
    if not items:
        raise Unavailable("not_found", "This YouTube channel doesn't exist.")
    uploads = items[0].get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    page = _get("playlistItems", part="contentDetails", playlistId=uploads, maxResults=PAGE) if uploads else {}
    ids = [i["contentDetails"]["videoId"] for i in page.get("items", [])]
    videos = _get("videos", part="snippet,statistics", id=",".join(ids)).get("items", []) if ids else []
    return to_profile(items[0], videos, complete="nextPageToken" not in page)


fetch_newest = fetch  # Already one page.
