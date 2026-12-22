from datetime import datetime, timezone

from app.models import Client, Creator
from app.rules import benchmark, for_client, js_round, mask_handle, mask_name, unlock_blocker

NOW = datetime(2026, 12, 14, tzinfo=timezone.utc)
SETTINGS = {"blockPerHour": 50, "permissions": {"Unlock creators": {"client": True}}}


def creator(**kw) -> Creator:
    base = dict(
        id="cr_1", name="Riddhi Malvankar", handle="riddhi.drapes", platform="instagram", category="Fashion", city="Pune",
        tier="Metro", languages=["Hindi"], gender="Female", estimated=[], content_types=[], summary="", followers=40_000, posts=300, avg_reel_views=12_000,
        engagement_rate=4.1, fake_follower_pct=6.0, quality_score=80, follower_growth_30d=3.0, rate_per_reel=6000,
        rate_per_story=2000, is_rising=False, recent_posts=[], verified_by="An analyst", last_verified_at=NOW,
        added_at=NOW, status="live", decided_at=None,
    )
    return Creator(**{**base, **kw})


def test_locked_creator_has_public_identity_and_private_contact():
    out = for_client(creator(), ("email", "phone"), unlocked=False, notes="n").model_dump(by_alias=True)
    assert out["name"] == "Riddhi Malvankar" and out["handle"] == "@riddhi.drapes"
    assert out["contacts"] == [] and out["notes"] is None
    assert out["lastVerifiedAt"] == int(NOW.timestamp() * 1000)


def test_unlocked_creator_shows_contact():
    out = for_client(creator(), ("email", "whatsapp"), unlocked=True, notes="n")
    assert (out.name, out.handle, out.contacts, out.manager) == ("Riddhi Malvankar", "@riddhi.drapes", ["email", "phone"], False)


def test_masks_match_frontend():
    assert mask_name("Zoya") == "Zoy•••" and mask_name("Kabir Dev Anand") == "Kabir A." and mask_handle("ab") == "@ab••••••"
    assert js_round(2.5) == 3 and js_round(-0.5) == 0


def test_unlock_blocker_order():
    client = lambda **kw: Client(**{"status": "active", "credits": 5, **kw})  # noqa: E731
    assert unlock_blocker(client(), SETTINGS, 0) is None
    assert "suspended" in unlock_blocker(client(status="suspended", credits=0), SETTINGS, 0)
    assert "out of credits" in unlock_blocker(client(credits=0), SETTINGS, 0)
    assert "limit of 50" in unlock_blocker(client(), SETTINGS, 50)
    assert "turned off" in unlock_blocker(client(), {**SETTINGS, "permissions": {}}, 0)


def test_benchmark_uses_band_then_falls_back_to_per_view():
    peers = [creator(id=f"p{i}", rate_per_reel=r) for i, r in enumerate([4000, 6000, 8000])]
    b = benchmark(peers, creator(rate_per_reel=9000))
    assert (b.average, b.diff_pct, b.sample) == (6000, 50, 3)
    big = [creator(id=f"q{i}", followers=1_000_000, avg_reel_views=10_000, rate_per_reel=5000) for i in range(3)]
    b = benchmark(big, creator(avg_reel_views=10_000, rate_per_reel=5000))
    assert b.label == "Fashion creators with similar reel views" and b.diff_pct == 0
    assert benchmark([], creator()) is None


def test_json_keys_match_frontend_types():
    keys = for_client(creator(), None, unlocked=False).model_dump(by_alias=True).keys()
    assert {"followerGrowth30d", "avgReelViews", "engagementRate", "fakeFollowerPct", "ratePerReel", "isRising", "lastVerifiedAt"} <= keys


def test_locked_creator_hides_contacts_post_links_and_partners():
    c = creator(name="Riddhi Malvankar", summary="Riddhi Malvankar posts sarees. Riddhi also runs @riddhi.drapes.", recent_posts=[{"label": "1 Dec", "views": 1, "likes": 1, "comments": 1, "url": "https://x/1"}],
                page={"bio": "Hi me@riddhi.example +91 98765 43210"}, collabs=[{"brand": "Nivea", "link": "https://x/ad"}], metrics={"medianViews": 900, "adViews": 800, "normalViews": 1000})
    locked = for_client(c, None, unlocked=False).model_dump_json().lower()
    assert "malvankar" in locked and "drapes" in locked and "https://x" not in locked and "nivea" not in locked
    assert "98765" not in locked and "me@riddhi" not in locked
    assert for_client(c, (), unlocked=True).recent_posts[0]["url"] == "https://x/1"
