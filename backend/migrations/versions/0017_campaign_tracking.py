"""Tracked links, their clicks and orders, and read-only report links. Adds only.

Revision ID: 0017
Revises: 0016
"""
import sqlalchemy as sa
from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None
TZ = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "tracking_links",
        sa.Column("code", sa.String(16), primary_key=True),
        sa.Column("deal_id", sa.String(40), sa.ForeignKey("deals.id"), unique=True, nullable=False),
        sa.Column("campaign_id", sa.String(40), sa.ForeignKey("campaigns.id"), index=True, nullable=False),
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id"), index=True, nullable=False),
        sa.Column("destination", sa.String(1000), nullable=False),
        sa.Column("created_at", TZ, server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "link_clicks",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(16), sa.ForeignKey("tracking_links.code"), index=True, nullable=False),
        sa.Column("at", TZ, server_default=sa.func.now(), nullable=False),
        sa.Column("visitor", sa.String(32), nullable=False),
        sa.Column("is_bot", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("device", sa.String(10), nullable=False, server_default=""),
    )
    op.create_table(
        "conversions",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(16), sa.ForeignKey("tracking_links.code"), index=True, nullable=False),
        sa.Column("order_ref", sa.String(100), nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("occurred_at", TZ, nullable=False),
        sa.Column("is_returned", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("code", "order_ref"),
    )
    op.create_table(
        "report_shares",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("campaign_id", sa.String(40), sa.ForeignKey("campaigns.id"), index=True, nullable=False),
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id"), nullable=False),
        sa.Column("expires_at", TZ, nullable=False),
        sa.Column("created_at", TZ, server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    for t in ("report_shares", "conversions", "link_clicks", "tracking_links"):
        op.drop_table(t)
