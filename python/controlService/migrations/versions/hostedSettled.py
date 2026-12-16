import sqlalchemy as sa
from alembic import op

revision = "hostedSettled"
down_revision = "hostedWorkspaces"
branch_labels = None
depends_on = None

ONE_HOSTED = sa.text("""provider = 'hosted' AND status <> 'revoked'""")


def upgrade() -> None:
    op.add_column("stripeEvents", sa.Column("settledAt", sa.DateTime(timezone=True), nullable=True))
    op.create_index("ixWorkspacesOneHosted", "workspaces", ["teamId"], unique=True, postgresql_where=ONE_HOSTED, sqlite_where=ONE_HOSTED)


def downgrade() -> None:
    op.drop_index("ixWorkspacesOneHosted", table_name="workspaces")
    op.drop_column("stripeEvents", "settledAt")
