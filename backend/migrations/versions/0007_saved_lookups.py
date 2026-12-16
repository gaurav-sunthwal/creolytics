"""Saved look-ups, and creators that clients ask us to add. Adds only; changes no existing row.

Revision ID: 0007
Revises: 0006
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

TS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "saved_lookups",
        sa.Column("platform", sa.String(20), primary_key=True),
        sa.Column("handle", sa.String(100), primary_key=True),
        sa.Column("result", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("read_at", TS, nullable=False, index=True),
    )
    op.create_table(
        "creator_requests",
        sa.Column("platform", sa.String(20), primary_key=True),
        sa.Column("handle", sa.String(100), primary_key=True),
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id"), primary_key=True, index=True),
        sa.Column("at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("closed_at", TS),
        sa.Column("reason", sa.String(300)),
    )


def downgrade() -> None:
    op.drop_table("creator_requests")
    op.drop_table("saved_lookups")
