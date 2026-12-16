"""What a creator's public page looks like: picture, bio and recent posts. Adds only; changes no existing row.

Revision ID: 0005
Revises: 0004
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("creators", sa.Column("page", postgresql.JSONB(astext_type=sa.Text())))


def downgrade() -> None:
    op.drop_column("creators", "page")
