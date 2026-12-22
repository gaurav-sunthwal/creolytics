"""Independent optional reports and reproducible observations. No projections or cross-channel sums."""
from datetime import date, timedelta

from app.platforms import Unavailable


def optional(read, *args, **kwargs):
    """A report unavailable for this account must not discard unrelated reports."""
    try:
        return read(*args, **kwargs)
    except Unavailable as error:
        if error.kind == "blocked":
            raise
        return {}


def performance(overview: dict) -> dict:
    """Ratios use a single reporting window. A missing or zero denominator is not zero performance."""
    result = {}
    views = overview.get("views")
    if views:
        for key in ("shares", "saves", "comments"):
            if key in overview:
                result[key + "PerThousand"] = round(1000 * overview[key] / views, 2)
    if overview.get("reach") and "engaged" in overview:
        result["engagedPercent"] = round(100 * overview["engaged"] / overview["reach"], 1)
    if "subscribersGained" in overview and "subscribersLost" in overview:
        result["netSubscribers"] = overview["subscribersGained"] - overview["subscribersLost"]
    # Compare two complete 7-day windows. Matching weekdays limits weekend bias.
    daily = {date.fromisoformat(row["day"]): row["value"] for row in overview.get("daily", [])}
    if daily:
        end = max(daily)
        values = [daily.get(end - timedelta(days=i)) for i in range(14)]
        if None not in values:
            recent, previous = sum(values[:7]), sum(values[7:])
            if previous:
                result["weeklyChange"] = round(100 * (recent - previous) / previous, 1)
    return result

