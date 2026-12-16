"""Agreements kept as accepted, and campaigns that pay a share of sales. Adds only; changes no existing row.

Revision ID: 0010
Revises: 0009
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("campaigns", sa.Column("commission", sa.Integer()))
    op.add_column("deals", sa.Column("sales", sa.Integer()))
    op.add_column("deals", sa.Column("terms", postgresql.JSONB(astext_type=sa.Text())))


def downgrade() -> None:
    op.drop_column("deals", "terms")
    op.drop_column("deals", "sales")
    op.drop_column("campaigns", "commission")
