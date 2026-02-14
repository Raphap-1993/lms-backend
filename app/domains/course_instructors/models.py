import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy import DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CourseInstructor(Base):
    __tablename__ = "course_instructors"
    __table_args__ = (
        sa.UniqueConstraint(
            "course_id",
            "instructor_id",
            name="uq_course_instructors_course_id_instructor_id",
        ),
        sa.Index("ix_course_instructors_course_id", "course_id"),
        sa.Index("ix_course_instructors_instructor_id", "instructor_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "courses.id",
            ondelete="CASCADE",
            name="fk_course_instructors_course_id_courses",
        ),
        nullable=False,
    )
    instructor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "users.id",
            ondelete="CASCADE",
            name="fk_course_instructors_instructor_id_users",
        ),
        nullable=False,
    )
    assigned_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "users.id",
            ondelete="SET NULL",
            name="fk_course_instructors_assigned_by_users",
        ),
        nullable=True,
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

