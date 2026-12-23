"""Warning signs, key numbers and the trial score."""

from datetime import date, datetime, timedelta, timezone

from app import signs
from app.platforms import Post

NOW = datetime(2026, 12, 20, tzinfo=timezone.utc)
BENCH = {"p5": 1, "p10": 2, "p25": 4, "p50": 6, "p75": 8, "p95": 12, "sample_size": 40, "category": "All", "size": "micro"}


def reel(views, likes, days=10, url=""):
    return Post(at=NOW - timedelta(days=days), is_video=True, views=views, likes=likes, comments=1, url=url)


def test_unusual_reach_needs_flat_likes_and_five_other_reels():
    usual = [reel(10_000, 500, d) for d in range(10, 16)]
    boosted = reel(60_000, 300, url="boosted")
    assert [s["url"] for s in signs.unusual_reach([*usual, boosted])] == ["boosted"]
    assert signs.unusual_reach([*usual, reel(60_000, 3_000)]) == []  # Liked as much as usual: a hit, not a sign.
    assert signs.unusual_reach([*usual[:4], boosted]) == []  # Too few others to compare.


def test_follower_jump_ignores_a_viral_post():
    start = date(2026, 11, 1)
    history = [(start + timedelta(days=i), 10_000 + 100 * i) for i in range(20)]
    history[15:] = [(d, n + 5_000) for d, n in history[15:]]
    jump_day = history[15][0]
    found = signs.follower_jump(history, [reel(1000, 50, d) for d in range(30, 36)])
    assert [s["day"] for s in found] == [jump_day.isoformat()]
    viral = Post(at=datetime.combine(jump_day - timedelta(days=1), datetime.min.time(), timezone.utc), is_video=True, views=9_000, likes=1)
    assert signs.follower_jump(history, [*(reel(1000, 50, d) for d in range(30, 36)), viral]) == []
    assert signs.follower_jump(history[:10], []) == []  # Under two weeks of readings.


def test_against_peers_and_key_numbers():
    bench = {"engagement": BENCH, "comments_per_like": BENCH}
    assert [s["kind"] for s in signs.against_peers(1.5, 20, bench)] == ["low_engagement", "odd_comments"]
    assert signs.against_peers(5, 6, bench) == [] and signs.against_peers(1.5, None, {}) == []
    k = signs.key_numbers({"engagement": 9, "median_views": None}, {"engagement": BENCH})
    assert k["strengths"] == ["Engagement is higher than 3 in 4 similar creators."] and k["concerns"] == []


def test_new_score_rescales_and_caps():
    bench = {"engagement": BENCH}
    s = signs.new_score(6, "clear", [800, 1000], bench, [])
    assert s["score"] == round((25 * 50 + 25 * 100 + 20 * 80) / 70)  # Three parts known: 70 points of weight.
    assert signs.new_score(6, "clear", [800, 1000], bench, [{"kind": "unusual_reach"}])["score"] == 60
    assert signs.new_score(None, "clear", None, bench, [])["reason"] == "Not enough data"
    assert signs.percentile(1, BENCH) == 2.5 and signs.percentile(7, BENCH) == 62.5
