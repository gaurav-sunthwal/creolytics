"""Loads the dummy creators. Usage: node --no-warnings scripts/seed-data.ts 500 | uv run python -m app.seed

Use 0 instead of 500 for the settings only, with no sample data.

Safe to run again: creators are updated in place, and settings are only written if missing, so admin edits survive.
"""

import json
import sys
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import insert

from app.db import SessionLocal
from app import contacts as vault
from app.models import Analyst, Client, ContactItem, Creator, CreatorContact, Member, Profile, Settings

DEMO_CLIENT = "CL-1042"


def ms(value: float | None) -> datetime | None:
    return None if value is None else datetime.fromtimestamp(value / 1000, tz=timezone.utc)


def upsert(db, model, rows: list[dict], key: str, update: bool = True) -> None:
    """update=False leaves existing rows alone, so balances and edits made in the app survive a re-seed."""
    stmt = insert(model).values(rows)
    db.execute(stmt.on_conflict_do_update(index_elements=[key], set_={k: stmt.excluded[k] for k in rows[0] if k != key}) if update else stmt.on_conflict_do_nothing())


def main() -> None:
    data = json.load(sys.stdin)
    with SessionLocal() as db:
        if not db.get(Settings, 1):
            db.add(Settings(id=1, data=data["settings"]))
        if "creators" not in data:
            db.commit()
            return print("Added the settings. No sample data.")
        creators = [dict(
            id=c["id"], name=c["name"], handle=c["handle"], category=c["category"], city=c["city"], tier=c["tier"],
            languages=c["languages"], gender=c["gender"], followers=c["followers"], posts=c["posts"],
            avg_reel_views=c["avgReelViews"], engagement_rate=c["engagementRate"], fake_follower_pct=c["fakeFollowerPct"],
            quality_score=c["qualityScore"], follower_growth_30d=c["followerGrowth30d"], rate_per_reel=c["ratePerReel"],
            rate_per_story=c["ratePerStory"], is_rising=c["isRising"], recent_posts=c["recentPosts"], verified_by=c["verifiedBy"],
            last_verified_at=ms(c["lastVerifiedAt"]), added_at=ms(c["addedAt"]), status=c["status"],
            review_comment=c.get("reviewComment"), decided_at=ms(c.get("decidedAt")),
        ) for c in data["creators"]]
        users = data["demoUsers"]
        for row in creators:  # The demo analyst owns the entries shown under their name.
            row["created_by"] = "dev-analyst" if row["verified_by"] == users["analyst"]["name"] else None
        notes = [dict(creator_id=c["id"], notes=c["notes"], dm_proof=c["dmProof"]) for c in data["creators"]]
        items = [
            dict(creator_id=c["id"], type=k, value_encrypted=vault.encrypt(c["id"], k, c[k]), value_masked=vault.mask(k, c[k]),
                 blind_index=vault.blind_index(k, c[k]), source="creator")
            for c in data["creators"] for k in ("email", "phone") if c.get(k)
        ]
        # One statement per table: row-by-row merges take thousands of round trips to Neon.
        upsert(db, Creator, creators, "id")
        upsert(db, CreatorContact, notes, "creator_id")
        if items:
            stmt = insert(ContactItem).values(items)
            db.execute(stmt.on_conflict_do_update(index_elements=["creator_id", "type"], set_={k: stmt.excluded[k] for k in ("value_encrypted", "value_masked", "blind_index")}))
        plan_credits = {p["name"]: p["credits"] for p in data["settings"]["plans"]}
        upsert(db, Client, [dict(id=c["id"], company=c["company"], type=c["type"], plan=c["plan"], seats=c["seats"], credits=plan_credits[c["plan"]]) for c in data["clients"]], "id", update=False)
        upsert(db, Analyst, [dict(id=a["id"], name=a["name"], email=a["email"].lower(), avg_minutes=a["avgMinutes"], weekly_target=a["weeklyTarget"], status=a["status"]) for a in data["analysts"]], "id", update=False)
        # One sign-in per role for local work with DEV_AUTH=1: "Bearer dev:dev-client", "dev:dev-analyst", "dev:dev-admin".
        upsert(db, Profile, [
            dict(uid="dev-client", email=users["client"]["email"], name=users["client"]["name"], role="client", client_id=DEMO_CLIENT),
            dict(uid="dev-analyst", email=users["analyst"]["email"], name=users["analyst"]["name"], role="analyst", client_id=None),
            dict(uid="dev-admin", email=users["admin"]["email"], name=users["admin"]["name"], role="admin", client_id=None),
        ], "uid", update=False)
        upsert(db, Member, [dict(id="mb_demo_owner", client_id=DEMO_CLIENT, name="Tara Bhandari", email="tara@tarathread.example", role="Owner", status="active")], "id", update=False)
        db.commit()
    print(f"Seeded {len(data['creators'])} creators.")


if __name__ == "__main__":
    main()
