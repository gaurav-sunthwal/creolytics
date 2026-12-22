"""One field catalogue for validation and rendering. No API measurements are writable here."""
import re
from datetime import date
from typing import Any
from urllib.parse import urlsplit

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.deals import has_contact
from app.public_contacts import hide


def field(key, label, kind="text", *, choices=None, required=False):
    return dict(key=key, label=label, kind=kind, choices=choices, required=required)


def group(key, tab, title, fields, limit=1, note=""):
    return dict(key=key, tab=tab, title=title, fields=fields, limit=limit, note=note)


def pick(key, title, *choices, required=False):
    return field(key, title, "select", choices=list(choices), required=required)


def numbers(**fields):
    return [field(k, v, "number") for k, v in fields.items()]


def shares(**fields):
    return [field(k, v, "percent") for k, v in fields.items()]


channel = pick("platform", "Channel", "Instagram", "YouTube", required=True)
formats = pick("format", "Format", "Reel", "Story", "Carousel", "Photo", "Short", "Video", "Integration", "Live", "UGC", required=True)
period = [field("from", "From", "date", required=True), field("until", "Through", "date", required=True)]
reactions = numbers(views="Views", reach="Unique reach", likes="Likes", comments="Comments", saves="Saves or playlist adds", shares="Shares")
GROUPS = [
    group("intro", "Overview", "Creative direction", [
        field("pitch", "What should a brand hire you for?", "long"), field("topics", "Specialist topics"),
        field("style", "Style and tone"), field("country", "Home country"), field("coverage", "Travel and shoot locations"),
        field("subtitles", "Captions, accessibility and dialects"), field("studio", "Equipment and production team"),
        field("roles", "On camera, voiceover or product only"), field("ugc", "Content for brand channels"),
        field("events", "Events and livestreams"), field("website", "Portfolio website", "url"),
        field("youtube", "YouTube channel", "url"), field("other", "Another channel", "url"),
    ]),
    group("booking", "Overview", "Booking calendar", [
        pick("status", "Availability", "Taking briefs", "Limited slots", "Waitlist", "Fully booked"),
        field("next", "Next shoot date", "date"), *numbers(lead="Lead time in days", slots="Open slots this month"),
        field("hours", "Hours and time zone"), field("management", "Management and signing authority"),
        field("route", "Preferred channel and language"), field("accept", "Best briefs and deal types"),
        field("exclude", "Categories you decline"), field("conflicts", "Competitor commitments and end dates"),
    ], note="Keep personal details in My profile. Brands can request your contact details there."),
    group("audience", "Audience", "Who watches", [
        channel, pick("population", "Audience measured", "Followers", "Reached", "Engaged", "Subscribers", "Viewers", required=True), *period,
        *shares(women="Women", men="Men", other="Other or unspecified", teen="13–17", young="18–24", adult="25–34",
                mid="35–44", mature="45–54", older="55–64", senior="65+"),
        field("languages", "Audience languages"), field("interests", "Interests and relevant communities"),
        field("also", "Other content they watch"), field("active", "Active hours and time zone"),
        field("evidence", "Public evidence", "url"),
    ], 8, "Use an Insights or Studio report. Only add the audience groups you can measure. Leave unknown figures blank."),
    group("mix", "Audience", "Audience breakdowns", [
        channel, pick("dimension", "Breakdown", "Countries", "Cities", "Regions", "Languages", "Devices", "Traffic sources", required=True),
        field("name", "Place, language or source", required=True), field("share", "Share", "percent", required=True),
        field("asOf", "Report date", "date", required=True),
    ], 48, "Add a row per segment. Use the same audience and date for each breakdown."),
    group("insights", "Performance", "Channel insights", [
        channel, *period, *numbers(followers="Followers or subscribers", gained="Gained", lost="Lost", views="Views", unique="Unique viewers",
                                 new="New viewers", returning="Returning viewers", hours="Hours watched", engaged="Engaged views",
                                 impressions="Thumbnail impressions", visits="Profile visits", taps="Link taps", interactions="Interactions"),
        *shares(nonFollowers="Views from non-followers", ctr="Thumbnail CTR", completion="Completion", retention="Average viewed"),
        field("queries", "Traffic and search terms"), field("source", "Report name and method"), field("evidence", "Public evidence", "url"),
    ], 12, "Use comparable reporting windows to show a trend. Do not add estimates."),
    group("formats", "Performance", "Typical results by format", [
        channel, formats, *period, *numbers(sample="Items measured", median="Median views", mean="Average views", low="Lower quartile",
           high="Upper quartile", paid="Sponsored median views", organic="Regular median views", likes="Average likes", comments="Average comments",
           day="Views after 24 hours", week="Views after 7 days", month="Views after 30 days"),
        *shares(followerRate="Engagement per follower", viewRate="Engagement per view", reachRate="Engagement per reach",
                saveRate="Save rate", shareRate="Share rate"), field("method", "Sample and exclusions"),
    ], 12),
    group("work", "Work", "Selected work", [
        field("title", "Title", required=True), channel, formats, field("date", "Published", "date", required=True),
        field("link", "Public post", "url"), field("brief", "Story, tags and creative role", "long"), field("audio", "Audio and licences"),
        pick("paid", "Placement", "Sponsored", "Organic", "Gifted", "Affiliate"), *reactions,
        *numbers(seconds="Duration in seconds", segment="Sponsor seconds", promoted="Promoted views", crosspost="Facebook views",
                 watch="Watch hours", duration="Average seconds watched", follows="New follows", reposts="Reposts", dislikes="Dislikes",
                 skips="Early skips", cards="End screen actions", peak="Peak concurrent viewers", average="Average concurrent viewers", chat="Chat messages"),
        *shares(retention="Sponsor retention", completion="Completion"), field("response", "Comment themes and replies"),
    ], 12, "Share work you can show publicly. Leave private links and account details out."),
    group("stories", "Work", "Instagram Story frames", [
        field("title", "Sequence name", required=True), field("date", "Published", "date", required=True),
        field("frame", "Frame number", "number", required=True),
        *numbers(views="Views", reach="Reach", replies="Replies", shares="Shares", forward="Forward", back="Back", next="Next story",
                 exits="Exits", clicks="Link taps", stickers="Sticker actions"),
        *shares(retention="Sequence retention", tapRate="Link tap rate"),
    ], 24),
    group("brands", "Partnerships", "Campaign results", [
        field("brand", "Brand", required=True), field("date", "Campaign date", "date", required=True), field("deliverables", "Deliverables and goal"),
        field("result", "Outcome, attribution and reporting window", "long"), field("proof", "Published case study", "url"),
        *numbers(repeats="Projects together", views="Views", clicks="Clicks", visits="Landing visits", leads="Leads", signups="Signups",
                 installs="Installs", orders="Orders", customers="New customers", refunds="Returns"),
        field("sales", "Net sales", "money"), field("cpa", "Acquisition cost", "money"), *shares(conversion="Conversion rate"),
        field("return", "Ad spend and return"), field("reference", "Approved reference"),
    ], 12, "Only share results the brand has cleared for publication. Never include customer information."),
    group("trust", "Partnerships", "Working record", [
        *period, *numbers(completed="Completed jobs", cancelled="Cancelled jobs", repeat="Repeat clients", response="Typical response in hours"),
        *shares(onTime="Delivered on time"), field("basis", "Evidence and context"), field("proof", "Public record", "url"),
    ]),
    group("prices", "Pricing", "Extra services", [field(key, title, "money") for key, title in dict(
        carousel="Carousel", collab="Collab post", short="YouTube Short", integration="YouTube integration",
        video="Dedicated video", community="Community post", live="Live or appearance", ugc="Production only",
        rush="Rush supplement", rights="Paid usage fee", exclusive="Exclusivity fee", raw="Raw files").items()],
        note="Prices in rupees. Set your Reel, Story and photo prices in My profile."),
    group("packages", "Pricing", "Packages and retainers", [
        field("name", "Package", required=True), field("includes", "What's included", "long", required=True),
        field("price", "Package price", "money", required=True),
    ], 8),
    group("costs", "Pricing", "Quote conditions", [
        field("expiry", "Rates valid through", "date"), field("minimum", "Minimum brief", "money"),
        field("discount", "Volume discounts"), field("barter", "Barter and product value"), field("affiliate", "Affiliate terms"),
        field("expenses", "Travel and production"), field("taxes", "Agency fee and taxes"),
    ]),
    group("terms", "Terms", "Delivery and rights", [
        field("schedule", "Draft and posting schedule"), field("creative", "Creative requirements"),
        field("revision", "Approval and revisions"), field("returns", "Shipping and returns"),
        field("reuse", "Organic reuse"), field("ads", "Paid amplification and duration"),
        field("exclusivity", "Category exclusivity"), field("files", "Raw files, likeness and edits"),
        field("music", "Music and third-party clearances"), field("cancel", "Cancellation and remedies"),
        field("payment", "Payments and invoices"), field("reporting", "Reporting commitments"),
    ]),
]


class KitIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    version: int = Field(ge=0)
    published: bool
    values: dict[str, list[dict[str, Any]]]


def valid_url(value, key):
    try:
        url = urlsplit(value)
        host = url.hostname or ""
        return (url.scheme == "https" and url.netloc.lower() == host and "\\" not in value
                and re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,63}", host)
                and not any(c.isspace() for c in value)
                and (key != "youtube" or host in {"youtube.com", "www.youtube.com", "m.youtube.com"}))
    except ValueError:
        return False


def clean(field, value):
    kind = field["kind"]
    if kind in ("percent", "number", "money"):
        if kind == "percent":
            return type(value) in (int, float) and 0 <= value <= 100
        return type(value) is int and (1 if kind == "money" or field["key"] in ("frame", "sample") else 0) <= value <= 10**12
    if not isinstance(value, str) or not value.strip() or len(value) > (600 if kind in ("url", "long") else 180):
        return False
    if kind == "date":
        try:
            return date.fromisoformat(value).isoformat() == value
        except ValueError:
            return False
    if kind == "select":
        return value in field["choices"]
    if kind == "url":
        return bool(valid_url(value, field["key"])) and hide(value) == value
    return not has_contact(value) and hide(value) == value


def validate(body: KitIn):
    values = body.values
    if values.keys() - {g["key"] for g in GROUPS} or (body.published and not values):
        raise HTTPException(422, "Choose at least one listed section to publish.")
    totals = {}
    seen = set()
    for g in GROUPS:
        key = g["key"]
        if key not in values:
            continue
        fields = {f["key"]: f for f in g["fields"]}
        if not 1 <= len(values[key]) <= g["limit"]:
            raise HTTPException(422, f"Check the number of entries in {g['title']}.")
        for i, row in enumerate(values[key], start=1):
            def fail(message):
                raise HTTPException(422, f"{g['title']} ({i}). {message}")

            if not row or row.keys() - fields.keys():
                fail("Check the fields in this entry.")
            for name, f in fields.items():
                if name in row and isinstance(row[name], str):
                    row[name] = row[name].strip()
                if name in row and not clean(f, row[name]):
                    fail(f"Check the value for {f['label']}. Keep contacts and links out of text.")
                if body.published and f["required"] and name not in row:
                    fail(f"Add {f['label']}.")
            if "from" in row and "until" in row and row["from"] > row["until"]:
                fail("Start date must come before the end date.")
            if any(row.get(k, "") > date.today().isoformat() for k in ("date", "until", "from", "asOf")):
                fail("Report dates cannot be in the future.")
            if key == "audience":
                for keys in (("women", "men", "other"), ("teen", "young", "adult", "mid", "mature", "older", "senior")):
                    if sum(row.get(k, 0) for k in keys) > 100.001:
                        fail("Shares cannot add up to more than 100%.")
            if key == "formats":
                quartiles = [row[k] for k in ("low", "median", "high") if k in row]
                if quartiles != sorted(quartiles):
                    fail("Check the quartile and median order.")
            if row.get("platform") == "YouTube" and row.get("format") in ("Story", "Reel", "Carousel", "Photo") or (
                    row.get("platform") == "Instagram" and row.get("format") in ("Integration", "Short")):
                fail("Choose a format that matches the channel.")
            if not body.published:
                continue
            if key == "mix":
                bucket = (row["platform"], row["dimension"], row["asOf"])
                totals[bucket] = totals.get(bucket, 0) + row["share"]
                if totals[bucket] > 100.001:
                    fail("Shares cannot add up to more than 100%.")
            unique = {"mix": ("platform", "dimension", "asOf", "name"), "stories": ("title", "date", "frame"),
                      "insights": ("platform", "until"), "audience": ("platform", "population", "until"),
                      "formats": ("platform", "format", "until")}.get(key)
            if unique:
                identity = (key, *(str(row[k]).casefold() for k in unique))
                if identity in seen:
                    fail("This entry is already listed.")
                seen.add(identity)


def confirmed_rates(creator):
    # Existing quotes are only marked creator-supplied while still current.
    return {k: v for k, v in (creator.shared or {}).get("rates", {}).items()
             if k in ("reel", "story", "post", "youtube") and v == (creator.rate_card or {}).get(k, {}).get("min")}


def for_brand(account, creator):
    kit = creator.media_kit
    if not kit or not kit["published"] or not account.verified_at:
        return None
    rates = confirmed_rates(creator)
    # Unknown groups stay null on read. Sparse fields in an existing row are
    # intentionally left absent so a genuine measured zero remains distinguishable.
    values = {g["key"]: kit["values"].get(g["key"]) for g in GROUPS}
    return dict(values=values, updated=kit["updated"], verified=account.verified_at.date().isoformat(),
                rates=rates, groups=[g for g in GROUPS if g["key"] in kit["values"]])
