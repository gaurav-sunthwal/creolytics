"""The words clients search creators by, kept current by the database. Adds only.

Revision ID: 0021
Revises: 0020
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import TSVECTOR

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None

# Same text as SEARCH_WORDS in app/models.py. Copied, because a migration must not change when the model does.
WORDS = """to_tsvector('english'::regconfig, coalesce(name, '') || ' ' || coalesce(sub_niche, '') || ' ' || coalesce(summary, ''))
 || to_tsvector('english'::regconfig, coalesce(niches, '[]'::jsonb))
 || to_tsvector('english'::regconfig, coalesce(page -> 'bio', '""'::jsonb))
 || to_tsvector('english'::regconfig, coalesce(jsonb_path_query_array(page, '$.posts[*].text'), '[]'::jsonb))"""


def upgrade() -> None:
    op.add_column("creators", sa.Column("search_words", TSVECTOR, sa.Computed(WORDS, persisted=True), nullable=True))
    op.create_index("ix_creators_search_words", "creators", ["search_words"], postgresql_using="gin")


def downgrade() -> None:
    op.drop_index("ix_creators_search_words", table_name="creators")
    op.drop_column("creators", "search_words")
