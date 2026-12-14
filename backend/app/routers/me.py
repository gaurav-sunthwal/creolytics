from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_profile
from app.db import get_db
from app.models import Client, Profile
from app.schemas import Me

router = APIRouter(tags=["account"])


@router.get("/me", response_model=Me)
def me(profile: Annotated[Profile, Depends(current_profile)], db: Annotated[Session, Depends(get_db)]):
    client = db.get(Client, profile.client_id) if profile.client_id else None
    return Me(uid=profile.uid, email=profile.email, name=profile.name, phone=profile.phone, phone_verified=bool(profile.phone), role=profile.role, client=client)
