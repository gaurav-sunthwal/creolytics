"""The moves in a deal between a brand and a creator, with no database access. Described in docs/creator-portal.md."""

import re

from app import classify, public_contacts
from app.models import Campaign, Client, Creator, Deal

OPEN = ("offered", "agreed", "posted")
OTHER = {"brand": "creator", "creator": "brand"}

# action: (the states it starts from, who may do it, the state after). "asked" is the side whose turn it is, "asker" the other one.
STEPS: dict[str, tuple[tuple[str, ...], str, str | None]] = {
    "accept": (("offered",), "asked", "agreed"),
    "counter": (("offered",), "asked", "offered"),
    "decline": (("offered",), "asked", "declined"),
    "withdraw": (("offered",), "asker", "cancelled"),
    "cancel": (("agreed",), "any", "cancelled"),
    "posted": (("agreed", "posted"), "creator", "posted"),
    "changes": (("posted",), "brand", "agreed"),
    "approve": (("posted",), "brand", "done"),
    "sales": (("posted", "done"), "brand", None),  # Commission only.
    "paid": (("agreed", "posted", "done"), "creator", None),
    "message": ((*OPEN, "done"), "any", None),
    "report": ((*OPEN, "done", "declined", "cancelled"), "any", None),
}
NEEDS_TEXT = ("message", "changes", "report", "cancel")


def allowed(d: Deal, side: str, pay: str) -> list[str]:
    """What this side can do now. The screens show exactly these."""
    who = {"any", side, *(["asked" if d.turn == side else "asker"] if d.status == "offered" else [])}
    out = [a for a, (states, by, _) in STEPS.items() if d.status in states and by in who]
    if not d.price or d.paid_at:
        out = [a for a in out if a != "paid"]
    if pay != "paid":
        out = [a for a in out if a != "counter"]
    # shortcut: one payout per deal, so sales are final once it is paid. Add payout rows when brands pay monthly.
    if pay != "commission" or d.paid_at:
        out = [a for a in out if a != "sales"]
    return [a for a in out if a != "report" or not d.report]


def pay_text(c: Campaign, price: int) -> str:
    return {"barter": "free product", "commission": f"{c.commission}% of sales"}.get(c.pay) or rupees(price)


def terms(d: Deal, c: Campaign, client: Client, creator: Creator) -> dict:
    """The agreement both sides accept. Saved word for word on accepting, so later changes to the campaign or to these sentences don't reach it."""
    pay = {
        "barter": "The creator keeps the product. No money is paid.",
        "commission": f"The brand pays the creator {c.commission}% of the sales that come from the creator's own link, and reports those sales here. It pays the creator directly.",
    }.get(c.pay) or f"The brand pays the creator {rupees(d.price)} for all of the work. It pays the creator directly."
    return {
        "brand": client.company, "creator": creator.name, "handle": creator.handle, "title": c.title, "brief": c.brief, "deliverables": c.deliverables, "pay": pay_text(c, d.price),
        "goLive": c.go_live and c.go_live.isoformat(),
        "clauses": [
            "The creator makes the work listed here and posts it on their own account.",
            "The brand can ask for changes before it approves a post.",
            pay,
            "Each post says clearly that it is an ad, for example with Instagram's paid partnership label.",
            "Either side can cancel before the posts are sent, and has to say why.",
            "This agreement is between the brand and the creator. Creolytics isn't part of it and doesn't hold any money.",
        ],
    }


def has_contact(text: str) -> bool:
    """An email, phone number or link. Campaigns and profiles keep these in their own fields."""
    return any(p.search(text) for p in (classify.EMAIL, classify.LINK, public_contacts.MOBILE))


def mismatch(c: Campaign, creator: Creator) -> str | None:
    """Why a creator doesn't fit a campaign, or None."""
    # shortcut: campaigns ask for reels, stories and photo posts only. Give campaigns a platform before YouTube creators can apply.
    if creator.platform != "instagram":
        return "Campaigns are for Instagram posts for now. Brands can still send you offers directly."
    if c.min_followers and creator.followers < c.min_followers or c.max_followers and creator.followers > c.max_followers:
        return "This campaign is for creators with a different number of followers."
    if c.categories and not {creator.category, creator.secondary_category} & set(c.categories):
        return "This campaign is for other categories."
    if c.cities and creator.city.lower() not in {x.lower() for x in c.cities}:
        return "This campaign is for creators in other cities."
    if c.languages and not set(creator.languages or []) & set(c.languages):
        return "This campaign is for creators who post in other languages."
    return None


def result(url: str, creator: Creator) -> dict:
    """A post they sent, with its numbers if our last daily reading included it."""
    code = re.search(r"/(?:p|reel|reels|tv)/([\w-]+)", url) or re.search(r"(?:[?&]v=|youtu\.be/|/shorts/|/live/)([\w-]{6,})", url)
    post = next((x for x in (creator.page or {}).get("posts", []) if code and code.group(1) in (x["url"] or "")), None)
    return {"url": url, **({k: post[k] for k in ("views", "likes", "comments")} if post else {"views": None, "likes": None, "comments": None})}


def rupees(n: int) -> str:
    """₹1,25,000: Indian grouping."""
    head, tail = str(n)[:-3], str(n)[-3:]
    return "₹" + (re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head) + "," if head else "") + tail
