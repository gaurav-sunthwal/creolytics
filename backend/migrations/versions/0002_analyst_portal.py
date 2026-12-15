"""Analyst portal: drafts and review workflow, encrypted contacts, history, corrections, leads, row-level security, no deletes.

Revision ID: 0002
Revises: 0001

Needs CONTACT_KEY and BLIND_INDEX_KEY set when existing rows have contact details: they are encrypted here and the
plaintext columns dropped.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

J = postgresql.JSONB(astext_type=sa.Text())
TS = sa.DateTime(timezone=True)

# Analysts see only rows of creators they created. Anyone else the app serves (admin, client, system) is limited by the API.
NOT_ANALYST = "current_setting('app.role', true) IS DISTINCT FROM 'analyst'"
OWN_CREATOR = f"{NOT_ANALYST} OR created_by = current_setting('app.uid', true)"
CHILD = f"{NOT_ANALYST} OR EXISTS (SELECT 1 FROM creators c WHERE c.id = creator_id)"  # creators' own policy filters the subquery
NEVER_DELETE = ("creators", "creator_contacts", "entry_history", "correction_requests", "audit_events")


def upgrade() -> None:
    op.add_column("profiles", sa.Column("status", sa.String(10), server_default="active", nullable=False))
    op.add_column("profiles", sa.Column("last_seen_at", TS))
    op.add_column("profiles", sa.Column("last_auth_at", TS))

    op.add_column("analysts", sa.Column("target_daily", sa.Integer(), server_default="5", nullable=False))
    op.add_column("analysts", sa.Column("target_monthly", sa.Integer(), server_default="100", nullable=False))
    op.add_column("analysts", sa.Column("niches", J, server_default="[]", nullable=False))
    op.add_column("analysts", sa.Column("cities", J, server_default="[]", nullable=False))
    op.add_column("analysts", sa.Column("invited_at", TS, server_default=sa.text("now()")))

    for name, type_, kw in [
        ("created_by", sa.String(128), {}), ("approved_by", sa.String(128), {}), ("approved_at", TS, {}), ("archived_at", TS, {}),
        ("instagram_url", sa.String(300), {}), ("youtube_url", sa.String(300), {}),
        ("niches", J, {"server_default": "[]", "nullable": False}), ("sub_niche", sa.String(100), {"server_default": "", "nullable": False}),
        ("content_types", J, {"server_default": "[]", "nullable": False}), ("state", sa.String(60), {"server_default": "", "nullable": False}),
        ("payment_types", J, {"server_default": "[]", "nullable": False}), ("rate_card", J, {"server_default": "{}", "nullable": False}),
        ("collabs", J, {"server_default": "[]", "nullable": False}), ("consent", J, {}), ("stats_unavailable", sa.String(200), {}),
        ("flags", J, {"server_default": "[]", "nullable": False}), ("field_comments", J, {"server_default": "{}", "nullable": False}),
    ]:
        op.add_column("creators", sa.Column(name, type_, **kw))
    op.create_index("ix_creators_created_by", "creators", ["created_by"])
    op.alter_column("creators", "last_verified_at", server_default=sa.text("now()"))
    # Owners were stored as display names; match them to analyst sign-ins.
    op.execute("UPDATE creators c SET created_by = p.uid FROM profiles p WHERE p.role = 'analyst' AND p.name = c.verified_by")
    op.execute("UPDATE creators SET niches = jsonb_build_array(category) WHERE category <> ''")
    op.execute("UPDATE creators SET instagram_url = 'https://www.instagram.com/' || handle || '/'")
    op.execute("UPDATE creators SET approved_at = decided_at WHERE status IN ('live', 'inactive')")
    op.execute("UPDATE creators SET archived_at = decided_at WHERE status = 'inactive'")
    op.drop_index("uq_creators_handle", table_name="creators")
    op.create_index("uq_creators_handle", "creators", [sa.text("lower(handle)")], unique=True, postgresql_where=sa.text("status <> 'rejected' AND handle <> ''"))

    op.create_table(
        "contact_items",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), nullable=False, index=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("value_encrypted", sa.Text(), nullable=False),
        sa.Column("value_masked", sa.String(100), nullable=False),
        sa.Column("blind_index", sa.String(64), index=True),
        sa.Column("source", sa.String(10), nullable=False),
        sa.Column("created_by", sa.String(128)),
        sa.UniqueConstraint("creator_id", "type"),
    )
    _encrypt_existing_contacts()
    op.drop_column("creator_contacts", "email")
    op.drop_column("creator_contacts", "phone")

    op.create_table(
        "entry_history",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), nullable=False, index=True),
        sa.Column("from_status", sa.String(10)),
        sa.Column("to_status", sa.String(10), nullable=False),
        sa.Column("actor_id", sa.String(128), nullable=False),
        sa.Column("comment", sa.Text()),
        sa.Column("at", TS, server_default=sa.text("now()"), nullable=False),
    )
    op.create_table(
        "correction_requests",
        sa.Column("id", sa.String(40), primary_key=True),
        sa.Column("creator_id", sa.String(40), sa.ForeignKey("creators.id"), nullable=False, index=True),
        sa.Column("field", sa.String(40), nullable=False),
        sa.Column("new_value", J, nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("requested_by", sa.String(128), nullable=False, index=True),
        sa.Column("reviewed_by", sa.String(128)),
        sa.Column("comment", sa.Text()),
        sa.Column("at", TS, server_default=sa.text("now()"), nullable=False),
        sa.Column("decided_at", TS),
    )
    op.create_table(
        "leads",
        sa.Column("id", sa.String(40), primary_key=True),
        sa.Column("instagram_handle", sa.String(100), nullable=False, index=True),
        sa.Column("analyst_id", sa.String(128), nullable=False, index=True),
        sa.Column("stage", sa.String(12), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("claimed_until", TS, nullable=False),
        sa.Column("created_at", TS, server_default=sa.text("now()"), nullable=False),
    )

    op.add_column("audit_events", sa.Column("actor_id", sa.String(128)))
    op.create_index("ix_audit_events_actor_id", "audit_events", ["actor_id"])
    op.add_column("audit_events", sa.Column("user_agent", sa.String(400), server_default="", nullable=False))
    op.add_column("audit_events", sa.Column("meta", J))
    op.add_column("creator_snapshots", sa.Column("media_count", sa.Integer()))
    op.add_column("creator_snapshots", sa.Column("posts", J))

    # Row-level security. FORCE makes it apply to the table owner too, which is the app's own database user.
    op.execute("ALTER TABLE creators ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE creators FORCE ROW LEVEL SECURITY")
    op.execute(f"CREATE POLICY analyst_own ON creators USING ({OWN_CREATOR}) WITH CHECK ({OWN_CREATOR})")
    for table in ("contact_items", "creator_contacts", "entry_history", "correction_requests", "creator_snapshots"):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY analyst_own ON {table} USING ({CHILD}) WITH CHECK ({CHILD})")

    # No hard deletes, whoever asks: archive is a status change. Triggers bind the table owner too, unlike REVOKE.
    op.execute("""
        CREATE FUNCTION refuse_delete() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'Deleting from % is not allowed. Archive instead.', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege'; END $$;
    """)
    # A contact may be removed only while its entry is still editable (draft or needs changes).
    op.execute("""
        CREATE FUNCTION refuse_contact_delete() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF EXISTS (SELECT 1 FROM creators WHERE id = OLD.creator_id AND status IN ('draft', 'changes')) THEN RETURN OLD; END IF;
          RAISE EXCEPTION 'Contacts of a submitted entry cannot be deleted.' USING ERRCODE = 'insufficient_privilege';
        END $$;
    """)
    for table in NEVER_DELETE:
        op.execute(f"CREATE TRIGGER no_delete BEFORE DELETE ON {table} FOR EACH ROW EXECUTE FUNCTION refuse_delete()")
        op.execute(f"CREATE TRIGGER no_truncate BEFORE TRUNCATE ON {table} FOR EACH STATEMENT EXECUTE FUNCTION refuse_delete()")
    op.execute("CREATE TRIGGER no_delete BEFORE DELETE ON contact_items FOR EACH ROW EXECUTE FUNCTION refuse_contact_delete()")
    op.execute("CREATE TRIGGER no_truncate BEFORE TRUNCATE ON contact_items FOR EACH STATEMENT EXECUTE FUNCTION refuse_delete()")


def _encrypt_existing_contacts() -> None:
    from app import contacts as vault

    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT creator_id, email, phone FROM creator_contacts WHERE email <> '' OR phone <> ''")).all()
    items = [
        {"creator_id": cid, "type": kind, "value_encrypted": vault.encrypt(cid, kind, value), "value_masked": vault.mask(kind, value),
         "blind_index": vault.blind_index(kind, value), "source": "other"}
        for cid, email, phone in rows for kind, value in (("email", email), ("phone", phone)) if value
    ]
    if items:  # Raises if the keys aren't set, so plaintext is never dropped without being encrypted first.
        conn.execute(sa.text(
            "INSERT INTO contact_items (creator_id, type, value_encrypted, value_masked, blind_index, source) "
            "VALUES (:creator_id, :type, :value_encrypted, :value_masked, :blind_index, :source)"
        ), items)


def downgrade() -> None:
    raise NotImplementedError("0002 encrypts contacts and drops the plaintext; restore from backup instead of downgrading.")
