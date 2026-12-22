"""Facebook Login for Business (Meta's "Unified login"): a creator signs in and lets us read their own Instagram audience.

Meta stopped offering Instagram Login to new apps in late 2026, so this goes through Facebook: the creator signs in with the Facebook
account that manages their Instagram professional account, and we find that account through their Pages. Proves the account is
theirs, and gives the real age, gender and city numbers. Needs IG_APP_ID and IG_APP_SECRET (the Facebook app's) and IG_CONFIG_ID
(the login configuration). Public numbers still come from app.platforms.instagram, so everyone is measured the same way.
Docs: https://developers.facebook.com/docs/facebook-login/facebook-login-for-business
"""

import base64
import hashlib
import hmac
import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from urllib.parse import urlencode

import httpx

from app.channel_insights import optional
from app.config import CREATOR_URL
from app.platforms import Unavailable, instagram

GRAPH = "https://graph.facebook.com"  # Unversioned: Meta uses the API version set in the app's dashboard.
REDIRECT = f"{CREATOR_URL}/connect"
log = logging.getLogger(__name__)
REFUSED = "Instagram didn't accept this. Connect your account again."
NO_ACCOUNT = ("We couldn't find an Instagram professional account on the Facebook login you used. In Instagram, link your account to a "
              "Facebook Page (Edit profile, then Page), then connect again and tick that Page when Facebook asks.")


def configured() -> bool:
    return all(os.environ.get(k) for k in ("IG_APP_ID", "IG_APP_SECRET", "IG_CONFIG_ID"))


def authorize_url() -> str | None:
    """Where the browser goes to ask the creator. The page adds its own state. None until the keys are set."""
    if not configured():
        return None
    return "https://www.facebook.com/dialog/oauth?" + urlencode({
        "client_id": os.environ["IG_APP_ID"], "redirect_uri": REDIRECT, "config_id": os.environ["IG_CONFIG_ID"], "response_type": "code", "override_default_response_type": "true"})


def _call(method: str, url: str, **kw) -> dict:
    try:
        res = httpx.request(method, url, timeout=12, **kw)
        body = res.json()
    except (httpx.HTTPError, ValueError):
        raise Unavailable("error", "Couldn't reach Instagram. Try again.")
    if not res.is_success:
        error = body.get("error") if isinstance(body.get("error"), dict) else {}
        if error.get("code") in (4, 17, 32, 613):
            raise Unavailable("rate_limited", "Instagram's hourly limit is reached. Try again in an hour.")
        if url.endswith(("/insights", "/media")) and error.get("code") not in (102, 190) and res.status_code != 401:
            raise Unavailable("error", "Instagram could not provide this report.")
        raise Unavailable("blocked" if res.status_code in (400, 401, 403) else "error", REFUSED)
    return body


def _first(body: dict) -> dict:
    """Meta's docs show single results both plain and wrapped in {"data": [...]}."""
    data = body.get("data")
    return data[0] if isinstance(data, list) and data else body


@dataclass
class Login:
    user_id: str  # The professional account's id, the same as PublicProfile.external_id.
    scoped_id: str  # Their Facebook id inside our app, which Meta's callbacks use.
    handle: str
    name: str
    token: str
    expires_at: datetime
    picture: str = ""


def _expiry(body: dict) -> datetime:
    return datetime.now(timezone.utc) + timedelta(seconds=int(body.get("expires_in") or 60 * 86400))


def _long(token: str) -> dict:
    return _call("GET", f"{GRAPH}/oauth/access_token", params={
        "grant_type": "fb_exchange_token", "client_id": os.environ["IG_APP_ID"], "client_secret": os.environ["IG_APP_SECRET"], "fb_exchange_token": token})


def log_in(code: str) -> list[Login]:
    """Swaps the code from the redirect for a 60-day token, and lists the Instagram accounts on the Pages they shared. The creator picks one."""
    short = _call("GET", f"{GRAPH}/oauth/access_token", params={
        "client_id": os.environ["IG_APP_ID"], "client_secret": os.environ["IG_APP_SECRET"], "redirect_uri": REDIRECT, "code": code})
    long = _long(short.get("access_token", ""))
    token = long.get("access_token", "")
    me = _call("GET", f"{GRAPH}/me", params={"fields": "id", "access_token": token})
    pages = _call("GET", f"{GRAPH}/me/accounts", params={"fields": "name,instagram_business_account{id,username,name,profile_picture_url}", "limit": 100, "access_token": token})
    found = {x["id"]: x for p in pages.get("data") or [] if (x := p.get("instagram_business_account") or {}).get("username")}
    if not found:
        # What Facebook shared, so a failed connect can be explained. Ids and names only, never the token.
        granted = _call("GET", f"{GRAPH}/me/permissions", params={"access_token": token}).get("data") or []
        log.warning("Facebook login found no Instagram account. Pages shared: %s. Permissions: %s", [p.get("name") or p.get("id") for p in pages.get("data") or []], {x.get("permission"): x.get("status") for x in granted})
        raise Unavailable("not_found", NO_ACCOUNT)
    return [Login(str(x["id"]), str(me.get("id") or ""), x["username"].lower(), x.get("name") or "", token, _expiry(long), x.get("profile_picture_url") or "") for x in found.values()]


def renew(token: str) -> tuple[str, datetime]:
    """Meta gives a new 60-day token for one that still works."""
    body = _long(token)
    return body["access_token"], _expiry(body)


def owned_profile(token: str, user_id: str):
    """If Business Discovery fails, read the verified professional account directly."""
    fields = instagram.MEDIA.replace("view_count,", "")
    data = _call("GET", f"{GRAPH}/{user_id}", params={
        "fields": f"id,username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count,{fields}",
        "access_token": token})
    if str(data.get("id")) != user_id or not data.get("username"):
        raise Unavailable("error", "Instagram could not confirm the connected profile.")
    return instagram.to_profile(data)


def post_insights(token: str, user_id: str) -> list[dict]:
    """Owner-only media figures. Store no access URLs, cursors or third-party text."""
    fields = {"reach": "reach", "saved": "saves", "shares": "shares", "views": "views", "total_interactions": "interactions"}
    data = optional(_call, "GET", f"{GRAPH}/{user_id}/media", params={
        "fields": "timestamp,media_product_type,media_type,permalink,insights.metric(" + ",".join(fields) + ")",
        "limit": 12, "access_token": token})
    posts = []
    for item in data.get("data") or []:
        if not item.get("timestamp"):
            continue
        stats = {}
        for metric in (item.get("insights") or {}).get("data") or []:
            key = fields.get(metric.get("name"))
            value = ((metric.get("values") or [{}])[0]).get("value")
            if key and isinstance(value, int):
                stats[key] = value
        if stats:
            link = item.get("permalink") or ""
            posts.append({"at": item["timestamp"], "format": item.get("media_product_type") or item.get("media_type") or "Post",
                          "url": link if link.startswith(("https://www.instagram.com/", "https://instagram.com/")) else None, **stats})
    return posts


def _split(token: str, user_id: str, breakdown: str) -> dict[str, int]:
    body = _call("GET", f"{GRAPH}/{user_id}/insights", params={
        "metric": "follower_demographics", "period": "lifetime", "metric_type": "total_value", "timeframe": "this_month", "breakdown": breakdown, "access_token": token})
    parts = (_first(body).get("total_value") or {}).get("breakdowns") or [{}]
    return {r["dimension_values"][0]: r["value"] for r in parts[0].get("results", [])}


def audience(token: str, user_id: str) -> dict:
    """{women, men, ages, cities} in percent, in the shape of creator_links.Audience. Empty when Instagram has nothing to say."""
    share = lambda counts, n: round(n / sum(counts.values()) * 100, 1)  # noqa: E731
    gender, ages, cities, countries = (optional(_split, token, user_id, b) for b in ("gender", "age", "city", "country"))
    out: dict = {}
    if sum(gender.values()):
        out.update({key: share(gender, gender[k]) for k, key in (("F", "women"), ("M", "men"), ("U", "unspecified")) if k in gender})
    if sum(ages.values()):
        out["ages"] = {k: share(ages, v) for k, v in sorted(ages.items())}
    # The list of cities or countries can be truncated. Only divide by a full demographic count.
    everyone = max(sum(gender.values()), sum(ages.values()))
    for key, counts, field in (("cities", cities, "name"), ("countries", countries, "code")):
        if counts and everyone and sum(counts.values()) <= everyone:
            top = sorted(counts.items(), key=lambda item: -item[1])[:5]
            out[key] = [{field: k.split(",")[0], "pct": round(v / everyone * 100, 1)} for k, v in top]
    return out


OVERVIEW = {"reach": "reach", "views": "views", "accounts_engaged": "engaged", "total_interactions": "interactions", "profile_views": "profileVisits",
            "likes": "likes", "comments": "comments", "shares": "shares", "saves": "saves"}


def overview(token: str, user_id: str, days: int = 28) -> dict:
    """The last 28 days as Instagram's own dashboard shows them. Unlike the audience split, it needs no minimum of followers."""
    now = int(datetime.now(timezone.utc).timestamp())
    def read(metric: str, **extra):
        return _call("GET", f"{GRAPH}/{user_id}/insights", params={
            "metric": metric, "period": "day", "since": now - days * 86400, "until": now, "access_token": token, **extra})

    result = {}
    names = {**OVERVIEW, "profile_links_taps": "linkTaps", "replies": "replies"}
    for group in ("reach,views,accounts_engaged,total_interactions", "likes,comments,shares,saves", "profile_views,profile_links_taps,replies"):
        body = optional(read, group, metric_type="total_value")
        batches = [body] if body else [optional(read, k, metric_type="total_value") for k in group.split(",")]
        for batch in batches:
            for x in batch.get("data") or []:
                v = (x.get("total_value") or {}).get("value")
                if x.get("name") in names and isinstance(v, int):
                    result[names[x["name"]]] = v
    series = optional(read, "reach", metric_type="time_series")
    daily = [{"day": (datetime.fromisoformat(row["end_time"].replace("Z", "+00:00")) - timedelta(days=1)).date().isoformat(),
              "value": row["value"]} for x in series.get("data") or [] if x.get("name") == "reach"
             for row in x.get("values", []) if row.get("end_time") and isinstance(row.get("value"), int)]
    if daily:
        result.update(daily=sorted(daily, key=lambda row: row["day"])[-days:], dailyMetric="reach")
    if posts := post_insights(token, user_id):
        result["media"] = posts
    return result


def signed_user(signed_request: str) -> str | None:
    """Whose data Meta's deauthorize and deletion callbacks are about, or None if Meta didn't sign it."""
    try:
        signature, payload = signed_request.split(".", 1)
        decode = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))  # noqa: E731
        expected = hmac.new(os.environ.get("IG_APP_SECRET", "").encode(), payload.encode(), hashlib.sha256).digest()
        if not configured() or not hmac.compare_digest(expected, decode(signature)):
            return None
        return str(json.loads(decode(payload))["user_id"])
    except (ValueError, KeyError, TypeError):
        return None
