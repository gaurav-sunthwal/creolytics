"""Benchmarks by follower size, and what the refresh needs to wait longer after each failure. Adds only.

Revision ID: 0016
Revises: 0015
"""
import sqlalchemy as sa
from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "benchmarks",
        sa.Column("platform", sa.String(20), primary_key=True),
        sa.Column("category", sa.String(40), primary_key=True),
        sa.Column("size", sa.String(10), primary_key=True),
        sa.Column("metric", sa.String(30), primary_key=True),
        sa.Column("p5", sa.Float, nullable=False),
        sa.Column("p10", sa.Float, nullable=False),
        sa.Column("p25", sa.Float, nullable=False),
        sa.Column("p50", sa.Float, nullable=False),
        sa.Column("p75", sa.Float, nullable=False),
        sa.Column("p95", sa.Float, nullable=False),
        sa.Column("sample_size", sa.Integer, nullable=False),
        sa.Column("calculated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.add_column("creators", sa.Column("refresh_failures", sa.Integer, server_default="0", nullable=False))
    op.add_column("creators", sa.Column("refresh_tried_at", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("creators", "refresh_tried_at")
    op.drop_column("creators", "refresh_failures")
    op.drop_table("benchmarks")
