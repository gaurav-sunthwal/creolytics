"""Discover search: category synonyms and the hint when nothing matches."""

import uuid
from datetime import datetime, timezone

from app.db import SessionLocal
from app.models import Creator
from app.rules import canonical_category, category_names
from tests.test_portal import as_, http, people  # noqa: F401


def live(**kw) -> str:
    cid = f"s_{uuid.uuid4().hex[:8]}"
    with SessionLocal() as db:
        db.add(Creator(id=cid, handle=cid, name=kw.pop("name", "Ananya Kulkarni"), verified_by="Asha", created_by="an1", status="live",
                       last_verified_at=datetime.now(timezone.utc), **kw))
        db.commit()
    return cid


def search(**params) -> dict:
    return http.get("/creators", params={"pageSize": 100, **params}, headers=as_("cl")).json()


def test_synonyms_point_to_the_admin_category():
    assert canonical_category(" food ") == "Food & cooking"
    assert canonical_category("Food & cooking") == "Food & cooking"
    assert canonical_category("Pottery") == "Pottery"
    assert {"food", "food & cooking", "cooking"} <= category_names("Food")


def test_food_in_pune_under_1_lakh_finds_food_and_cooking():
    # The words the client turns "food creators in Pune under 1 lakh followers" into.
    cid = live(category="Food & cooking", city="Pune", followers=84_300)
    found = search(category="Food", city="Pune", maxFollowers=100_000)
    assert cid in {c["id"] for c in found["items"]}
    assert found["widen"] is None


def test_no_results_names_the_filter_that_removed_most_people():
    cid = live(category="Fashion", city="Nagpur", followers=50_000)
    found = search(category="Fashion", city="Nagpur", minFollowers=10_000_000)
    assert found["total"] == 0
    assert found["widen"]["field"] == "minFollowers" and found["widen"]["total"] >= 1
    assert cid in {c["id"] for c in search(category="Fashion", city="Nagpur")["items"]}


def test_new_filters_narrow_the_list():
    tag = uuid.uuid4().hex[:6]
    a = live(category="Travel", platform="youtube", page={"bio": f"Hills {tag}", "posts": [{"text": f"#monsoon{tag} trip"}]},
             collabs=[{"brand": f"Brand{tag}"}], payment_types=["barter", "paid"], follower_growth_30d=12.0)
    b = live(category="Travel", page={"bio": "Beaches", "posts": [{"text": "sunsets"}]})
    ids = lambda **p: {c["id"] for c in search(category="Travel", **p)["items"]}  # noqa: E731
    assert a in ids(platform="youtube") and b not in ids(platform="youtube")
    assert ids(caption=f"#MONSOON{tag}") == {a} and ids(bio=tag) == {a}
    assert ids(brand=f"brand{tag}") == {a} and a not in ids(noBrand=f"brand{tag}") and b in ids(noBrand=f"brand{tag}")
    assert a in ids(barter=True) and b not in ids(barter=True)
    assert a in ids(minGrowth=10) and b not in ids(minGrowth=10)
    assert ids(caption="100%") == set()  # Typed symbols are matched as text.
