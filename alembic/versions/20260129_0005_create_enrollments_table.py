"""create enrollments table

Revision ID: 20260129_0005
Revises: 20260129_0004
Create Date: 2026-01-29 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "20260129_0005"
down_revision = "20260129_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "enrollments",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "users.id",
                name="fk_enrollments_user_id_users",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "course_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "courses.id",
                name="fk_enrollments_course_id_courses",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "enrolled_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.UniqueConstraint(
            "user_id",
            "course_id",
            name="uq_enrollments_user_id_course_id",
        ),
    )
    op.create_index("ix_enrollments_user_id", "enrollments", ["user_id"])
    op.create_index("ix_enrollments_course_id", "enrollments", ["course_id"])


def downgrade() -> None:
    op.drop_index("ix_enrollments_course_id", table_name="enrollments")
    op.drop_index("ix_enrollments_user_id", table_name="enrollments")
    op.drop_table("enrollments")
