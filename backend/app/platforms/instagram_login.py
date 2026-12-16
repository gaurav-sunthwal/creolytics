"""Instagram API with Instagram Login: a creator signs in to Instagram and lets us read their own audience.

Proves the account is theirs, and gives the real age, gender and city numbers that Instagram shows to nobody else. Needs IG_APP_ID
and IG_APP_SECRET from the Meta app. Public numbers still come from app.platforms.instagram, so everyone is measured the same way.
Docs: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login
"""

import base64
import hashlib
import hmac
import json
import os
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx

from app.config import CREATOR_URL
from app.platforms import Unavailable

GRAPH = "https://graph.instagram.com/v27.0"
SCOPES = "instagram_business_basic,instagram_business_manage_insights"
REDIRECT = f"{CREATOR_URL}/connect"
REFUSED = "Instagram didn't accept this. Connect your account again."


def configured() -> bool:
    return bool(os.environ.get("IG_APP_ID") and os.environ.get("IG_APP_SECRET"))


def authorize_url() -> str | None:
    """Where the browser goes to ask the creator. The page adds its own state. None until the keys are set."""
    if not configured():
        return None
    return "https://www.instagram.com/oauth/authorize?" + urlencode({"client_id": os.environ["IG_APP_ID"], "redirect_uri": REDIRECT, "response_type": "code", "scope": SCOPES})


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
        raise Unavailable("blocked" if res.status_code in (400, 401, 403) else "error", REFUSED)
    return body


def _first(body: dict) -> dict:
    """Meta's docs show single results both plain and wrapped in {"data": [...]}."""
    data = body.get("data")
    return data[0] if isinstance(data, list) and data else body


@dataclass
class Login:
    user_id: str  # The professional account's id, the same as PublicProfile.external_id.
    scoped_id: str  # Their id inside our app, which Meta's callbacks use.
    handle: str
    name: str
    token: str
    expires_at: datetime


def _expiry(body: dict) -> datetime:
    return datetime.now(timezone.utc) + timedelta(seconds=int(body.get("expires_in") or 0))


def log_in(code: str) -> Login:
    """Swaps the code from the redirect for a 60-day token, and asks whose it is."""
    secret = os.environ["IG_APP_SECRET"]
    short = _first(_call("POST", "https://api.instagram.com/oauth/access_token", data={
        "client_id": os.environ["IG_APP_ID"], "client_secret": secret, "grant_type": "authorization_code", "redirect_uri": REDIRECT, "code": code}))
    long = _call("GET", "https://graph.instagram.com/access_token", params={"grant_type": "ig_exchange_token", "client_secret": secret, "access_token": short.get("access_token", "")})
    me = _first(_call("GET", f"{GRAPH}/me", params={"fields": "id,user_id,username,name", "access_token": long.get("access_token", "")}))
    if not me.get("user_id") or not me.get("username"):
        raise Unavailable("error", REFUSED)
    return Login(str(me["user_id"]), str(me.get("id") or short.get("user_id") or ""), me["username"].lower(), me.get("name") or "", long["access_token"], _expiry(long))


def renew(token: str) -> tuple[str, datetime]:
    body = _call("GET", "https://graph.instagram.com/refresh_access_token", params={"grant_type": "ig_refresh_token", "access_token": token})
    return body["access_token"], _expiry(body)


def _split(token: str, user_id: str, breakdown: str) -> dict[str, int]:
    body = _call("GET", f"{GRAPH}/{user_id}/insights", params={
        "metric": "follower_demographics", "period": "lifetime", "metric_type": "total_value", "timeframe": "this_month", "breakdown": breakdown, "access_token": token})
    parts = (_first(body).get("total_value") or {}).get("breakdowns") or [{}]
    return {r["dimension_values"][0]: r["value"] for r in parts[0].get("results", [])}


def audience(token: str, user_id: str) -> dict:
    """{women, men, ages, cities} in percent, in the shape of creator_links.Audience. Empty when Instagram has nothing to say."""
    share = lambda counts, n: round(n / sum(counts.values()) * 100, 1)  # noqa: E731
    gender, ages, cities = (_split(token, user_id, b) for b in ("gender", "age", "city"))
    out: dict = {}
    if sum(gender.values()):
        out |= {"women": share(gender, gender.get("F", 0)), "men": share(gender, gender.get("M", 0))}
    if sum(ages.values()):
        out["ages"] = {k: share(ages, v) for k, v in sorted(ages.items())}
    if sum(cities.values()):
        # Instagram lists at most 45 cities, so a share of their sum would be too high. Gender covers every follower it counted.
        everyone = max(sum(gender.values()), sum(cities.values()))
        top = sorted(cities.items(), key=lambda x: -x[1])[:5]
        out["cities"] = [{"name": k.split(",")[0], "pct": round(v / everyone * 100, 1)} for k, v in top]
    return out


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
