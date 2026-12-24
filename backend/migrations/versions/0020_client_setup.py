"""The role a new client gives when they sign up, and whether they have given it. Adds only.

Revision ID: 0020
Revises: 0019
"""
import sqlalchemy as sa
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("clients", sa.Column("job_role", sa.String(60), nullable=True))
    # Clients who are already here aren't asked.
    op.add_column("clients", sa.Column("needs_setup", sa.Boolean, nullable=False, server_default=sa.false()))


def downgrade() -> None:
    for column in ("needs_setup", "job_role"):
        op.drop_column("clients", column)
