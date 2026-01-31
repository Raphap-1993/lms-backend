"""create sections table

Revision ID: 20260129_0003
Revises: 20260129_0002
Create Date: 2026-01-29 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "20260129_0003"
down_revision = "20260129_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sections",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "course_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "courses.id",
                name="fk_sections_course_id_courses",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint(
            "course_id",
            "order_index",
            name="uq_sections_course_id_order_index",
        ),
    )
    op.create_index("ix_sections_course_id", "sections", ["course_id"])


def downgrade() -> None:
    op.drop_index("ix_sections_course_id", table_name="sections")
    op.drop_table("sections")
