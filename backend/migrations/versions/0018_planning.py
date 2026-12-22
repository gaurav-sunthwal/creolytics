"""Lists made for a campaign, campaign competitors, per-person credit limits and brands' own creator notes. Adds only.

Revision ID: 0018
Revises: 0017
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("shortlists", sa.Column("campaign_id", sa.String(40), sa.ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True))
    op.create_index("ix_shortlists_campaign_id", "shortlists", ["campaign_id"])
    op.add_column("campaigns", sa.Column("competitors", JSONB, nullable=False, server_default="[]"))
    op.add_column("members", sa.Column("monthly_credits", sa.Integer, nullable=True))
    op.create_index("ix_audit_events_action_actor", "audit_events", ["action", "actor_id", "at"])
    op.create_table(
        "creator_notes",
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), primary_key=True),
        sa.Column("tags", JSONB, nullable=False, server_default="[]"),
        sa.Column("owner", sa.String(200), nullable=False, server_default=""),
        sa.Column("rating", sa.Integer, nullable=True),
        sa.Column("fields", JSONB, nullable=False, server_default="{}"),
        sa.Column("note", sa.Text, nullable=False, server_default=""),
        sa.Column("updated_by", sa.String(200), nullable=False, server_default=""),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("creator_notes")
    op.drop_index("ix_audit_events_action_actor", "audit_events")
    op.drop_column("members", "monthly_credits")
    op.drop_column("campaigns", "competitors")
    op.drop_index("ix_shortlists_campaign_id", "shortlists")
    op.drop_column("shortlists", "campaign_id")
