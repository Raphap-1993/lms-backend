"""create course_instructors table

Revision ID: 20260206_0001
Revises: 20260205_0001
Create Date: 2026-02-06 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "20260206_0001"
down_revision = "20260205_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "course_instructors",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("course_id", sa.UUID(as_uuid=True), nullable=False),
        sa.Column("instructor_id", sa.UUID(as_uuid=True), nullable=False),
        sa.Column("assigned_by", sa.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "assigned_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.ForeignKeyConstraint(
            ["course_id"],
            ["courses.id"],
            name="fk_course_instructors_course_id_courses",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["instructor_id"],
            ["users.id"],
            name="fk_course_instructors_instructor_id_users",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["assigned_by"],
            ["users.id"],
            name="fk_course_instructors_assigned_by_users",
            ondelete="SET NULL",
        ),
        sa.UniqueConstraint(
            "course_id",
            "instructor_id",
            name="uq_course_instructors_course_id_instructor_id",
        ),
    )

    op.create_index("ix_course_instructors_course_id", "course_instructors", ["course_id"])
    op.create_index("ix_course_instructors_instructor_id", "course_instructors", ["instructor_id"])


def downgrade() -> None:
    op.drop_index("ix_course_instructors_instructor_id", table_name="course_instructors")
    op.drop_index("ix_course_instructors_course_id", table_name="course_instructors")
    op.drop_table("course_instructors")

