"""WhatsApp alerts: the number each person turned them on for, and what was sent. Adds only.

Revision ID: 0019
Revises: 0018
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("whatsapp", sa.String(20), nullable=True))
    op.create_table(
        "whatsapp_alerts",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("uid", sa.String(128), nullable=False),
        sa.Column("template", sa.String(40), nullable=False),
        sa.Column("ref", sa.String(40), nullable=False),
        sa.Column("params", JSONB, nullable=False),
        sa.Column("status", sa.String(10), nullable=False, server_default="queued"),
        sa.Column("tries", sa.Integer, nullable=False, server_default="0"),
        sa.Column("error", sa.String(300), nullable=True),
        sa.Column("at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_whatsapp_alerts_uid", "whatsapp_alerts", ["uid"])
    op.create_index("ix_whatsapp_alerts_ref", "whatsapp_alerts", ["ref"])
    op.create_index("ix_whatsapp_alerts_queued", "whatsapp_alerts", ["id"], postgresql_where=sa.text("status = 'queued'"))


def downgrade() -> None:
    op.drop_table("whatsapp_alerts")
    op.drop_column("profiles", "whatsapp")
