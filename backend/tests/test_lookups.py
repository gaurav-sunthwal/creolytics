"""Look up's saved readings and audience checks."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from app.db import SessionLocal
from app.models import ApiUsage
from app.routers import live
from tests.test_intake import new, outside  # noqa: F401
from tests.test_portal import http, people  # noqa: F401

NOW = datetime.now(timezone.utc)


def look(handle, followers=100_000, at=NOW, platform="instagram", key="k", likes=2000):
    posts = [{"at": (at - timedelta(days=8 + i)).isoformat(), "views": 40_000 + i * 3000, "likes": likes + i * likes // 15, "comments": 40} for i in range(10)]
    return http.post("/lookups", headers={"X-Lookup-Key": key}, json={"platform": platform, "handle": handle, "followers": followers, "follows": 300, "readAt": at.isoformat(), "posts": posts})


def test_only_our_sites_can_save(monkeypatch):
    monkeypatch.delenv("LOOKUP_KEY", raising=False)
    assert look(new(), key="").status_code == 401  # Not set up: closed, not open.
    monkeypatch.setenv("LOOKUP_KEY", "k")
    assert look(new(), key="wrong").status_code == 401
    assert look(new()).status_code == 200


def test_one_reading_a_day_and_real_checks(monkeypatch):
    monkeypatch.setenv("LOOKUP_KEY", "k")
    h = new()
    look(h, 90_000, NOW - timedelta(days=10))
    look(h.upper(), 99_000)
    got = look(h, 100_000).json()
    assert [x["followers"] for x in got["history"]] == [90_000, 100_000]  # Today's second look replaces the first.
    checks = {c["label"]: c["ok"] for c in got["checks"]}
    assert checks["Followers react"] and checks["Followers watch"] and checks["No sudden follower jumps"]
    assert {c["label"]: c["ok"] for c in look(new(), likes=10).json()["checks"]}["Followers react"] is False


def test_accounts_too_big_to_compare_get_no_warning(monkeypatch):
    monkeypatch.setenv("LOOKUP_KEY", "k")
    checks = {c["label"]: c for c in look(new(), 200_000_000).json()["checks"]}
    assert checks["Followers react"]["ok"] is None and checks["Followers watch"]["ok"] is None
    assert "daily" not in checks["No sudden follower jumps"]["text"]


def test_accounts_above_30_lakh_are_checked(monkeypatch):
    monkeypatch.setenv("LOOKUP_KEY", "k")
    checks = {c["label"]: c["ok"] for c in look(new(), 6_000_000, likes=20_000).json()["checks"]}
    assert checks["Followers react"] is not None and checks["Followers watch"] is not None


def test_youtube_and_x_get_history_but_no_checks(monkeypatch):
    monkeypatch.setenv("LOOKUP_KEY", "k")
    h = new()
    look(h, 5, NOW - timedelta(days=40), "youtube")
    got = look(h, platform="youtube").json()
    assert got["checks"] == [] and len(got["history"]) == 1  # Older than 30 days is never shown.
    assert look(h, platform="x").json()["checks"] == []


def test_youtube_channel_search(monkeypatch):
    from app.platforms import youtube
    asked = []

    def answer(path, **params):
        asked.append(path)
        if path == "search":
            return {"items": [{"id": {"channelId": i}} for i in ("a", "b", "c", "gone")]}
        channel = lambda i, handle, **stats: {"id": i, "snippet": {"title": i.upper(), "customUrl": handle}, "statistics": stats}  # noqa: E731
        return {"items": [channel("c", "@Hidden", hiddenSubscriberCount=True, subscriberCount="0"), channel("b", "@shop", subscriberCount="12"), channel("a", "@FitRao", subscriberCount="842000")]}

    monkeypatch.setenv("LOOKUP_KEY", "k")
    monkeypatch.setenv("YOUTUBE_API_KEY", "y")
    monkeypatch.setattr(youtube, "_get", answer)
    with SessionLocal() as db:
        db.execute(delete(ApiUsage).where(ApiUsage.service == "youtube"))
        db.commit()
    ask = lambda key="k": http.get("/youtube-channels", params={"q": "fitness Bengaluru"}, headers={"X-Lookup-Key": key})  # noqa: E731
    assert ask("wrong").status_code == 401 and not asked
    assert ask().json() == [{"handle": "fitrao", "name": "A", "followers": 842_000}, {"handle": "hidden", "name": "C", "followers": None}]
    monkeypatch.setattr(live, "YOUTUBE_UNITS", youtube.SEARCH_UNITS)
    assert ask().status_code == 503 and asked == ["search", "channels"]  # Over the limit, YouTube isn't asked.
