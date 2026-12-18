"""Creator contact details: encrypted at rest, found by blind index, shown masked. The only place plaintext is read back."""

import base64
import hashlib
import hmac
import os
import re
from collections.abc import Iterable

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ContactItem, Creator

# Creator's own contacts are checked for duplicates; a manager's or agency's are shared by many creators, so they aren't.
OWN = ("email", "phone", "whatsapp")
TYPES = (*OWN, "manager_name", "manager_email", "manager_phone")
SOURCES = ("creator", "agency", "bio", "other")
# What a client can ask to see, and where it comes from: the creator's own first, then their manager's.
CLIENT_FIELDS = {"email": ("email", "manager_email"), "phone": ("phone", "whatsapp", "manager_phone")}
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")


def _key(name: str) -> bytes:
    # shortcut: keys come from Render's secret env vars, not a KMS. Before launch, wrap CONTACT_KEY with GCP KMS
    # (envelope encryption) and unwrap it here once at start-up; nothing else changes.
    raw = os.environ.get(name)
    if not raw:
        raise RuntimeError(f"{name} is not set. Generate one with: python -c 'import os,base64;print(base64.b64encode(os.urandom(32)).decode())'")
    key = base64.b64decode(raw)
    if len(key) != 32:
        raise RuntimeError(f"{name} must be 32 bytes, base64-encoded.")
    return key


def normalise(kind: str, value: str) -> str:
    value = value.strip()
    if kind.endswith("email"):
        return value.lower()
    if kind.endswith("phone") or kind == "whatsapp":
        digits = re.sub(r"\D", "", value)
        return digits[-10:] if len(digits) >= 10 else digits  # +91 98765 43210 and 09876543210 are the same number.
    return value


def valid(kind: str, value: str) -> str | None:
    """Why a contact value is rejected, or None."""
    if kind.endswith("email") and not EMAIL.match(value.strip()):
        return "This email address isn't valid."
    if kind.endswith("phone") or kind == "whatsapp":
        digits = re.sub(r"\D", "", value)
        if digits.startswith("91") and len(digits) == 12:
            digits = digits[2:]
        elif digits.startswith("0") and len(digits) == 11:
            digits = digits[1:]
        if len(digits) != 10 or digits[0] not in "6789":
            return "Enter a 10-digit Indian mobile number (+91)."
    return None


def blind_index(kind: str, value: str) -> str:
    # Phone and WhatsApp share one index, so the same number under either type counts as a duplicate.
    group = "email" if kind.endswith("email") else "phone" if kind in ("phone", "whatsapp", "manager_phone") else kind
    return hmac.new(_key("BLIND_INDEX_KEY"), f"{group}:{normalise(kind, value)}".encode(), hashlib.sha256).hexdigest()


def mask(kind: str, value: str) -> str:
    v = value.strip()
    if kind.endswith("email"):
        local, _, domain = v.partition("@")
        return f"{local[:1]}••••@{domain}"
    if kind.endswith("phone") or kind == "whatsapp":
        return f"•••••••{re.sub(r'[^0-9]', '', v)[-3:]}"
    return f"{v[:1]}••••" if v else ""


def encrypt(creator_id: str, kind: str, value: str) -> str:
    nonce = os.urandom(12)
    # The creator id and type are bound to the ciphertext, so a value can't be copied onto another record.
    ct = AESGCM(_key("CONTACT_KEY")).encrypt(nonce, value.encode(), f"{creator_id}:{kind}".encode())
    return "v1:" + base64.b64encode(nonce + ct).decode()


def decrypt_value(owner_id: str, kind: str, blob: str) -> str:
    """Only for decrypt_contacts and an admin approving a contact correction. Callers log the read."""
    raw = base64.b64decode(blob.removeprefix("v1:"))
    return AESGCM(_key("CONTACT_KEY")).decrypt(raw[:12], raw[12:], f"{owner_id}:{kind}".encode()).decode()


def _decrypt(item: ContactItem) -> str:
    return decrypt_value(item.creator_id, item.type, item.value_encrypted)


def decrypt_contacts(db: Session, creator_ids: Iterable[str], *, actor: str, role: str, reason: str, ip: str = "", actor_id: str | None = None, only: Iterable[str] = TYPES) -> dict[str, dict[str, str]]:
    """The one way to read contacts in full: {creator_id: {type: value}}. Every call is written to the audit log."""
    from app.views import audit  # views imports this module

    ids, only = list(dict.fromkeys(creator_ids)), list(only)
    out: dict[str, dict[str, str]] = {i: {} for i in ids}
    if not ids:
        return out
    for item in db.scalars(select(ContactItem).where(ContactItem.creator_id.in_(ids), ContactItem.type.in_(only))):
        out[item.creator_id][item.type] = _decrypt(item)
    handles = dict(db.execute(select(Creator.id, Creator.handle).where(Creator.id.in_(ids))).all())
    audit(db, actor, role, "Contacts decrypted", ", ".join(f"@{handles.get(i, i)}" for i in ids) + f": {reason}", ip=ip, actor_id=actor_id, meta={"reason": reason, "creators": ids, "fields": only})
    return out


def masked(db: Session, creator_ids: Iterable[str]) -> dict[str, dict[str, str]]:
    """{creator_id: {type: masked value}}. Reads no ciphertext."""
    ids = list(creator_ids)
    out: dict[str, dict[str, str]] = {i: {} for i in ids}
    if ids:
        for cid, kind, m in db.execute(select(ContactItem.creator_id, ContactItem.type, ContactItem.value_masked).where(ContactItem.creator_id.in_(ids))):
            out[cid][kind] = m
    return out


def sources(db: Session, creator_id: str) -> dict[str, str]:
    return dict(db.execute(select(ContactItem.type, ContactItem.source).where(ContactItem.creator_id == creator_id)).all())


def put(db: Session, creator_id: str, kind: str, value: str, source: str, actor_id: str) -> None:
    """Sets one contact, replacing any old value of that type. An empty value removes it (drafts and needs-changes only)."""
    item = db.scalar(select(ContactItem).where(ContactItem.creator_id == creator_id, ContactItem.type == kind))
    if not value.strip():
        if item:
            db.delete(item)
        return
    item = item or ContactItem(creator_id=creator_id, type=kind)
    item.value_encrypted, item.value_masked = encrypt(creator_id, kind, value.strip()), mask(kind, value)
    item.blind_index = blind_index(kind, value) if kind in OWN else None
    item.source, item.created_by = source, actor_id
    db.add(item)


def shares_contact(db: Session, creator_id: str) -> bool:
    """True if another (not rejected) creator has one of this creator's own contacts. Compares stored indexes only."""
    mine = select(ContactItem.blind_index).where(ContactItem.creator_id == creator_id, ContactItem.blind_index.is_not(None))
    q = (select(ContactItem.id).join(Creator, Creator.id == ContactItem.creator_id)
         .where(ContactItem.blind_index.in_(mine), ContactItem.creator_id != creator_id, Creator.status != "rejected"))
    return db.scalar(q.limit(1)) is not None


def sellable(db: Session, creator_ids: Iterable[str]) -> set[str]:
    """The creators with a contact we may give a client. Public ones count too (owner's decision, 15 Dec 2026). A manager's name alone doesn't: nobody can be reached with it."""
    return set(db.scalars(select(ContactItem.creator_id).where(ContactItem.creator_id.in_(list(creator_ids)), ContactItem.type != "manager_name").distinct()))
