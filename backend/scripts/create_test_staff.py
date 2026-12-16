"""Creates (or resets) the test analyst and admin from TEST_* in .env: a Firebase email/password user plus their profile.

Usage, after `alembic upgrade head`: uv run python -m scripts.create_test_staff
Local testing only. Delete these users in the Firebase console before real analysts start.
"""

import json
import os
import uuid
from pathlib import Path

import firebase_admin
from firebase_admin import auth, credentials
from sqlalchemy import select

from app.config import FIREBASE_CREDENTIALS
from app.db import SessionLocal
from app.models import Analyst, Profile


def firebase_user(email: str, password: str, name: str) -> str:
    try:
        user = auth.get_user_by_email(email)
        auth.update_user(user.uid, password=password, email_verified=True, display_name=name, disabled=False)
    except auth.UserNotFoundError:
        user = auth.create_user(email=email, password=password, email_verified=True, display_name=name)
    return user.uid


def main(reset: bool = True) -> None:
    """`reset=False` only looks the accounts up in Firebase and adds their profiles."""
    raw = FIREBASE_CREDENTIALS.strip()
    cert = json.loads(raw) if raw.startswith("{") else str(Path(__file__).resolve().parent.parent / raw)
    firebase_admin.initialize_app(credentials.Certificate(cert))
    with SessionLocal() as db:
        for role, name in (("analyst", "Test Analyst"), ("admin", "Test Admin")):
            email, password = os.environ[f"TEST_{role.upper()}_EMAIL"].lower(), os.environ[f"TEST_{role.upper()}_PASSWORD"]
            uid = firebase_user(email, password, name) if reset else auth.get_user_by_email(email).uid
            db.merge(Profile(uid=uid, email=email, name=name, role=role, client_id=None, status="active"))
            if role == "analyst" and not db.scalar(select(Analyst).where(Analyst.email == email)):
                db.add(Analyst(id=f"AN-{uuid.uuid4().hex[:8]}", name=name, email=email, status="active"))
            print(f"{role}: {email}")
        db.commit()


if __name__ == "__main__":
    main()
