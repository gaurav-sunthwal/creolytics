from datetime import date, datetime, timedelta, timezone

from app import score
from app.platforms import Post

NOW = datetime(2026, 12, 15, 12, tzinfo=timezone.utc)


def posts(n=16, views=15_000, likes=900, comments=30, vary=0.2, **kw):
    """One video every 3 days. Views and likes swing by `vary` around the middle."""
    swing = lambda i: 1 + vary * (-1) ** i * (i % 4) / 3  # noqa: E731
    return [Post(at=NOW - timedelta(days=8 + 3 * i), is_video=True, kind="reels", url=f"u{i}", views=round(views * swing(i)), likes=round(likes * swing(i)), comments=comments, **kw) for i in range(n)]


def build(ps, followers=30_000, **kw):
    return score.build(ps, followers, **{"platform": "instagram", "scored": True, "is_ad": lambda p: "#ad" in p.caption, "now": NOW, "follows": 300, "posts_per_week": 3, **kw})


def warnings(r):
    return [c["label"] for c in r["report"]["checks"] if c["ok"] is False]


def test_usual_creator_gets_65_and_a_better_one_more():
    usual = build(posts(likes=690, comments=30))  # 2.4% engagement and half the followers watching: exactly usual for 30K.
    parts = {p["key"]: p["points"] for p in usual["parts"]}
    assert all(abs(parts[k] - 65) <= 1 for k in ("engagement", "reach")) and usual["audience"] == "clear"
    better = build(posts(views=45_000, likes=2500))
    assert better["score"] > usual["score"] and better["score"] <= 100


def test_bought_followers_get_a_warning_and_a_low_score():
    r = build(posts(views=900, likes=40, comments=1), followers=300_000)
    assert r["audience"] == "careful" and r["score"] < 40
    assert {"Followers react", "Followers watch"} <= set(warnings(r))


def test_posts_from_this_week_change_nothing():
    fresh = [Post(at=NOW - timedelta(hours=5 * i + 1), is_video=True, kind="reels", url=f"n{i}", views=90, likes=5, comments=0) for i in range(20)]
    before, after = build(posts()), build(fresh + posts())
    assert (after["score"], after["audience"]) == (before["score"], before["audience"]) and not warnings(after)


def test_bought_likes_and_views():
    assert "Likes vary naturally" in warnings(build(posts(vary=0.01)))
    assert "Views lead to likes" in warnings(build(posts(views=200_000, likes=800)))
    assert "Likes lead to comments" in warnings(build(posts(likes=3000, comments=1)))
    assert "Doesn't follow to get followed" in warnings(build(posts(), follows=6000))


def test_follower_jump_needs_a_week_of_readings():
    day = date(2026, 12, 15)
    steady = [(day - timedelta(days=d), 30_000 - 20 * d) for d in range(10, -1, -1)]
    label = "No sudden follower jumps"
    assert label not in warnings(build(posts(), history=steady))
    assert label in warnings(build(posts(), history=[*steady[:-1], (day, 36_000)]))
    unknown = build(posts(), history=[(day - timedelta(days=1), 20_000), (day, 36_000)])["report"]["checks"]
    assert next(c for c in unknown if c["label"] == label)["ok"] is None
    assert label not in warnings(build(posts(), history=[(day - timedelta(days=20), 30_000), (day, 33_000)]))  # 10% over 20 days.


def test_too_little_data_gives_no_score():
    for ps in ([], posts(3), [Post(at=NOW - timedelta(days=100 + i), is_video=True, views=5, likes=1, comments=1) for i in range(9)]):
        r = build(ps)
        assert (r["score"], r["parts"], r["audience"]) == (None, [], None)
    hidden = [Post(at=p.at, is_video=True, views=p.views) for p in posts()]
    assert build(hidden)["score"] is None and build(posts(), followers=0)["score"] is None


def test_youtube_gets_facts_only():
    r = build(posts(), scored=False, platform="youtube")
    assert r["score"] is None and not {"checks", "expected", "fairPrice", "trendPct"} & set(r["report"]) and r["report"]["top"][0]["times"] is None


def test_report():
    new = Post(at=NOW - timedelta(days=1), is_video=True, kind="reels", views=10, likes=1, comments=0, url="new", caption="#ad #saree")
    r = build([new, *posts(caption="#saree today")])["report"]
    assert r["expected"]["low"] > 10_000  # The day-old reel is still collecting views.
    assert (r["hashtags"], r["ads"], r["posts"]) == (["saree"], 1, 17)
    assert r["formats"][0]["kind"] == "reels" and len(r["top"]) == 3
    weak, strong = build(posts(views=3000))["report"]["fairPrice"], build(posts(views=60_000))["report"]["fairPrice"]
    assert weak["max"] < strong["min"]


def test_breakdown_by_format_and_paid():
    ps = [*posts(4, views=1000, likes=90, comments=10, vary=0), Post(at=NOW - timedelta(days=9), is_video=True, kind="reels", views=500, likes=40, comments=10, caption="#ad", url="a"),
          Post(at=NOW - timedelta(days=9), is_video=False, kind="static", likes=None, comments=3, url="s")]
    rows = {(b["kind"], b["ads"]): b for b in build(ps, followers=10_000)["report"]["breakdown"]}
    assert set(rows) == {("reels", False), ("reels", True), ("static", False)}
    assert rows["reels", False] == {"kind": "reels", "ads": False, "posts": 5, "views": 900, "likes": 80, "comments": 10, "rate": 0.9}
    assert rows["reels", True]["views"] == 500
    assert (rows["static", False]["likes"], rows["static", False]["rate"], rows["static", False]["comments"]) == (None, None, 3)  # Hidden likes are not zero.


def test_history_is_thinned_and_old_jumps_are_forgotten():
    day = NOW.date()
    history = [(day - timedelta(days=d), 20_000 if d > 200 else 30_000 + 10 * (200 - d)) for d in range(364, -1, -1)]
    r = build(posts(), history=history)
    assert 90 < len(r["report"]["history"]) < 135 and r["report"]["gained30d"] == 300
    assert "No sudden follower jumps" not in warnings(r)  # The jump was 200 days ago.


def test_growth():
    day = date(2026, 12, 15)
    assert score.growth([(day - timedelta(days=30), 1000), (day, 1100)], day) == 10.0
    assert score.growth([(day - timedelta(days=10), 1000), (day, 1100)], day) is None and score.growth([], day) is None
