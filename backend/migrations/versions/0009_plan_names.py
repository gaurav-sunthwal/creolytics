"""Plans become Free, Plus and Max, with the prices and credits from the client's sheet. Nobody's credit balance or seats change.

Revision ID: 0009
Revises: 0008
"""
import json

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

RENAMED = {"Starter": "Free", "Growth": "Plus", "Agency": "Max"}
NEW = [{"name": "Free", "price": 0, "credits": 10}, {"name": "Plus", "price": 10_000, "credits": 1000}, {"name": "Max", "price": 50_000, "credits": 10_000}]
OLD = [{"name": "Starter", "price": None, "credits": 50}, {"name": "Growth", "price": None, "credits": 200}, {"name": "Agency", "price": None, "credits": 1000}]


def _switch(names: dict[str, str], plans: list[dict]) -> None:
    db = op.get_bind()
    for old, new in names.items():
        db.execute(sa.text("UPDATE clients SET plan = :new WHERE plan = :old"), {"old": old, "new": new})
    db.execute(sa.text("UPDATE settings SET data = jsonb_set(data, '{plans}', CAST(:plans AS jsonb))"), {"plans": json.dumps(plans)})


def upgrade() -> None:
    _switch(RENAMED, NEW)


def downgrade() -> None:
    _switch({new: old for old, new in RENAMED.items()}, OLD)
