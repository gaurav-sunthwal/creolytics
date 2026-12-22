"""Adds 15 test creators to the live database, each with a creator portal login, or removes them all again.

  uv run python -m scripts.test_creators add [--dry-run]
  uv run python -m scripts.test_creators remove [--dry-run]

Every login is EMAIL_BASE with a +name suffix, so mail reaches our own inbox and `remove` finds them by that alone.
The password is TEST_CREATOR_PASSWORD in .env. They have no Instagram id, so the daily jobs never touch them.
`remove` archives them (the database never deletes creators) and deletes their logins and the unlocks, shortlists, deals and messages made with them.
Credits spent unlocking them are not refunded.
"""

import json
import os
import random
import string
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import insert, text

from app import estimate, intake
from app.config import FIREBASE_CREDENTIALS
from app.db import SessionLocal
from app.models import Creator, CreatorAccount, CreatorSnapshot, EntryHistory, Profile
from app.platforms import Post, PublicProfile
from app.routers.creator_links import save_shared
from app.views import move

EMAIL_BASE = "creolytics.creatiors@gmail.com"
user, domain = EMAIL_BASE.split("@")
email = lambda handle: f"{user}+{handle.replace('.', '')}@{domain}"  # noqa: E731
OUR_EMAILS = f"{user}+%@{domain}"

# name, handle, gender, city, state, category, second category, languages, followers, engagement %, growth in 30 days %, reel price, story price, bio
PEOPLE = [
    ("Ananya Kulkarni", "ananya.bakes.slowly", "Female", "Pune", "Maharashtra", "Food & cooking", "Lifestyle & vlogs", ["Marathi", "Hindi", "English"], 84_300, 4.2, 3, 18_000, 6_000, "Home baker. Slow weekends, sourdough and Maharashtrian sweets."),
    ("Rohan Mehra", "rohan.lifts.daily", "Male", "Delhi", "Delhi", "Fitness & health", "Lifestyle & vlogs", ["Hindi", "English"], 312_400, 2.6, 9.5, 55_000, 18_000, "Strength coach. Simple training and desi meals that fit your goals."),
    ("Meera Iyer", "meeraiyer.reads", "Female", "Chennai", "Tamil Nadu", "Books & literature", "Education & career", ["Tamil", "English"], 41_200, 5.1, 2, 9_000, 3_000, "One book a week. Honest reviews, Indian authors first."),
    ("Kabir Sethi", "kabir.on.wheels", "Male", "Bengaluru", "Karnataka", "Automobile", "Travel", ["English", "Hindi", "Kannada"], 156_800, 3.0, 4, 32_000, 10_000, "Cars, bikes and long drives across South India."),
    ("Ishita Banerjee", "ishita.drapes", "Female", "Kolkata", "West Bengal", "Fashion", "Beauty & skincare", ["Bengali", "Hindi", "English"], 228_500, 3.4, 6, 45_000, 15_000, "Sarees, handloom and everyday ethnic styling."),
    ("Arjun Nair", "arjun.codes.chai", "Male", "Kochi", "Kerala", "Tech & gadgets", "Education & career", ["Malayalam", "English"], 97_600, 3.8, 11, 22_000, 7_000, "Developer. Gadget reviews and coding tips over chai."),
    ("Sana Qureshi", "sana.glowlab", "Female", "Hyderabad", "Telangana", "Beauty & skincare", "Fashion", ["Urdu", "Hindi", "English", "Telugu"], 473_900, 2.2, 5, 85_000, 26_000, "Skincare that works for Indian skin. Routines, reviews, no filters."),
    ("Vikram Rathore", "vikram.trails.rajasthan", "Male", "Jaipur", "Rajasthan", "Travel", "Photography", ["Hindi", "English"], 128_300, 4.0, 3, 28_000, 9_000, "Forts, deserts and small towns. Travel on a budget."),
    ("Priya Deshpande", "priya.money.notes", "Female", "Mumbai", "Maharashtra", "Personal finance & business", "Education & career", ["Marathi", "Hindi", "English"], 265_100, 3.1, 8.6, 60_000, 20_000, "Money basics for young Indians. Saving, investing, taxes."),
    ("Harsh Vardhan Joshi", "harshv.laughs", "Male", "Lucknow", "Uttar Pradesh", "Comedy & entertainment", "Lifestyle & vlogs", ["Hindi"], 690_700, 4.6, 13, 120_000, 35_000, "Sketches about family, hostel life and Lucknow."),
    ("Nikita Shah", "nikita.homestories", "Female", "Ahmedabad", "Gujarat", "Home & décor", "Art, design & DIY", ["Gujarati", "Hindi", "English"], 58_400, 4.4, 2.5, 12_000, 4_000, "Small homes, big ideas. Decor on a budget and DIY."),
    ("Aditya Rao", "adi.plays.late", "Male", "Bengaluru", "Karnataka", "Gaming", "Tech & gadgets", ["English", "Kannada", "Hindi"], 183_200, 3.6, 5, 35_000, 11_000, "Late night streams, mobile and PC games."),
    ("Tanvi Malhotra", "tanvi.mom.diaries", "Female", "Chandigarh", "Chandigarh", "Parenting & family", "Lifestyle & vlogs", ["Punjabi", "Hindi", "English"], 112_600, 4.9, 4, 24_000, 8_000, "Mom of two. Real parenting, school hacks and family trips."),
    ("Karan Gill", "karan.dhol.beats", "Male", "Amritsar", "Punjab", "Music & dance", "Comedy & entertainment", ["Punjabi", "Hindi"], 341_800, 3.9, 7, 70_000, 22_000, "Dhol, bhangra and covers of your favourite songs."),
    ("Riya Fernandes", "riya.paws.goa", "Female", "Panaji", "Goa", "Pets", "Lifestyle & vlogs", ["English", "Konkani", "Hindi"], 36_900, 6.0, 3, 8_000, 2_500, "Two indie dogs, one beach town. Adopt, don't shop."),
]

# What each category posts about, and what the summary says.
TOPICS = {
    "Food & cooking": (["Sunday sourdough, third try and finally the crumb I wanted", "Ukadiche modak the way aaji made them", "Five minute breakfast for busy mornings", "Eggless chocolate cake, no oven needed", "What I cook in a week for under 1500 rupees", "Puran poli, step by step"], ["baking", "homebaker", "puneeats", "indianfood"], "home cooks and young families who like baking"),
    "Fitness & health": (["Full body workout, no equipment", "What I eat in a day to stay lean", "Three mistakes beginners make in the gym", "Desi high protein breakfast", "My 30 day progress, honestly", "Stretch routine for desk jobs"], ["fitness", "gymlife", "delhifitness", "workout"], "young men and women starting out at the gym"),
    "Books & literature": (["Five Indian novels for a long weekend", "This book made me cry on a train", "Reading slump? Try these short reads", "My shelf tour, 2026 edition", "Translated Tamil classics you should know", "Honest review: overhyped or worth it?"], ["bookstagram", "booksofindia", "reading", "tamilbooks"], "readers in their twenties and thirties"),
    "Automobile": (["Long drive to Coorg in the new SUV", "Five things to check before buying a used car", "Bike service at home, step by step", "Mileage test on the highway", "Night ride across Bengaluru", "First drive review, the honest version"], ["carsofindia", "bikelife", "roadtrip", "bengaluru"], "car and bike buyers comparing options"),
    "Fashion": (["Five ways to drape one saree", "Handloom haul from the Durga Puja market", "Office wear with a desi twist", "Wedding guest looks under budget", "Styling my mother's old sarees", "Jewellery that goes with everything"], ["saree", "handloom", "kolkatafashion", "ethnicwear"], "women who like traditional and everyday ethnic wear"),
    "Tech & gadgets": (["Budget phone under 20k, one month later", "My desk setup as a developer", "Three VS Code tricks I use daily", "Earbuds compared, which one to buy", "Learning to code? Start here", "Laptop for students, honest picks"], ["tech", "gadgets", "coding", "keralatech"], "students and young professionals buying gadgets"),
    "Beauty & skincare": (["My night routine for oily skin", "Sunscreen test in Hyderabad heat", "Five products I finished this month", "Makeup for a wedding in 10 minutes", "Skincare myths, busted", "Budget vs luxury, which one wins"], ["skincare", "indianskin", "makeup", "hyderabad"], "women aged 18 to 34 interested in skincare"),
    "Travel": (["Sunrise at Jaisalmer fort", "Three days in Udaipur under 8000", "Hidden stepwell near Jaipur", "Desert camp, honest review", "What to eat in Jodhpur", "Train journey through the Aravallis"], ["rajasthan", "travelindia", "budgettravel", "incredibleindia"], "young travellers planning budget trips"),
    "Personal finance & business": (["How I split my first salary", "SIP vs FD explained simply", "Five money mistakes in your twenties", "New tax regime, should you switch?", "Emergency fund, how much is enough", "Credit card rules I follow"], ["personalfinance", "investing", "moneytips", "mumbai"], "salaried people in their twenties and thirties"),
    "Comedy & entertainment": (["When mummy finds your report card", "Hostel Sunday be like", "Lucknow uncle at a wedding", "Every family WhatsApp group", "Interview vs reality", "Papa learning to use UPI"], ["comedy", "lucknow", "desifamily", "funny"], "Hindi speaking viewers who like family humour"),
    "Home & décor": (["One room makeover under 10k", "DIY shelf from old crates", "Balcony garden for small flats", "Diwali decor ideas on a budget", "Renter friendly upgrades", "Thrift finds that changed my living room"], ["homedecor", "diy", "smallhomes", "ahmedabad"], "people setting up their first home"),
    "Gaming": (["Clutch round from last night's stream", "Best settings for a budget phone", "New season first impressions", "My PC build under one lakh", "Ranked tips that actually work", "Funniest moments this week"], ["gaming", "mobilegaming", "streamer", "indiangamer"], "young male gamers on mobile and PC"),
    "Parenting & family": (["Lunchbox ideas kids actually eat", "Screen time rules in our house", "Weekend trip with two kids", "Homework without the fights", "What I wish I knew as a new mom", "Birthday party on a budget"], ["parenting", "momlife", "chandigarh", "familytime"], "mothers with young children"),
    "Music & dance": (["Dhol cover of a new Punjabi hit", "Bhangra steps for beginners", "Wedding sangeet performance", "Jam session with friends in Amritsar", "Old song, new beat", "Practice routine, 30 minutes a day"], ["dhol", "bhangra", "punjabimusic", "amritsar"], "Punjabi music fans and people planning weddings"),
    "Pets": (["Beach day with the boys", "What my dogs eat in a day", "Adopting an indie dog, the truth", "Bath time chaos", "Monsoon care for dogs", "Training tip: stop the pulling"], ["indiedogs", "adoptdontshop", "goa", "doglife"], "pet parents and people thinking of adopting"),
}

AGES = {"Female": {"18-24": 38, "25-34": 41, "35-44": 13}, "Male": {"18-24": 44, "25-34": 37, "35-44": 11}}
METROS = ["Mumbai", "Delhi", "Bengaluru", "Pune", "Hyderabad", "Chennai", "Kolkata"]


def code(rng: random.Random) -> str:
    return "".join(rng.choice(string.ascii_letters + string.digits + "_-") for _ in range(11))


def profile_of(person: tuple, now: datetime) -> PublicProfile:
    name, handle, _gender, _city, _state, category, _second, _langs, followers, er, _growth, _reel, _story, bio = person
    rng = random.Random(handle)
    captions, tags, _audience = TOPICS[category]
    posts, at = [], now - timedelta(hours=rng.randint(5, 30))
    for i in range(30):
        kind = rng.choices(["reels", "carousels", "static"], [6, 2.5, 1.5])[0]
        likes = int(followers * er / 100 * rng.uniform(0.6, 1.5) * (3 if i == 7 else 1))
        caption = f"{rng.choice(captions)}\n\n" + " ".join(f"#{t}" for t in rng.sample(tags, 3))
        posts.append(Post(
            at=at, is_video=kind == "reels", kind=kind, likes=likes, comments=max(3, int(likes * rng.uniform(0.015, 0.045))),
            views=int(followers * rng.uniform(0.25, 1.4) * (4 if i == 7 else 1)) if kind == "reels" else None,
            url=f"https://www.instagram.com/{'reel' if kind == 'reels' else 'p'}/{code(rng)}/", caption=caption,
        ))
        at -= timedelta(hours=rng.randint(40, 80))
    return PublicProfile(
        external_id="", handle=handle, name=name, bio=bio, url=f"https://www.instagram.com/{handle}/",
        followers=followers, post_count=rng.randint(280, 1400), posts=posts, follows=rng.randint(180, 950),
    )


def ai_of(person: tuple, now: datetime) -> dict:
    name, _h, gender, city, _s, category, second, langs, *_rest, bio = person
    captions, _tags, audience = TOPICS[category]
    summary = f"{name.split()[0]} posts about {category.lower()} from {city}, with some {second.lower()}. {bio.split('.')[0]}."
    return {
        "summary": summary, "category": category, "confidence": 0.93, "isBrand": False, "audience": audience, "cautions": [], "model": "manual",
        "bestFor": [f"{category.lower()} brands", f"{second.lower()} brands", "D2C launches", "app installs"],
        "insights": {
            "values": ["honesty", "everyday value", "community"], "personality": "Warm, practical and easy to follow.", "archetype": "The friend who knows",
            "why": "Explains things simply and answers questions in the comments.", "themes": [c.split(",")[0] for c in captions[:4]],
            "tone": "Friendly and down to earth", "style": "Short reels with clear steps, carousels for lists", "goals": ["grow a loyal audience", "long term brand partners"],
            "integrations": ["product in use", "honest review", "tutorial"], "ages": list(AGES[gender])[:2], "gender": "Mostly women" if gender == "Female" else "Mostly men",
            "places": [city, *METROS[:3]], "languages": langs,
        },
        "at": now.isoformat(),
    }


def firebase():
    import firebase_admin
    from firebase_admin import auth, credentials

    raw = FIREBASE_CREDENTIALS.strip()
    firebase_admin.initialize_app(credentials.Certificate(json.loads(raw) if raw.startswith("{") else str(Path(__file__).resolve().parent.parent / raw)))
    return auth


def add(dry: bool) -> None:
    password = os.environ["TEST_CREATOR_PASSWORD"]
    auth = None if dry else firebase()
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        cfg = intake.config(db)
        for person in PEOPLE:
            name, handle, gender, city, state, category, second, langs, followers, _er, growth, reel, story, _bio = person
            login = email(handle)
            if db.execute(text("select 1 from profiles where lower(email) = :e"), {"e": login}).first():
                print(f"skip  @{handle}: already added")
                continue
            if dry:
                uid = f"dry-{uuid.uuid4().hex[:12]}"
            else:
                try:
                    uid = auth.get_user_by_email(login).uid
                    auth.update_user(uid, password=password, email_verified=True, display_name=name, disabled=False)
                except auth.UserNotFoundError:
                    uid = auth.create_user(email=login, password=password, email_verified=True, display_name=name).uid
            db.add(Profile(uid=uid, email=login, name=name, role="creator", client_id=None, status="active"))
            p = profile_of(person, now)
            # A plain insert, because the live database doesn't have the media kit column yet and the model would write it.
            cid = f"cr_{uuid.uuid4().hex[:12]}"
            db.execute(insert(Creator.__table__).values(
                id=cid, platform="instagram", external_id=None, handle=handle, name=name, verified_by="the creator", created_by=uid,
                flags=[], status="live", category=category, secondary_category=second, niches=[category, second], city=city, state=state, gender=gender, languages=langs,
                approved_at=now, added_at=now, instagram_url=p.url, website="", content_types=sorted({x.kind for x in p.posts}),
                payment_types=["barter", "paid"] if followers < 100_000 else ["paid"], estimated=[f"rate.{k}" for k in estimate.KEYS["instagram"]],
                ai=ai_of(person, now), summary=ai_of(person, now)["summary"],
            ))
            c = db.get(Creator, cid)
            # 45 days of readings before today, so growth and the graph have a history.
            for d in range(45, 0, -1):
                db.add(CreatorSnapshot(creator_id=c.id, day=(now - timedelta(days=d)).date(), followers=int(followers / (1 + growth / 100) ** (d / 30))))
            db.flush()
            intake.apply_stats(db, c, p, cfg)
            women = 72 if gender == "Female" else 31
            save_shared(db, c, rates={"reel": reel, "story": story}, contacts={"email": login}, actor=uid, method="The creator agreed in their own portal",
                        audience={"women": women, "men": 100 - women, "ages": AGES[gender], "cities": [{"name": x, "pct": pct} for x, pct in zip([city, *[m for m in METROS if m != city][:4]], (24, 14, 11, 8, 6))]})
            c.shared = {**c.shared, "overview": overview_of(c.followers, c.avg_reel_views, c.engagement_rate, (c.metrics or {}).get("postsPerWeek"), now)}
            db.execute(insert(CreatorAccount.__table__).values(uid=uid, creator_id=c.id, handle=handle, proof="bio", verified_at=now))
            db.add(EntryHistory(creator_id=c.id, from_status="draft", to_status="live", actor_id=uid, comment="Published by the creator"))
            db.flush()
            print(f"added @{handle}: score {c.quality_score}, engagement {c.engagement_rate}%, growth {c.follower_growth_30d}%, rising {c.is_rising}")
        db.rollback() if dry else db.commit()
    print("dry run, nothing saved" if dry else f"done. Logins: {email('name')} pattern, password TEST_CREATOR_PASSWORD")


def overview_of(followers: int, avg_views: int | None, engagement: float | None, per_week: float | None, now: datetime) -> dict:
    """The last 28 days as Instagram's dashboard would show them, worked out from their own numbers so it all agrees."""
    views = int((avg_views or followers * 0.3) * max(round((per_week or 2) * 4), 1) * 1.25)  # Reels plus stories and photos.
    interactions = int(views * (engagement or 3) / 100)
    reach = int(views * 0.62)
    return {"reach": reach, "views": views, "engaged": int(interactions * 0.55), "interactions": interactions, "profileVisits": int(reach * 0.03),
            "likes": int(interactions * 0.82), "comments": int(interactions * 0.06), "shares": int(interactions * 0.07), "saves": int(interactions * 0.05),
            "days": 28, "at": now.isoformat()}


def overview(dry: bool) -> None:
    """Adds the 28-day overview to the creators already added, as connecting Instagram now does for real ones."""
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        rows = db.execute(text("""select c.id, c.handle, c.followers, c.avg_reel_views, c.engagement_rate, c.metrics->>'postsPerWeek', c.shared from creators c
            join creator_accounts a on a.creator_id = c.id join profiles p on p.uid = a.uid where p.email = any(:logins)"""), {"logins": [email(x[1]) for x in PEOPLE]}).all()
        for cid, handle, followers, views, er, per_week, shared in rows:
            o = overview_of(followers, views, er, float(per_week) if per_week else None, now)
            db.execute(text("update creators set shared = cast(:s as jsonb) where id = :i"), {"s": json.dumps({**(shared or {}), "overview": o}), "i": cid})
            print(f"@{handle}: reach {o['reach']:,}, views {o['views']:,}, interactions {o['interactions']:,}")
        db.rollback() if dry else db.commit()
    print("dry run, nothing saved" if dry else f"done: {len(rows)} creators")


def remove(dry: bool) -> None:
    """Archives them the way an admin would, and deletes what testing made around them.

    The database refuses to delete creators, their contacts, history and submissions (an audit rule), so those rows stay, archived.
    Deleting them too would mean switching those protections off, which is the owner's call.
    """
    with SessionLocal() as db:
        q = lambda sql, **k: db.execute(text(sql), k)  # noqa: E731
        uids = [r[0] for r in q("select uid from profiles where role = 'creator' and email like :e", e=OUR_EMAILS)]
        ids = [r[0] for r in q("select creator_id from creator_accounts where uid = any(:u) and creator_id is not null", u=uids)]
        if not ids:
            ids = [r[0] for r in q("select id from creators where created_by = any(:u)", u=uids)]
        now = datetime.now(timezone.utc)
        for cid in ids:
            c = db.get(Creator, cid)
            if c.status != "inactive":
                c.archived_at = now
                move(db, c, "inactive", "system", "Test creator removed")
        db.flush()
        q("delete from deal_messages where deal_id in (select id from deals where creator_id = any(:i))", i=ids)
        for table in ("deals", "unlocks", "shortlist_items", "creator_links", "creator_snapshots", "creator_accounts"):
            n = q(f"delete from {table} where creator_id = any(:i)", i=ids).rowcount
            n and print(f"{table}: {n} rows deleted")
        q("delete from creator_accounts where uid = any(:u)", u=uids)
        print(f"creators archived: {len(ids)}, logins deleted: {q('delete from profiles where uid = any(:u)', u=uids).rowcount}")
        if dry:
            db.rollback()
            return print("dry run, nothing removed")
        db.commit()
    auth = firebase()
    for uid in uids:
        try:
            auth.delete_user(uid)
        except auth.UserNotFoundError:
            pass
    print("Firebase users removed")


if __name__ == "__main__":
    {"add": add, "overview": overview, "remove": remove}[sys.argv[1]]("--dry-run" in sys.argv)
