"""create lessons table

Revision ID: 20260129_0004
Revises: 20260129_0003
Create Date: 2026-01-29 00:00:00

"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "20260129_0004"
down_revision = "20260129_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lessons",
        sa.Column("id", sa.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "section_id",
            sa.UUID(as_uuid=True),
            sa.ForeignKey(
                "sections.id",
                name="fk_lessons_section_id_sections",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("lesson_type", sa.String(length=20), nullable=False),
        sa.Column("content", sa.JSON(), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column(
            "is_required",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint(
            "section_id",
            "order_index",
            name="uq_lessons_section_id_order_index",
        ),
    )
    op.create_index("ix_lessons_section_id", "lessons", ["section_id"])


def downgrade() -> None:
    op.drop_index("ix_lessons_section_id", table_name="lessons")
    op.drop_table("lessons")
