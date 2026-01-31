"""create progress table

Revision ID: 20260129_0006
Revises: 20260129_0005
Create Date: 2026-01-29 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "20260129_0006"
down_revision = "20260129_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "progress",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "enrollment_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "enrollments.id",
                name="fk_progress_enrollment_id_enrollments",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "lesson_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "lessons.id",
                name="fk_progress_lesson_id_lessons",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "is_completed",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("score", sa.Integer(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint(
            "enrollment_id",
            "lesson_id",
            name="uq_progress_enrollment_id_lesson_id",
        ),
    )
    op.create_index("ix_progress_enrollment_id", "progress", ["enrollment_id"])
    op.create_index("ix_progress_lesson_id", "progress", ["lesson_id"])


def downgrade() -> None:
    op.drop_index("ix_progress_lesson_id", table_name="progress")
    op.drop_index("ix_progress_enrollment_id", table_name="progress")
    op.drop_table("progress")
