import sqlalchemy as sa
from alembic import op

revision = "hostedWorkspaces"
down_revision = "mcpAuthorization"
branch_labels = None
depends_on = None


def stamp(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        with op.get_context().autocommit_block():
            op.execute("""ALTER TYPE "workspaceProvider" ADD VALUE IF NOT EXISTS 'hosted'""")
    status = sa.Enum("none", "active", "pastDue", "canceled", name="subscriptionStatus")
    op.create_table(
        "teamSubscriptions",
        sa.Column("teamId", sa.Uuid(), sa.ForeignKey("teams.id", ondelete="RESTRICT"), primary_key=True),
        stamp("createdAt"),
        stamp("updatedAt"),
        sa.Column("plan", sa.String(), nullable=True),
        sa.Column("status", status, nullable=False),
        sa.Column("stripeCustomerId", sa.String(), nullable=True),
        sa.Column("stripeSubscriptionId", sa.String(), nullable=True),
        stamp("currentPeriodEnd", nullable=True),
    )
    op.create_index("ix_teamSubscriptions_stripeCustomerId", "teamSubscriptions", ["stripeCustomerId"])
    op.create_index("ix_teamSubscriptions_stripeSubscriptionId", "teamSubscriptions", ["stripeSubscriptionId"])
    op.create_table(
        "stripeEvents",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("type", sa.String(), nullable=False),
        stamp("receivedAt"),
    )


def downgrade() -> None:
    op.drop_table("stripeEvents")
    op.drop_index("ix_teamSubscriptions_stripeSubscriptionId", table_name="teamSubscriptions")
    op.drop_index("ix_teamSubscriptions_stripeCustomerId", table_name="teamSubscriptions")
    op.drop_table("teamSubscriptions")
    sa.Enum(name="subscriptionStatus").drop(op.get_bind(), checkfirst=True)
