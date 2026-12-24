import json
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Literal

import firebase_admin
from fastapi import Depends, HTTPException, Request
from firebase_admin import auth as fb_auth, credentials, exceptions as fb_exceptions
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import DEV_AUTH, FIREBASE_CREDENTIALS, REQUIRE_2FA, STAFF_IDLE_MINUTES
from app.db import elevated, get_db, set_rls
from app.models import Analyst, AuditEvent, Client, CreatorAccount, Member, Profile, Settings
from app.views import alert, audit

_firebase: firebase_admin.App | None = None
_firebase_lock = threading.Lock()
Db = Annotated[Session, Depends(get_db)]


def _app() -> firebase_admin.App:
    global _firebase
    if not FIREBASE_CREDENTIALS:
        raise HTTPException(503, "Sign-in isn't set up. Add FIREBASE_CREDENTIALS.")
    # The JSON itself (as on Render) or a path to the key file (local: secrets/firebase-admin.json).
    raw = FIREBASE_CREDENTIALS.strip()
    cert = json.loads(raw) if raw.startswith("{") else str(Path(__file__).resolve().parent.parent / raw)
    with _firebase_lock:  # The first requests after a start arrive together, and a second initialize_app raises.
        _firebase = _firebase or firebase_admin.initialize_app(credentials.Certificate(cert))
    return _firebase


def sign_in_token(uid: str) -> str:
    """Signs someone in who proved who they are another way, such as with Instagram."""
    return fb_auth.create_custom_token(uid, app=_app()).decode()


def _verify(token: str) -> dict:
    if DEV_AUTH and token.startswith("dev:"):
        # Local only: any uid, with a phone so OTP-gated routes work.
        uid = token[4:]
        return {"uid": uid, "phone_number": "+910000000000", "email": f"{uid}@dev.example", "email_verified": True, "dev": True}
    try:
        return fb_auth.verify_id_token(token, app=_app())
    except (ValueError, fb_exceptions.FirebaseError):
        raise HTTPException(401, "Your session has expired. Sign in again.")


INVITE_TTL = timedelta(hours=48)
STAFF = ("analyst", "admin")
CREATOR_JOIN = "/creator/join"  # The creator portal calls this first, so a new person there doesn't become a brand.


def _first_sign_in(db: Session, claims: dict, creator: bool) -> Profile:
    """A creator if they came through the creator portal. Otherwise joins an analyst invite or a brand invite, or opens a new brand account with the Basic plan's credits."""
    uid, name = claims["uid"], claims.get("name")
    if creator:
        return Profile(uid=uid, email=(claims.get("email") or "").lower() or None, name=name, role="creator")
    # Only a verified email may claim an invite, or anyone could sign up as an invited analyst.
    email = (claims.get("email") or "").lower() if claims.get("email_verified") else ""
    analyst = db.scalar(select(Analyst).where(Analyst.email == email, Analyst.status == "invited")) if email else None
    if analyst and analyst.invited_at and analyst.invited_at >= datetime.now(timezone.utc) - INVITE_TTL:
        analyst.status = "active"
        return Profile(uid=uid, email=email, name=analyst.name, role="analyst")
    if email and (member := db.scalar(select(Member).where(Member.email == email, Member.status == "invited"))):
        member.status = "active"
        return Profile(uid=uid, email=email, name=name or member.name, role="client", client_id=member.client_id)
    free = next((p["credits"] for p in load_settings(db)["plans"] if p["name"] == "Basic"), 0)  # The pricing page promises these.
    client = Client(id=f"CL-{uuid.uuid4().hex[:10]}", company=name or email or "New brand", credits=free, needs_setup=True)
    db.add(client)
    db.flush()
    if email:
        db.add(Member(id=f"mb_{uuid.uuid4().hex[:12]}", client_id=client.id, name=name or email, email=email, role="Owner", status="active"))
    return Profile(uid=uid, email=email or None, name=name, role="client", client_id=client.id)


def current_profile(request: Request, db: Db) -> Profile:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Sign in to continue.")
    claims = _verify(token)
    profile = db.get(Profile, claims["uid"])
    if not profile:
        db.add(profile := _first_sign_in(db, claims, request.url.path == CREATOR_JOIN))
        try:
            db.commit()
        except IntegrityError:  # Two first requests at once: the other one created it.
            db.rollback()
            profile = db.get(Profile, claims["uid"])
    # Firebase puts the number on the token once phone OTP is linked, so the token is the proof.
    if claims.get("phone_number") and profile.phone != claims["phone_number"]:
        profile.phone = claims["phone_number"]
        db.commit()
    # Checked on every request, so suspending someone ends all their sessions at once.
    if profile.status == "suspended":
        raise HTTPException(403, "Your account is suspended.")
    if profile.role in STAFF:
        _staff_session(db, profile, claims, request)
    set_rls(db, profile.role, profile.uid)
    return profile


def _staff_session(db: Session, profile: Profile, claims: dict, request: Request) -> None:
    """2FA, the idle timeout and new-device alerts for analysts and admins."""
    dev = DEV_AUTH and claims.get("dev")
    if REQUIRE_2FA and not dev and not claims.get("firebase", {}).get("sign_in_second_factor"):
        raise HTTPException(403, "Sign in with your authenticator app (2FA) to use the portal.")
    now = datetime.now(timezone.utc)
    auth_at = datetime.fromtimestamp(claims["auth_time"], timezone.utc) if "auth_time" in claims else now
    idle = timedelta(minutes=STAFF_IDLE_MINUTES)
    if profile.last_seen_at and now - profile.last_seen_at > idle and auth_at <= profile.last_seen_at:
        raise HTTPException(401, f"You were signed out after {STAFF_IDLE_MINUTES} minutes without activity. Sign in again.")
    if not profile.last_auth_at or auth_at > profile.last_auth_at:
        ua = request.headers.get("user-agent", "")[:400]
        known = db.scalar(select(AuditEvent.id).where(AuditEvent.actor_id == profile.uid, AuditEvent.action == "Signed in", AuditEvent.user_agent == ua).limit(1))
        audit(db, profile.name or profile.email or profile.uid, profile.role, "Signed in", ua or "unknown device", request=request, actor_id=profile.uid)
        if profile.last_auth_at and not known:
            alert(db, "New device sign-in", f"{profile.name or profile.email} signed in from a new device: {ua or 'unknown'}", request=request)
        profile.last_auth_at = auth_at
    if not profile.last_seen_at or now - profile.last_seen_at > timedelta(minutes=1) or profile.last_auth_at == auth_at:
        profile.last_seen_at = now
    if db.dirty or db.new:
        db.commit()


CurrentProfile = Annotated[Profile, Depends(current_profile)]


def current_client(profile: CurrentProfile, db: Db) -> tuple[Profile, Client]:
    if profile.role != "client" or not profile.client_id:
        raise HTTPException(403, "Only brand accounts can do this.")
    return profile, db.get(Client, profile.client_id)


def _denied(db: Session, profile: Profile, request: Request, message: str):
    """Logs and alerts on a wrong-role request, then refuses it."""
    db.rollback()
    who = profile.name or profile.email or profile.uid
    audit(db, who, profile.role, "Permission denied", f"{request.method} {request.url.path}", request=request, actor_id=profile.uid)
    alert(db, "Permission denied", f"{who} ({profile.role}) tried {request.method} {request.url.path}", request=request)
    db.commit()
    raise HTTPException(403, message)


def current_analyst(profile: CurrentProfile, db: Db, request: Request) -> Profile:
    if profile.role != "analyst":
        _denied(db, profile, request, "Only analysts can do this.")
    return profile


def current_admin(profile: CurrentProfile, db: Db, request: Request) -> Profile:
    if profile.role != "admin":
        _denied(db, profile, request, "Only admins can do this.")
    return profile


def current_creator(profile: CurrentProfile, db: Db, platform: Literal["instagram", "youtube"] = "instagram") -> tuple[Profile, CreatorAccount]:
    """The login's account on the platform the portal is showing (?platform=). Every creator login has one per platform it opened."""
    if profile.role != "creator":
        raise HTTPException(403, "This login belongs to a brand or to our team. Use another email address for your creator account.")
    if not (account := db.get(CreatorAccount, (profile.uid, platform))):
        db.execute(insert(CreatorAccount).values(uid=profile.uid, platform=platform).on_conflict_do_nothing())  # Two first requests can arrive at once.
        db.commit()
        account = db.get(CreatorAccount, (profile.uid, platform))
    return profile, account


def self_managed(db: Session, creator_id: str) -> bool:
    """True when the creator runs this record from the creator portal. Then analysts leave it alone."""
    with elevated(db):  # Analysts can't see creators' logins.
        return db.scalar(select(CreatorAccount.uid).where(CreatorAccount.creator_id == creator_id)) is not None


def load_settings(db: Session) -> dict:
    row = db.get(Settings, 1)
    if not row:
        raise HTTPException(503, "Settings are missing. Run the seed script.")
    return row.data


def require(db: Session, permission: str, role: str) -> None:
    """Admins can switch individual permissions off per role in Settings."""
    if not load_settings(db).get("permissions", {}).get(permission, {}).get(role, False):
        raise HTTPException(403, f"An admin has turned off “{permission.lower()}” for your role.")


ClientMe = Annotated[tuple[Profile, Client], Depends(current_client)]
CreatorMe = Annotated[tuple[Profile, CreatorAccount], Depends(current_creator)]
AnalystMe = Annotated[Profile, Depends(current_analyst)]
AdminMe = Annotated[Profile, Depends(current_admin)]
