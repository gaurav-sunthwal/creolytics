"""Creators read from Instagram or YouTube on the spot, shown like our own."""

import time

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Creator, CreatorSnapshot, LookupReading
from app.platforms import Unavailable, instagram
from tests.test_intake import new, outside, post, profile  # noqa: F401
from tests.test_portal import as_, http, people  # noqa: F401
from tests.test_search import live as ours


def read(handle, platform="instagram", uid="cl"):
    return http.get(f"/live/{platform}/{handle}", headers=as_(uid))


def test_someone_new_looks_like_our_own_and_is_not_saved(outside):  # noqa: F811
    h = new()
    outside.profiles[h] = profile(h, bio="Yoga in Pune. Call 9876543210", avatar="https://x.cdninstagram.com/a.jpg", posts=[post(d, views=8000, likes=500, caption="Mail me at a@mail.test") for d in range(8, 20)])
    got = read(h).json()
    c = got["creator"]
    assert (c["id"], c["handle"], c["name"], c["followers"], c["medianViews"], c["posts"]) == (f"live:instagram:{h}", f"@{h}", "Riddhi", 20_000, 8000, 90)
    assert c["avatar"] and c["engagementRate"] and c["qualityScore"] and c["recentPosts"] and c["unlocked"] is False
    assert len(got["page"]["posts"]) == 12 and got["keyNumbers"]["rows"]
    assert "9876543210" not in str(got) and "a@mail.test" not in str(got)
    with SessionLocal() as db:
        assert not db.scalar(select(func.count()).select_from(Creator).where(Creator.handle == h))
        assert not db.scalar(select(func.count()).select_from(CreatorSnapshot).where(CreatorSnapshot.creator_id == c["id"]))
        assert db.scalar(select(LookupReading.followers).where(LookupReading.handle == h)) == 20_000
    assert http.post("/creator-requests", json={"platform": "instagram", "handle": h}, headers=as_("cl")).json() == {"state": "requested"}

    outside.profiles[h] = Unavailable("error", "Should not be asked again today")
    assert read(h.upper()).json() == got


def test_our_own_creator_comes_from_our_database(outside):  # noqa: F811
    cid = ours(category="Travel")
    outside.profiles[cid] = Unavailable("error", "Not needed")
    assert read(cid).json()["creator"]["id"] == cid


def test_refusals(outside, monkeypatch):  # noqa: F811
    h = new()
    assert read(h, uid="an1").status_code == 403 and http.get(f"/live/instagram/{h}").status_code == 401
    assert read("not a handle").status_code == 404 and read(h, platform="x").status_code == 422
    outside.profiles[h] = Unavailable("not_found", "Personal account")
    assert read(h).status_code == 404
    monkeypatch.setattr(instagram, "_used", (time.time(), 85))
    outside.profiles[h] = profile(h)
    assert read(h).status_code == 503  # Keeps the rest of the hour for analysts.
    monkeypatch.setattr(instagram, "_used", (time.time() - 3600, 85))
    assert read(h).status_code == 200


def test_youtube_without_calculated_ratings(outside):  # noqa: F811
    h = new()
    outside.profiles[h] = profile(h)
    c = read(h, platform="youtube").json()["creator"]
    assert c["medianViews"] and c["engagementRate"] is None and c["qualityScore"] is None
