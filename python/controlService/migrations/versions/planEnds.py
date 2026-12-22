import sqlalchemy as sa
from alembic import op

revision = "planEnds"
down_revision = "runtimeLinks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("teamSubscriptions", sa.Column("cancelsAt", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("teamSubscriptions", "cancelsAt")
