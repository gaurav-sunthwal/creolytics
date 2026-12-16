"""Follower counts read by Look up, one a day per profile. Adds only; changes no existing row.

Revision ID: 0006
Revises: 0005
"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lookup_readings",
        sa.Column("platform", sa.String(20), primary_key=True),
        sa.Column("handle", sa.String(100), primary_key=True),
        sa.Column("day", sa.Date, primary_key=True),
        sa.Column("followers", sa.BigInteger, nullable=False),
    )


def downgrade() -> None:
    op.drop_table("lookup_readings")
