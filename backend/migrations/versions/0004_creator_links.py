"""Creator links: a creator shares their own price, audience and contact. Adds only; changes no existing row.

Revision ID: 0004
Revises: 0003
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

TS = sa.DateTime(timezone=True)
CHILD = (
    "current_setting('app.role', true) IS DISTINCT FROM 'analyst' OR EXISTS "
    "(SELECT 1 FROM creators c WHERE c.id = creator_id AND c.created_by = current_setting('app.uid', true))"
)


def upgrade() -> None:
    op.add_column("creators", sa.Column("shared", postgresql.JSONB(astext_type=sa.Text())))
    op.create_table(
        "creator_links",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), nullable=False, index=True),
        sa.Column("created_by", sa.String(128), nullable=False),
        sa.Column("created_at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("expires_at", TS, nullable=False),
        sa.Column("used_at", TS),
    )
    op.execute("ALTER TABLE creator_links ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE creator_links FORCE ROW LEVEL SECURITY")
    op.execute(f"CREATE POLICY analyst_own ON creator_links USING ({CHILD}) WITH CHECK ({CHILD})")


def downgrade() -> None:
    op.drop_table("creator_links")
    op.drop_column("creators", "shared")
