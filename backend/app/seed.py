"""Writes the starting settings if there are none. It adds no creators, companies or logins. Usage: uv run python -m app.seed"""

from app.db import SessionLocal
from app.models import Settings

SETTINGS = {
    # From the client's "Pricing and features" sheet. Admins change these in Settings.
    "plans": [{"name": "Basic", "price": 0, "yearly": None, "credits": 10}, {"name": "Plus", "price": 1999, "yearly": 12_000, "credits": 200},
              {"name": "Pro", "price": 9999, "yearly": 59_999, "credits": 1000}, {"name": "Max", "price": 49_999, "yearly": 299_999, "credits": 10_000}],
    "flagPerHour": 25,
    "blockPerHour": 50,
    "reverifyDays": 60,
    "permissions": {
        "Search creators": {"client": True, "analyst": False, "admin": True},
        "Unlock creators": {"client": True, "analyst": False, "admin": False},
        "Add creators": {"client": False, "analyst": True, "admin": False},
        "Approve entries and lists": {"client": False, "analyst": False, "admin": True},
        "Export the audit log": {"client": False, "analyst": False, "admin": True},
    },
}


def main() -> None:
    with SessionLocal() as db:
        if not db.get(Settings, 1):
            db.add(Settings(id=1, data=SETTINGS))
            db.commit()


if __name__ == "__main__":
    main()
