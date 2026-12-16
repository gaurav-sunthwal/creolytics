"""Creator portal: creators' own logins, campaigns, deals and their messages. Adds only; changes no existing row.

Revision ID: 0008
Revises: 0007
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

J = postgresql.JSONB(astext_type=sa.Text())
TS = sa.DateTime(timezone=True)
UID = "current_setting('app.uid', true)"
ROLE = "current_setting('app.role', true)"
OWN = f"(SELECT a.creator_id FROM creator_accounts a WHERE a.uid = {UID})"
BRAND = f"(SELECT p.client_id FROM profiles p WHERE p.uid = {UID})"
# Who may see a row, by role. Admins and the server's own checks see everything; analysts have no business here.
POLICIES = {
    "creator_accounts": f"CASE {ROLE} WHEN 'analyst' THEN false WHEN 'creator' THEN uid = {UID} ELSE true END",
    "deals": f"CASE {ROLE} WHEN 'analyst' THEN false WHEN 'creator' THEN creator_id = {OWN} WHEN 'client' THEN client_id = {BRAND} ELSE true END",
    "campaigns": (
        f"CASE {ROLE} WHEN 'analyst' THEN false WHEN 'creator' THEN status = 'open' OR EXISTS (SELECT 1 FROM deals d WHERE d.campaign_id = campaigns.id) "
        f"WHEN 'client' THEN client_id = {BRAND} ELSE true END"
    ),
    "deal_messages": "EXISTS (SELECT 1 FROM deals d WHERE d.id = deal_id)",  # deals' own policy filters the subquery
}
CHILDREN = ("contact_items", "creator_contacts", "entry_history", "correction_requests", "creator_snapshots", "creator_links", "submissions")


def upgrade() -> None:
    op.create_table(
        "creator_accounts",
        sa.Column("uid", sa.String(128), sa.ForeignKey("profiles.uid"), primary_key=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), unique=True),
        sa.Column("handle", sa.String(100), server_default="", nullable=False),
        sa.Column("ig_user_id", sa.String(64), unique=True),
        sa.Column("ig_scoped_id", sa.String(64), index=True),
        sa.Column("proof", sa.String(10)),
        sa.Column("verified_at", TS),
        sa.Column("code", sa.String(20)),
        sa.Column("token", sa.Text()),
        sa.Column("token_expires_at", TS),
        sa.Column("audience_at", TS),
        sa.Column("problem", sa.String(300)),
        sa.Column("tried_at", TS),
        sa.Column("paused_at", TS),
        sa.Column("created_at", TS, server_default=sa.text("now()"), nullable=False),
    )
    op.create_table(
        "campaigns",
        sa.Column("id", sa.String(40), primary_key=True),
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id"), nullable=False, index=True),
        sa.Column("title", sa.String(100), nullable=False),
        sa.Column("brief", sa.Text(), nullable=False),
        sa.Column("product_url", sa.String(500), server_default="", nullable=False),
        sa.Column("deliverables", J, nullable=False),
        sa.Column("pay", sa.String(10), nullable=False),
        sa.Column("budget_min", sa.Integer()),
        sa.Column("budget_max", sa.Integer()),
        sa.Column("categories", J, server_default="[]", nullable=False),
        sa.Column("cities", J, server_default="[]", nullable=False),
        sa.Column("languages", J, server_default="[]", nullable=False),
        sa.Column("min_followers", sa.BigInteger()),
        sa.Column("max_followers", sa.BigInteger()),
        sa.Column("apply_by", sa.Date(), nullable=False),
        sa.Column("go_live", sa.Date()),
        sa.Column("status", sa.String(10), nullable=False, index=True),
        sa.Column("closed_reason", sa.String(300)),
        sa.Column("created_at", TS, server_default=sa.text("now()"), nullable=False),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.String(40), primary_key=True),
        sa.Column("campaign_id", sa.String(40), sa.ForeignKey("campaigns.id"), nullable=False),
        sa.Column("client_id", sa.String(40), sa.ForeignKey("clients.id"), nullable=False, index=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), nullable=False, index=True),
        sa.Column("started_by", sa.String(10), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("turn", sa.String(10), nullable=False),
        sa.Column("price", sa.Integer(), server_default="0", nullable=False),
        sa.Column("post_urls", J, server_default="[]", nullable=False),
        sa.Column("report", J),
        sa.Column("created_at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("agreed_at", TS),
        sa.Column("done_at", TS),
        sa.Column("paid_at", TS),
        sa.Column("brand_seen_at", TS),
        sa.Column("creator_seen_at", TS),
        sa.UniqueConstraint("campaign_id", "creator_id"),
    )
    op.create_table(
        "deal_messages",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("deal_id", sa.String(40), sa.ForeignKey("deals.id"), nullable=False, index=True),
        sa.Column("by", sa.String(10), nullable=False),
        sa.Column("event", sa.String(200)),
        sa.Column("text", sa.Text(), server_default="", nullable=False),
        sa.Column("at", TS, server_default=sa.text("now()"), nullable=False),
    )
    for table, rule in POLICIES.items():
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY own ON {table} USING ({rule}) WITH CHECK ({rule})")
    # RESTRICTIVE: applies on top of the analysts' policies from 0002 and 0004 instead of widening them.
    for table, column in (("creators", "id"), *((t, "creator_id") for t in CHILDREN)):
        rule = f"{ROLE} IS DISTINCT FROM 'creator' OR {column} = {OWN}"
        op.execute(f"CREATE POLICY creator_own ON {table} AS RESTRICTIVE USING ({rule}) WITH CHECK ({rule})")


def downgrade() -> None:
    for table in ("creators", *CHILDREN):
        op.execute(f"DROP POLICY creator_own ON {table}")
    for table in ("deal_messages", "campaigns", "deals", "creator_accounts"):
        op.execute(f"DROP POLICY own ON {table}")
    for table in ("deal_messages", "deals", "campaigns", "creator_accounts"):
        op.drop_table(table)
