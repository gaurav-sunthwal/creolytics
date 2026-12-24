"""Discover search: category synonyms and the hint when nothing matches."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Creator, SearchEvent
from app.rules import canonical_category, category_names, close_names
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


def test_close_spellings_of_a_name():
    people = [("1", "Riddhi Sharma", "riddhi.eats"), ("2", "Pooja Iyer", "poojacooks"), ("3", "Lakshmi Menon", "laxmi_m"), ("4", "Priya Nair", "priya"), ("5", "Nidhi Rao", "nidhi")]
    for typed, found in [("ridhi", ["1"]), ("Sharma Ridhi", ["1"]), ("ridhisharma", ["1"]), ("puja", ["2"]), ("laxmi menan", ["3"]), ("pirya", ["4"]),
                         ("riya", []), ("ridhi iyer", []), ("zz", []), ("100%", [])]:
        assert close_names(typed, people) == found, typed
    assert close_names("ridhi", []) == []


def test_a_misspelt_name_finds_the_creator_and_keeps_the_filters():
    cid = live(name="Yashodhara Vaidyanathan", category="Fashion", city="Jaipur")
    ids = lambda r: {c["id"] for c in r["items"]}  # noqa: E731
    exact, close = search(q="Yashodhara"), search(q="yashodara vaidyanatan")
    assert cid in ids(exact) and exact["similarNames"] is False
    assert ids(close) == {cid} and close["similarNames"] is True and close["total"] == 1
    elsewhere = search(q="yashodara", city="Kochi")
    assert elsewhere["total"] == 0 and elsewhere["similarNames"] is False and elsewhere["widen"] == {"field": "city", "total": 1}


def test_suggestions_while_typing_a_name():
    cid = live(name="Oorvashi Thiruvengadam", category="Travel", city="Kochi")
    ask = lambda q: http.get("/creators/suggest", params={"q": q}, headers=as_("cl"))  # noqa: E731
    with SessionLocal() as db:
        before = db.scalar(select(func.count()).select_from(SearchEvent))
    for q in ("oorv", "urvas", "Thiruven", "@" + cid):  # Half typed, spelt another way, surname, handle.
        assert [c["id"] for c in ask(q).json()] == [cid], q
    assert set(ask("oorv").json()[0]) == {"id", "name", "handle", "avatar", "category", "city"}
    assert ask("qqqq").json() == [] and ask("   ").json() == [] and ask("@ ").json() == [] and ask("a").status_code == 422
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(SearchEvent)) == before
    assert http.get("/creators/suggest", params={"q": "oorv"}).status_code == 401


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


def test_a_category_finds_everyone_in_it_with_main_category_first():
    city = f"C{uuid.uuid4().hex[:6]}"
    niche = live(category="Travel", niches=["Travel", "Fitness & health"], city=city, quality_score=95)
    second = live(category="Fashion", secondary_category="Fitness & health", city=city, quality_score=90)
    main = live(category="Fitness & health", city=city, quality_score=50)
    old = live(category="Fitness", city=city, quality_score=40)
    live(category="Food & cooking", city=city)
    for typed in ("Fitness", "Fitness & health"):
        ids = [c["id"] for c in search(category=typed, city=city)["items"]]
        assert ids == [main, old, niche, second], typed
    assert [c["id"] for c in search(category="Fitness", city=city, sort="quality")["items"]] == [niche, second, main, old]


def test_a_topic_finds_creators_who_post_about_it():
    city = f"C{uuid.uuid4().hex[:6]}"
    page = lambda bio="", *texts: {"bio": bio, "posts": [{"text": t, "kind": "reels", "url": "https://x.test/p"} for t in texts]}  # noqa: E731
    bio = live(name="Asha Rao", city=city, page=page("Certified yoga teacher. Call 9876543210, asha@mail.test"), quality_score=90)
    caption = live(name="Meera Das", city=city, page=page("", "First line\nYoga for weight loss"), quality_score=80)
    niche = live(name="Tara Sen", city=city, sub_niche="Yoga", quality_score=70)
    named = live(name="Yogaraj Yoga", city=city, quality_score=10)
    live(name="Kiran Joshi", city=city, page=page("Street food", "Eating vada pav"))
    ids = lambda q: [c["id"] for c in search(q=q, city=city)["items"]]  # noqa: E731
    assert ids("yoga") == [named, bio, caption, niche]
    assert ids("teaching yoga") == [] and ids("yoga teachers") == [bio]  # Every word counts, in any form.
    assert ids("losing weight") == [] and ids("weight loss") == [caption]
    for hidden in ("9876543210", "asha@mail.test", "mail.test", "kind", "https"):
        assert ids(hidden) == [], hidden
    suggested = http.get("/creators/suggest", params={"q": "yoga"}, headers=as_("cl")).json()
    assert named in {c["id"] for c in suggested} and not {bio, caption, niche} & {c["id"] for c in suggested}
