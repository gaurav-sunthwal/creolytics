"""One creator login can run an Instagram record and a YouTube record. Adds only; every existing login stays on Instagram.

creator_accounts gets one row per platform: the key becomes (uid, platform). Row-level security compared a creator's rows with one
record id; it now accepts any record their login runs.

Revision ID: 0015
Revises: 0014
"""
import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None

UID = "current_setting('app.uid', true)"
ROLE = "current_setting('app.role', true)"
CHILDREN = ("contact_items", "creator_contacts", "entry_history", "correction_requests", "creator_snapshots", "creator_links", "submissions")


def _policies(own: str) -> None:
    op.execute("DROP POLICY own ON deals")
    rule = f"CASE {ROLE} WHEN 'analyst' THEN false WHEN 'creator' THEN creator_id {own} WHEN 'client' THEN client_id = (SELECT p.client_id FROM profiles p WHERE p.uid = {UID}) ELSE true END"
    op.execute(f"CREATE POLICY own ON deals USING ({rule}) WITH CHECK ({rule})")
    for table, column in (("creators", "id"), *((t, "creator_id") for t in CHILDREN)):
        op.execute(f"DROP POLICY creator_own ON {table}")
        rule = f"{ROLE} IS DISTINCT FROM 'creator' OR {column} {own}"
        op.execute(f"CREATE POLICY creator_own ON {table} AS RESTRICTIVE USING ({rule}) WITH CHECK ({rule})")


def upgrade() -> None:
    op.add_column("creator_accounts", sa.Column("platform", sa.String(20), server_default="instagram", nullable=False))
    op.add_column("creator_accounts", sa.Column("channel_id", sa.String(64), unique=True))  # YouTube's channel id, as Creator.external_id.
    op.drop_constraint("creator_accounts_pkey", "creator_accounts", type_="primary")
    op.create_primary_key("creator_accounts_pkey", "creator_accounts", ["uid", "platform"])
    _policies(f"IN (SELECT a.creator_id FROM creator_accounts a WHERE a.uid = {UID})")


def downgrade() -> None:
    op.execute("DELETE FROM creator_accounts WHERE platform <> 'instagram'")
    _policies(f"= (SELECT a.creator_id FROM creator_accounts a WHERE a.uid = {UID})")
    op.drop_constraint("creator_accounts_pkey", "creator_accounts", type_="primary")
    op.create_primary_key("creator_accounts_pkey", "creator_accounts", ["uid"])
    op.drop_column("creator_accounts", "channel_id")
    op.drop_column("creator_accounts", "platform")
