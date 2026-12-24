"""Free becomes Basic, Pro is new, and paid plans get a yearly price. From the client's "Pricing and features" sheet.

Nobody's credit balance or seats change. The sheet has no credits, so these keep the old price of a credit.

Revision ID: 0022
Revises: 0021
"""
import json

import sqlalchemy as sa
from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None

NEW = [{"name": "Basic", "price": 0, "yearly": None, "credits": 10}, {"name": "Plus", "price": 1999, "yearly": 12_000, "credits": 200},
       {"name": "Pro", "price": 9999, "yearly": 59_999, "credits": 1000}, {"name": "Max", "price": 49_999, "yearly": 299_999, "credits": 10_000}]
OLD = [{"name": "Free", "price": 0, "credits": 10}, {"name": "Plus", "price": 10_000, "credits": 1000}, {"name": "Max", "price": 50_000, "credits": 10_000}]


def _switch(names: dict[str, str], plans: list[dict]) -> None:
    db = op.get_bind()
    for old, new in names.items():
        db.execute(sa.text("UPDATE clients SET plan = :new WHERE plan = :old"), {"old": old, "new": new})
    db.execute(sa.text("UPDATE settings SET data = jsonb_set(data, '{plans}', CAST(:plans AS jsonb))"), {"plans": json.dumps(plans)})


def upgrade() -> None:
    _switch({"Free": "Basic"}, NEW)


def downgrade() -> None:
    _switch({"Basic": "Free", "Pro": "Plus"}, OLD)
