import json
import uuid
from pathlib import Path
from typing import Annotated

import firebase_admin
from fastapi import Depends, HTTPException, Request
from firebase_admin import auth as fb_auth, credentials, exceptions as fb_exceptions
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import DEV_AUTH, FIREBASE_CREDENTIALS
from app.db import get_db
from app.models import Analyst, Client, Member, Profile, Settings

_firebase: firebase_admin.App | None = None
Db = Annotated[Session, Depends(get_db)]


def _verify(token: str) -> dict:
    global _firebase
    if DEV_AUTH and token.startswith("dev:"):
        # Local only: any uid, with a phone so OTP-gated routes work.
        uid = token[4:]
        return {"uid": uid, "phone_number": "+910000000000", "email": f"{uid}@dev.example", "email_verified": True}
    if not FIREBASE_CREDENTIALS:
        raise HTTPException(503, "Sign-in isn't set up. Add FIREBASE_CREDENTIALS.")
    # The JSON itself (as on Render) or a path to the key file (local: secrets/firebase-admin.json).
    raw = FIREBASE_CREDENTIALS.strip()
    cert = json.loads(raw) if raw.startswith("{") else str(Path(__file__).resolve().parent.parent / raw)
    _firebase = _firebase or firebase_admin.initialize_app(credentials.Certificate(cert))
    try:
        return fb_auth.verify_id_token(token, app=_firebase)
    except (ValueError, fb_exceptions.FirebaseError):
        raise HTTPException(401, "Your session has expired. Sign in again.")


def _first_sign_in(db: Session, claims: dict) -> Profile:
    """Joins an analyst invite or a brand invite, or else opens a new brand account with no credits."""
    uid, name = claims["uid"], claims.get("name")
    # Only a verified email may claim an invite, or anyone could sign up as an invited analyst.
    email = (claims.get("email") or "").lower() if claims.get("email_verified") else ""
    if email and (analyst := db.scalar(select(Analyst).where(Analyst.email == email))):
        analyst.status = "active"
        return Profile(uid=uid, email=email, name=analyst.name, role="analyst")
    if email and (member := db.scalar(select(Member).where(Member.email == email, Member.status == "invited"))):
        member.status = "active"
        return Profile(uid=uid, email=email, name=name or member.name, role="client", client_id=member.client_id)
    client = Client(id=f"CL-{uuid.uuid4().hex[:10]}", company=name or email or "New brand")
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
        db.add(profile := _first_sign_in(db, claims))
        try:
            db.commit()
        except IntegrityError:  # Two first requests at once: the other one created it.
            db.rollback()
            profile = db.get(Profile, claims["uid"])
    # Firebase puts the number on the token once phone OTP is linked, so the token is the proof.
    if claims.get("phone_number") and profile.phone != claims["phone_number"]:
        profile.phone = claims["phone_number"]
        db.commit()
    return profile


CurrentProfile = Annotated[Profile, Depends(current_profile)]


def current_client(profile: CurrentProfile, db: Db) -> tuple[Profile, Client]:
    if profile.role != "client" or not profile.client_id:
        raise HTTPException(403, "Only brand accounts can do this.")
    return profile, db.get(Client, profile.client_id)


def current_analyst(profile: CurrentProfile) -> Profile:
    if profile.role != "analyst":
        raise HTTPException(403, "Only analysts can do this.")
    return profile


def current_admin(profile: CurrentProfile) -> Profile:
    if profile.role != "admin":
        raise HTTPException(403, "Only admins can do this.")
    return profile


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
AnalystMe = Annotated[Profile, Depends(current_analyst)]
AdminMe = Annotated[Profile, Depends(current_admin)]
