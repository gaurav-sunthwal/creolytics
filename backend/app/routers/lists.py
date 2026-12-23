import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.auth import ClientMe, Db
from app.models import Client, Creator, ListRequest, Shortlist, ShortlistItem
from app.routers.creators import _shown, owners, unique_ids
from app.schemas import ClientOut, ListRequestOut
from app.views import log, plural

router = APIRouter(tags=["lists"])

FROZEN = "This list is with our team or already approved, so it can't be changed."
Ids = list[str]


def _latest_requests(db: Db, list_ids: list[str]) -> dict[str, ListRequest]:
    latest: dict[str, ListRequest] = {}
    for r in db.scalars(select(ListRequest).where(ListRequest.list_id.in_(list_ids)).order_by(ListRequest.at)):
        latest[r.list_id] = r  # Ordered oldest first, so the newest wins.
    return latest


def _is_locked(r: ListRequest | None) -> bool:
    """A list is frozen once it is with the admin or approved."""
    return bool(r) and r.status in ("pending", "approved")


def _own_list(db: Db, list_id: str, client: Client) -> Shortlist:
    shortlist = db.get(Shortlist, list_id)
    if not shortlist or shortlist.client_id != client.id:  # Someone else's list looks the same as a missing one.
        raise HTTPException(404, "This list doesn't exist.")
    return shortlist


def _items(db: Db, list_ids: list[str]) -> list[ShortlistItem]:
    return list(db.scalars(select(ShortlistItem).where(ShortlistItem.list_id.in_(list_ids)).order_by(ShortlistItem.added_at, ShortlistItem.creator_id)))


def _new_items(list_id: str, ids: Ids) -> list[ShortlistItem]:
    # One timestamp each, a microsecond apart: now() is the same for a whole transaction and would lose the order.
    start = datetime.now(timezone.utc)
    return [ShortlistItem(list_id=list_id, creator_id=x, added_at=start + timedelta(microseconds=i)) for i, x in enumerate(ids)]


def _existing(db: Db, ids: Ids) -> Ids:
    """The ids that are real creators, in the order given, without repeats."""
    found = set(db.scalars(select(Creator.id).where(Creator.id.in_(ids)))) if ids else set()
    return [x for x in dict.fromkeys(ids) if x in found]


@router.get("/lists")
def all_lists(me: ClientMe, db: Db):
    _, client = me
    lists = list(db.scalars(select(Shortlist).where(Shortlist.client_id == client.id).order_by(Shortlist.created_at.desc())))
    ids = [x.id for x in lists]
    items = _items(db, ids) if ids else []
    creator_ids = list(dict.fromkeys(i.creator_id for i in items))
    shown = {c.id: c for c in _shown(db, client.id, list(db.scalars(select(Creator).where(Creator.id.in_(creator_ids)))))} if creator_ids else {}
    latest = _latest_requests(db, ids) if ids else {}
    linked = owners(db, creator_ids)
    out = []
    for x in lists:
        mine = [i for i in items if i.list_id == x.id]
        request = latest.get(x.id)
        out.append({
            "id": x.id, "clientId": x.client_id, "name": x.name, "createdAt": int(x.created_at.timestamp() * 1000), "campaignId": x.campaign_id,
            "creatorIds": [i.creator_id for i in mine],
            "notes": {i.creator_id: i.note for i in mine if i.note},
            "creators": [shown[i.creator_id] for i in mine if i.creator_id in shown],
            "request": ListRequestOut.model_validate(request) if request else None,
            "locked": _is_locked(request),
            "cost": len(unique_ids([i.creator_id for i in mine if i.creator_id in shown and not shown[i.creator_id].unlocked], linked)),
        })
    return out


class ListIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    creator_ids: Ids = Field(default=[], max_length=500, alias="creatorIds")


@router.post("/lists", status_code=204)
def create(body: ListIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = Shortlist(id=f"ls_{uuid.uuid4().hex[:12]}", client_id=client.id, name=body.name.strip())
    db.add(shortlist)
    db.flush()
    db.add_all(_new_items(shortlist.id, _existing(db, body.creator_ids)))
    log(db, client.company, "client", "Shortlist created", shortlist.name, request)
    db.commit()


class NameIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)


@router.patch("/lists/{list_id}", status_code=204)
def rename(list_id: str, body: NameIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = _own_list(db, list_id, client)
    log(db, client.company, "client", "Shortlist renamed", f"{shortlist.name} to {body.name.strip()}", request)
    shortlist.name = body.name.strip()
    db.commit()


@router.delete("/lists/{list_id}", status_code=204)
def delete(list_id: str, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = _own_list(db, list_id, client)
    if (r := _latest_requests(db, [list_id]).get(list_id)) and r.status == "pending":
        raise HTTPException(409, "A list that is under review can't be deleted.")
    db.delete(shortlist)  # Requests keep their own copy of the name and creators.
    log(db, client.company, "client", "Shortlist deleted", shortlist.name, request)
    db.commit()


class IdsIn(BaseModel):
    creator_ids: Ids = Field(min_length=1, max_length=500, alias="creatorIds")


@router.post("/lists/{list_id}/creators", status_code=204)
def add(list_id: str, body: IdsIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = _own_list(db, list_id, client)
    if _is_locked(_latest_requests(db, [list_id]).get(list_id)):
        raise HTTPException(409, FROZEN)
    already = {i.creator_id for i in _items(db, [list_id])}
    added = [x for x in _existing(db, body.creator_ids) if x not in already]
    if not added:
        raise HTTPException(409, "Those creators are already on this list.")
    db.add_all(_new_items(list_id, added))
    log(db, client.company, "client", "Added to shortlist", f"{plural(len(added), 'creator')}, {shortlist.name}", request)
    db.commit()


@router.delete("/lists/{list_id}/creators/{creator_id}", status_code=204)
def remove_creator(list_id: str, creator_id: str, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = _own_list(db, list_id, client)
    item = db.get(ShortlistItem, (list_id, creator_id))
    if not item or _is_locked(_latest_requests(db, [list_id]).get(list_id)):
        raise HTTPException(409, FROZEN)
    creator = db.get(Creator, creator_id)
    db.delete(item)
    log(db, client.company, "client", "Removed from shortlist", f"@{creator.handle if creator else creator_id}, {shortlist.name}", request)
    db.commit()


class NoteIn(BaseModel):
    note: str = Field(max_length=2000)


@router.put("/lists/{list_id}/notes/{creator_id}", status_code=204)
def note(list_id: str, creator_id: str, body: NoteIn, me: ClientMe, db: Db):
    _own_list(db, list_id, me[1])
    item = db.get(ShortlistItem, (list_id, creator_id))
    if not item:
        raise HTTPException(404, "This creator isn't on the list.")
    item.note = body.note
    db.commit()


class RequestIn(BaseModel):
    campaign: str = Field(min_length=1, max_length=200)
    purpose: str = Field(min_length=1, max_length=2000)
    start_date: date = Field(alias="startDate")


@router.post("/lists/{list_id}/request", status_code=204)
def request_list(list_id: str, body: RequestIn, me: ClientMe, db: Db, request: Request):
    _, client = me
    shortlist = _own_list(db, list_id, client)
    if client.status != "active":
        raise HTTPException(403, "Your account is under review, so requests are paused.")
    ids = [i.creator_id for i in _items(db, [list_id])]
    if not ids or _is_locked(_latest_requests(db, [list_id]).get(list_id)):
        raise HTTPException(409, FROZEN if ids else "Add creators to this list first.")
    db.add(ListRequest(
        id=f"rq_{uuid.uuid4().hex[:12]}", client_id=client.id, list_id=list_id, list_name=shortlist.name, creator_ids=ids,
        campaign=body.campaign.strip(), purpose=body.purpose.strip(), start_date=body.start_date,
    ))
    log(db, client.company, "client", "Approved list requested", f"{shortlist.name}, {plural(len(ids), 'creator')}", request)
    db.commit()


@router.get("/requests")
def mine(me: ClientMe, db: Db):
    rows = db.scalars(select(ListRequest).where(ListRequest.client_id == me[1].id).order_by(ListRequest.at.desc()))
    return [ListRequestOut.model_validate(r) for r in rows]


@router.get("/requests/{request_id}/list")
def approved_list(request_id: str, me: ClientMe, db: Db):
    """Contact details come back only for an approved list: approval unlocked every creator on it."""
    _, client = me
    r = db.get(ListRequest, request_id)
    if not r or r.client_id != client.id:
        raise HTTPException(404, "This list doesn't exist.")
    if r.status != "approved":
        raise HTTPException(409, "This list hasn't been approved yet.")
    by_id = {c.id: c for c in db.scalars(select(Creator).where(Creator.id.in_(r.creator_ids)))}
    creators = _shown(db, client.id, [by_id[x] for x in r.creator_ids if x in by_id])
    return {"request": ListRequestOut.model_validate(r), "client": ClientOut.model_validate(client), "creators": creators}
