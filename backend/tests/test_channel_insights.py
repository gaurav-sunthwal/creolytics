from datetime import date, timedelta

from app.channel_insights import performance
from app.platforms import Unavailable, instagram_login, youtube_login


def test_growth_requires_two_whole_weeks_and_keeps_zero():
    assert performance({"views": 0, "saves": 3}) == {}
    assert performance({"views": 800, "saves": 0, "shares": 2, "reach": 100, "engaged": 14,
                        "subscribersGained": 3, "subscribersLost": 8}) == {
        "savesPerThousand": 0, "sharesPerThousand": 2.5, "engagedPercent": 14, "netSubscribers": -5}
    rows = [{"day": (date.today() - timedelta(days=i)).isoformat(), "value": 150 if i < 7 else 100} for i in range(14)]
    assert performance({"daily": rows}) == {"weeklyChange": 50}
    assert not performance({"daily": rows[1:]})
    assert not performance({"daily": [x | {"value": 0} for x in rows]})


def test_one_unsupported_instagram_metric_does_not_drop_other_results(monkeypatch):
    def read(method, url, params):
        if url.endswith("/media"):
            return {"data": [{"timestamp": "2026-09-20T00:00:00Z", "permalink": "javascript:bad", "insights": {"data": [
                {"name": "saved", "values": [{"value": 0}]}, {"name": "reach", "values": [{"value": 400}]}]}}]}
        if "replies" in params["metric"]:
            raise Unavailable("error", "unsupported")
        if params["metric_type"] == "time_series":
            return {"data": [{"name": "reach", "values": [{"end_time": "2026-09-21T07:00:00+0000", "value": 201}]}]}
        return {"data": [{"name": k, "total_value": {"value": 10}} for k in params["metric"].split(",")]}
    monkeypatch.setattr(instagram_login, "_call", read)
    got = instagram_login.overview("test", "example")
    assert got["reach"] == got["profileVisits"] == got["saves"] == got["linkTaps"] == 10 and "replies" not in got
    assert got["daily"] == [{"day": "2026-09-20", "value": 201}]
    assert got["media"][0]["saves"] == 0 and got["media"][0]["url"] is None


def test_youtube_insights_are_independent_and_keep_precision(monkeypatch):
    def read(headers, params):
        dim = params.get("dimensions")
        if dim == "gender":
            raise Unavailable("error", "restricted")
        if dim == "day":
            return {"rows": [[(date.today() - timedelta(days=1)).isoformat(), 20, 5, 89]]}
        if dim == "deviceType":
            return {"rows": [["MOBILE", 138]]}
        if not dim and "averageViewPercentage" in params["metrics"]:
            return {"columnHeaders": [{"name": "views"}, {"name": "averageViewPercentage"}], "rows": [[320, 46.23]]}
        return {}
    monkeypatch.setattr(youtube_login, "_call_report", read)
    monkeypatch.setattr(youtube_login, "_access", lambda _: "fixture")
    audience, o, changes = youtube_login.dashboard("fixture")
    assert not audience and o["averageViewPercentage"] == 46.23 and o["devices"][0]["value"] == 138
    assert list(changes.values()) == [15] and o["daily"][0]["value"] == 89
