import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_client
from app.db import get_db
from app.models import Client, Profile, SavedSearch
from app.schemas import SavedSearchOut

router = APIRouter(prefix="/saved-searches", tags=["creators"])
Db = Annotated[Session, Depends(get_db)]
Me = Annotated[tuple[Profile, Client], Depends(current_client)]


class SavedSearchIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    filters: dict[str, Any] = Field(max_length=30)  # A Filters object has 16 keys; this caps junk.


@router.get("", response_model=list[SavedSearchOut])
def mine(me: Me, db: Db):
    return db.scalars(select(SavedSearch).where(SavedSearch.client_id == me[1].id).order_by(SavedSearch.name))


@router.post("", response_model=SavedSearchOut)
def save(body: SavedSearchIn, me: Me, db: Db):
    row = SavedSearch(id=f"ss_{uuid.uuid4().hex[:12]}", client_id=me[1].id, name=body.name, filters=body.filters)
    db.add(row)
    db.commit()
    return row


@router.delete("/{search_id}", status_code=204)
def delete(search_id: str, me: Me, db: Db):
    row = db.get(SavedSearch, search_id)
    if not row or row.client_id != me[1].id:  # Someone else's search looks the same as a missing one.
        raise HTTPException(404, "This saved search no longer exists.")
    db.delete(row)
    db.commit()
