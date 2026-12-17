import sqlalchemy as sa
from alembic import op

revision = "runtimeLinks"
down_revision = "hostedSettled"
branch_labels = None
depends_on = None


def stamp(name: str, nullable: bool = False) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade() -> None:
    op.create_table(
        "runtimeLinks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        stamp("createdAt"),
        stamp("updatedAt"),
        sa.Column("userCode", sa.String(), nullable=False),
        sa.Column("pollHash", sa.String(), nullable=False),
        sa.Column("challengeHash", sa.String(), nullable=False),
        sa.Column("deviceName", sa.String(), nullable=False),
        stamp("expiresAt"),
        sa.Column("teamId", sa.Uuid(), sa.ForeignKey("teams.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("workspaceId", sa.Uuid(), sa.ForeignKey("workspaces.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("approvedBy", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=True),
        stamp("approvedAt", True),
        sa.Column("pairingToken", sa.String(), nullable=True),
        stamp("collectedAt", True),
        sa.UniqueConstraint("pollHash"),
    )
    op.create_index("ix_runtimeLinks_userCode", "runtimeLinks", ["userCode"])


def downgrade() -> None:
    op.drop_index("ix_runtimeLinks_userCode", table_name="runtimeLinks")
    op.drop_table("runtimeLinks")
