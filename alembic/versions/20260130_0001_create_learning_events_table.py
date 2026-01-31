"""create learning events table

Revision ID: 20260130_0001
Revises: 20260129_0006
Create Date: 2026-01-30 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "20260130_0001"
down_revision = "20260129_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "learning_events",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("event_type", sa.String(), nullable=False),
        sa.Column(
            "user_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "users.id",
                name="fk_learning_events_user_id_users",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "enrollment_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "enrollments.id",
                name="fk_learning_events_enrollment_id_enrollments",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "course_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "courses.id",
                name="fk_learning_events_course_id_courses",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column(
            "lesson_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "lessons.id",
                name="fk_learning_events_lesson_id_lessons",
                ondelete="SET NULL",
            ),
            nullable=True,
        ),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=True),
        sa.Column("event_hash", sa.String(length=64), nullable=False),
        sa.Column("correlation_id", sa.String(length=128), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint("event_hash", name="uq_learning_events_event_hash"),
    )
    op.create_index(
        "ix_learning_events_enrollment_id",
        "learning_events",
        ["enrollment_id"],
    )
    op.create_index(
        "ix_learning_events_course_id",
        "learning_events",
        ["course_id"],
    )
    op.create_index(
        "ix_learning_events_occurred_at",
        "learning_events",
        ["occurred_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_learning_events_occurred_at", table_name="learning_events")
    op.drop_index("ix_learning_events_course_id", table_name="learning_events")
    op.drop_index("ix_learning_events_enrollment_id", table_name="learning_events")
    op.drop_table("learning_events")
