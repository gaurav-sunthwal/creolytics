"""Optional creator-owned media kit. Inherits account row security and deletion."""
from alembic import op
from sqlalchemy import Column
from sqlalchemy.dialects.postgresql import JSONB

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("creator_accounts", Column("media_kit", JSONB(none_as_null=True)))


def downgrade() -> None:
    op.drop_column("creator_accounts", "media_kit")
