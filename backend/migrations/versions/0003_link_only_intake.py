"""Analyst portal v2: creators are added from a profile link, on more than one platform. Adds only; changes no existing row.

Revision ID: 0003
Revises: 0002
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

J = postgresql.JSONB(astext_type=sa.Text())
TS = sa.DateTime(timezone=True)
OWN = "current_setting('app.role', true) IS DISTINCT FROM 'analyst' OR analyst_id = current_setting('app.uid', true)"


def upgrade() -> None:
    for name, type_, kw in [
        ("external_id", sa.String(64), {}), ("profile_url", sa.String(300), {}),
        ("secondary_category", sa.String(40), {"server_default": "", "nullable": False}), ("summary", sa.Text(), {"server_default": "", "nullable": False}),
        ("metrics", J, {}), ("ai", J, {}), ("stats_at", TS, {}),
        ("website", sa.String(300), {"server_default": "", "nullable": False}), ("estimated", J, {"server_default": "[]", "nullable": False}),
    ]:
        op.add_column("creators", sa.Column(name, type_, **kw))
    op.create_index("ix_creators_stats_at", "creators", ["stats_at"])
    op.create_index("uq_creators_external_id", "creators", ["platform", "external_id"], unique=True)
    # The same handle may exist on two platforms.
    op.drop_index("uq_creators_handle", table_name="creators")
    op.create_index("uq_creators_handle", "creators", ["platform", sa.text("lower(handle)")], unique=True, postgresql_where=sa.text("status <> 'rejected' AND handle <> ''"))

    op.create_table(
        "submissions",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("analyst_id", sa.String(128), nullable=False, index=True),
        sa.Column("platform", sa.String(20), nullable=False),
        sa.Column("handle", sa.String(100), nullable=False),
        sa.Column("result", sa.String(20), nullable=False),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id")),
        sa.Column("at", TS, server_default=sa.text("now()"), nullable=False, index=True),
    )
    op.execute("ALTER TABLE submissions ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE submissions FORCE ROW LEVEL SECURITY")
    op.execute(f"CREATE POLICY analyst_own ON submissions USING ({OWN}) WITH CHECK ({OWN})")
    op.execute("CREATE TRIGGER no_delete BEFORE DELETE ON submissions FOR EACH ROW EXECUTE FUNCTION refuse_delete()")
    op.execute("CREATE TRIGGER no_truncate BEFORE TRUNCATE ON submissions FOR EACH STATEMENT EXECUTE FUNCTION refuse_delete()")

    op.create_table(
        "api_usage",
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column("service", sa.String(20), primary_key=True),
        sa.Column("calls", sa.Integer(), nullable=False), sa.Column("errors", sa.Integer(), nullable=False), sa.Column("units", sa.Integer(), nullable=False),
        sa.Column("input_tokens", sa.BigInteger(), nullable=False), sa.Column("output_tokens", sa.BigInteger(), nullable=False), sa.Column("cost_inr", sa.Float(), nullable=False),
    )
    op.create_table(
        "job_runs",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("job", sa.String(20), nullable=False),
        sa.Column("started_at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("finished_at", TS),
        sa.Column("done", sa.Integer(), nullable=False), sa.Column("failed", sa.Integer(), nullable=False), sa.Column("note", sa.Text(), nullable=False),
    )


def downgrade() -> None:
    raise NotImplementedError("0003 lets one handle exist on two platforms, which the old index forbids. Restore from backup instead.")
