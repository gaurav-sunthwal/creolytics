"""Orders remember which plan they buy. Adds one empty column; changes no existing row.

Revision ID: 0012
Revises: 0011
"""
import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("plan", sa.String(20)))


def downgrade() -> None:
    op.drop_column("orders", "plan")
