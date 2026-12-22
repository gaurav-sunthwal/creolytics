"""Google sign-in for a creator's YouTube channel: proves the channel is theirs and reads who watches it.

Needs GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET (a Google Cloud "Web application" client, redirect {CREATOR_URL}/connect,
with the YouTube Data API v3 and YouTube Analytics API switched on). Until Google verifies the app, only test users added in the
consent screen can use it; everyone else proves the channel with a code in its description, which needs no review.
Public numbers still come from app.platforms.youtube, so every channel is measured the same way.
Docs: https://developers.google.com/youtube/v3/guides/auth/server-side-web-apps, https://developers.google.com/youtube/analytics
"""

import os
from dataclasses import dataclass
from datetime import date, timedelta
from urllib.parse import urlencode

import httpx

from app.channel_insights import optional
from app.config import CREATOR_URL
from app.platforms import Unavailable

TOKEN = "https://oauth2.googleapis.com/token"
SCOPES = "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly"
REDIRECT = f"{CREATOR_URL}/connect"
REFUSED = "Google didn't accept this. Connect your channel again."
AGES = {"age13-17": "13-17", "age18-24": "18-24", "age25-34": "25-34", "age35-44": "35-44", "age45-54": "45-54", "age55-64": "55-64", "age65-": "65+"}


def configured() -> bool:
    return bool(os.environ.get("GOOGLE_OAUTH_CLIENT_ID") and os.environ.get("GOOGLE_OAUTH_CLIENT_SECRET"))


def authorize_url() -> str | None:
    """Where the browser goes to ask the creator. The page adds its own state. None until the keys are set."""
    if not configured():
        return None
    # offline + consent: Google gives a refresh token, so the audience can be read again later without asking.
    return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode({
        "client_id": os.environ["GOOGLE_OAUTH_CLIENT_ID"], "redirect_uri": REDIRECT, "response_type": "code", "scope": SCOPES, "access_type": "offline", "prompt": "consent"})


def _call(method: str, url: str, **kw) -> dict:
    try:
        res = httpx.request(method, url, timeout=12, **kw)
        body = res.json()
    except (httpx.HTTPError, ValueError):
        raise Unavailable("error", "Couldn't reach YouTube. Try again.")
    if not res.is_success:
        reasons = {e.get("reason") for e in (body.get("error") or {}).get("errors", [])} if isinstance(body.get("error"), dict) else set()
        if reasons & {"quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"}:
            raise Unavailable("rate_limited", "YouTube's daily limit is reached. Try again tomorrow.")
        if url.endswith("/reports") and res.status_code != 401:
            raise Unavailable("error", "YouTube could not provide this report.")
        raise Unavailable("blocked" if res.status_code in (400, 401, 403) else "error", REFUSED)
    return body


def _access(refresh_token: str) -> str:
    return _call("POST", TOKEN, data={
        "client_id": os.environ["GOOGLE_OAUTH_CLIENT_ID"], "client_secret": os.environ["GOOGLE_OAUTH_CLIENT_SECRET"], "grant_type": "refresh_token", "refresh_token": refresh_token})["access_token"]


@dataclass
class Login:
    channel_id: str  # The same id as PublicProfile.external_id.
    title: str
    token: str  # The refresh token: it doesn't expire unless they take the permission back.


def log_in(code: str) -> Login:
    """Swaps the code from the redirect for tokens, and asks which channel signed in."""
    got = _call("POST", TOKEN, data={
        "client_id": os.environ["GOOGLE_OAUTH_CLIENT_ID"], "client_secret": os.environ["GOOGLE_OAUTH_CLIENT_SECRET"], "grant_type": "authorization_code", "redirect_uri": REDIRECT, "code": code})
    if not got.get("refresh_token"):
        raise Unavailable("error", REFUSED)
    items = _call("GET", "https://www.googleapis.com/youtube/v3/channels", params={"part": "id,snippet", "mine": "true"}, headers={"Authorization": f"Bearer {got['access_token']}"}).get("items")
    if not items:
        raise Unavailable("not_found", "This Google account has no YouTube channel. Sign in with the account that owns your channel.")
    return Login(items[0]["id"], items[0].get("snippet", {}).get("title") or "", got["refresh_token"])


def dashboard(refresh_token: str) -> tuple[dict, dict, dict]:
    """Exchange once. Run independent owner-authorized reports on complete calendar dates."""
    headers = {"Authorization": f"Bearer {_access(refresh_token)}"}
    end = date.today() - timedelta(days=1)

    def read(days, metrics, **options):
        body = optional(_call_report, headers, {"ids": "channel==MINE", "startDate": (end - timedelta(days=days - 1)).isoformat(),
                                               "endDate": end.isoformat(), "metrics": metrics, **options})
        keys = [x["name"] for x in body.get("columnHeaders") or []]
        if not keys:
            keys = ([options["dimensions"]] if "dimensions" in options else []) + metrics.split(",")
        return [dict(zip(keys, row)) for row in body.get("rows") or []]

    audience = {}
    for dim in ("gender", "ageGroup"):
        values = {row[dim]: round(row["viewerPercentage"], 1) for row in read(90, "viewerPercentage", dimensions=dim)
                  if dim in row and isinstance(row.get("viewerPercentage"), (float, int))}
        if dim == "gender":
            audience.update({key: values[k] for k, key in (("female", "women"), ("male", "men"), ("user_specified", "specified")) if k in values})
        elif ages := {AGES[k]: v for k, v in values.items() if k in AGES}:
            audience["ages"] = ages
    # Ask for all returned countries, not only the top countries used for display.
    countries = [(x["country"], x["views"]) for x in read(90, "views", dimensions="country", sort="-views") if x.get("views")]
    if total := sum(v for _, v in countries):
        audience["countries"] = [{"code": k, "pct": round(100 * v / total, 1)} for k, v in sorted(countries, key=lambda x: -x[1])[:5]]

    overview = {}
    rename = {"estimatedMinutesWatched": "minutesWatched", "averageViewDuration": "averageViewSeconds"}
    for metrics in ("views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage", "likes,comments,shares,subscribersGained,subscribersLost",
                    "engagedViews,videosAddedToPlaylists,videosRemovedFromPlaylists"):
        for row in read(28, metrics):
            overview.update({rename.get(k, k): round(v, 2) for k, v in row.items() if k in metrics.split(",") and isinstance(v, (int, float))})
    for dim, key in (("deviceType", "devices"), ("insightTrafficSourceType", "traffic"), ("creatorContentType", "formats")):
        rows = [{"name": x[dim], "value": x["views"]} for x in read(28, "views", dimensions=dim, sort="-views")
                if dim in x and isinstance(x.get("views"), int)]
        if rows:
            overview[key] = rows
    history = read(90, "subscribersGained,subscribersLost,views", dimensions="day", sort="day")
    net = {date.fromisoformat(x["day"]): x["subscribersGained"] - x["subscribersLost"] for x in history
           if {"day", "subscribersGained", "subscribersLost"} <= x.keys()}
    daily = [{"day": x["day"], "value": x["views"]} for x in history if isinstance(x.get("views"), int)
             and end - timedelta(days=27) <= date.fromisoformat(x["day"]) <= end]
    if daily:
        overview.update(daily=daily, dailyMetric="views")
    return audience, overview, net


def _call_report(headers, params):
    return _call("GET", "https://youtubeanalytics.googleapis.com/v2/reports", headers=headers, params=params)


def history(current: int, net: dict[date, int], today: date) -> dict[date, int]:
    """Each past day's subscriber count at its end, worked back from today's with YouTube's daily changes."""
    out, count = {}, current - net.get(today, 0)
    for d in sorted((d for d in net if d < today), reverse=True):
        out[d] = max(count, 0)
        count -= net[d]
    return out


def revoke(refresh_token: str) -> None:
    """Takes our access back, when they leave. A failure changes nothing for them: the token is deleted on our side anyway."""
    try:
        httpx.post("https://oauth2.googleapis.com/revoke", data={"token": refresh_token}, timeout=10)
    except httpx.HTTPError:
        pass
