"""Published kits belong to creator records. Private drafts stay on the owner's account."""
from alembic import op
from sqlalchemy import Column
from sqlalchemy.dialects.postgresql import JSONB

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing creators with no published kit get SQL NULL, never a sample or invented defaults.
    op.add_column("creators", Column("media_kit", JSONB(none_as_null=True)))
    op.execute("""
        UPDATE creators c SET media_kit = a.media_kit
        FROM creator_accounts a
        WHERE a.creator_id = c.id AND a.media_kit ->> 'published' = 'true'
    """)
    op.execute("""
        UPDATE creator_accounts a SET media_kit = NULL FROM creators c
        WHERE a.creator_id = c.id AND c.media_kit = a.media_kit
    """)


def downgrade() -> None:
    op.execute("""
        UPDATE creator_accounts a SET media_kit = c.media_kit
        FROM creators c WHERE c.id = a.creator_id AND c.media_kit IS NOT NULL
    """)
    op.drop_column("creators", "media_kit")
