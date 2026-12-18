"""Business contacts a creator has published themselves, read only through the platforms' official APIs.

Looks at their bio, their video descriptions, their other profile if they link it, and the profile of the manager they name.
Never opens a website or a link page, never clicks "View email address", and never guesses an address. See docs/logic/intake.md.
"""

import re
import unicodedata
from collections import Counter
from collections.abc import Callable

from app import contacts as vault
from app.platforms import ADAPTERS, PublicProfile, Unavailable, instagram

EMAIL = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}", re.I)
AT = re.compile(r"\s*[\[({]\s*at\s*[\])}]\s*", re.I)
DOT = re.compile(r"\s*[\[({]\s*dot\s*[\])}]\s*", re.I)
MOBILE = re.compile(r"(?<!\d)(?:\+?91[\s-]*|0)?([6-9](?:[\s-]?\d){9})(?!\d)")
WHATSAPP = re.compile(r"(?:wa\.me/|whatsapp\.com/send/?\?phone=)\+?(?:91)?([6-9]\d{9})(?!\d)", re.I)
MANAGER = re.compile(r"\b(?:managed|manager|management|mgmt|repped|represented|handled)\b(?:\s+(?:exclusively\s+)?by)?\s*[:\-–|]?\s*@([\w.]{2,30})", re.I)
# Wider than the patterns above, because missing one shows it to a client who hasn't asked for it.
HIDDEN = (
    re.compile(r"(?:https?://)?(?:wa\.me|t\.me|(?:api\.|chat\.)?whatsapp\.com)/\S+", re.I),
    re.compile(r"[\w.+-]+(?:@|\s*[\[({]\s*at\s*[\])}]\s*)[\w-]+(?:(?:\.|\s*[\[({]\s*dot\s*[\])}]\s*)[\w-]+)+", re.I),
    MOBILE,
    re.compile(r"\+\d(?:[\s().-]?\d){8,}"),
)
BUSINESS = re.compile(r"business|collab|brand|enquir|inquir|sponsor|work with|manag|promotion|contact", re.I)
LINKS = {
    "instagram": re.compile(r"(?:https?://)?(?:www\.)?instagram\.com/[\w.]+", re.I),
    "youtube": re.compile(r"(?:https?://)?(?:www\.)?youtube\.com/(?:@[\w.-]+|channel/UC[\w-]{22})", re.I),
}


def read(text: str) -> dict[str, str]:
    """The first email, Indian mobile and WhatsApp number in a piece of text."""
    text = DOT.sub(".", AT.sub("@", unicodedata.normalize("NFKC", text)))  # NFKC turns 𝗳𝗮𝗻𝗰𝘆 letters into plain ones.
    found = {}
    if m := WHATSAPP.search(text):
        found["whatsapp"] = m.group(1)
        text = WHATSAPP.sub(" ", text)
    if m := EMAIL.search(text):
        found["email"] = m.group(0).lower()
    if m := MOBILE.search(text):
        found["phone"] = re.sub(r"\D", "", m.group(1))
    return {k: v for k, v in found.items() if not vault.valid(k, v)}


def hide(text: str) -> str:
    """Covers emails, phone numbers and chat links in text a client reads, so a bio can't skip the View button. The rest stays."""
    plain = unicodedata.normalize("NFKC", text)
    covered = plain
    for pattern in HIDDEN:
        covered = pattern.sub("••••", covered)
    return text if covered == plain else covered


def in_descriptions(p: PublicProfile) -> dict[str, str]:
    """An email repeated under several videos next to words like "business enquiries". A one-off is often a sponsor's."""
    seen: Counter[str] = Counter()
    for post in p.posts:
        text = AT.sub("@", unicodedata.normalize("NFKC", post.description))
        seen.update({m.group(0).lower() for m in EMAIL.finditer(text) if BUSINESS.search(text[max(0, m.start() - 120):m.start()])})
    best = seen.most_common(1)
    return {"email": best[0][0]} if best and best[0][1] >= 2 else {}


def linked_profile(p: PublicProfile, platform: str) -> tuple[str, str] | None:
    """(platform, handle) of the creator's profile on the other platform: linked in their bio, or under most videos with the same name."""
    other = "instagram" if platform == "youtube" else "youtube"
    m = LINKS[other].search(p.bio)
    handle = ADAPTERS[other].parse(m.group(0)) if m else None
    if not handle and platform == "youtube":  # Descriptions also link friends and guests, so the name must match the channel's.
        plain = lambda s: re.sub(r"[\W_]+", "", s.lower())  # noqa: E731
        links = Counter(h for x in p.posts for h in {instagram.parse(u) for u in LINKS["instagram"].findall(x.description)} if h)
        handle = next((h for h, n in links.most_common() if n * 2 >= len(p.posts) and plain(h) == plain(p.handle)), None)
    return (other, handle) if handle else None


def find(p: PublicProfile, platform: str, fetch: Callable[[str, str], PublicProfile]) -> tuple[dict[str, str], PublicProfile | None]:
    """({contact type: value}, their other profile). Asks for at most two more profiles; a failed one is skipped."""
    def look(where: str, handle: str) -> PublicProfile | None:
        try:
            return fetch(where, handle)
        except Unavailable:
            return None

    found = {**in_descriptions(p), **read(p.bio)}
    other = look(*link) if (link := linked_profile(p, platform)) else None
    if other:
        found = {**in_descriptions(other), **read(other.bio), **found}
    bios = p.bio + "\n" + (other.bio if other else "")
    handle = instagram.parse(m.group(1).rstrip(".")) if (m := MANAGER.search(unicodedata.normalize("NFKC", bios))) else None
    if handle and handle != p.handle:
        manager = look("instagram", handle)
        theirs = read(manager.bio) if manager else {}
        found["manager_name"] = f"{manager.name} (@{handle})" if manager and manager.name != handle else f"@{handle}"
        if "email" in theirs:
            found["manager_email"] = theirs["email"]
        if phone := theirs.get("phone") or theirs.get("whatsapp"):
            found["manager_phone"] = phone
    return found, other
