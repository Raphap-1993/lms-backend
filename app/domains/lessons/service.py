"""Lesson domain services."""

import uuid
from typing import Any

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.lessons.schemas import LessonCreate
from app.domains.progress.models import Progress
from app.domains.sections.models import Section


class LessonOrderIndexConflictError(Exception):
    """Raised when a lesson uses an already taken order_index in the same section."""


class SectionNotFoundError(Exception):
    """Raised when a lesson references a section that does not exist."""


class EnrollmentNotFoundError(Exception):
    """Raised when the enrollment does not exist."""


class EnrollmentNotActiveError(Exception):
    """Raised when the enrollment is inactive."""


class CourseNotFoundError(Exception):
    """Raised when the course does not exist."""


def _compute_gating_sequence(
    lesson_rows: list[tuple[Lesson, bool | None]],
) -> list[tuple[Lesson, bool, bool]]:
    last_required_completed: bool | None = None
    gated: list[tuple[Lesson, bool, bool]] = []

    for lesson, completed_flag in lesson_rows:
        is_completed = bool(completed_flag) if completed_flag is not None else False

        if not lesson.is_required:
            is_locked = False
        else:
            if last_required_completed is None:
                is_locked = False
            else:
                is_locked = not last_required_completed

        gated.append((lesson, is_completed, is_locked))

        if lesson.is_required:
            last_required_completed = is_completed

    return gated


def _constraint_name_from_integrity_error(exc: IntegrityError) -> str | None:
    orig: Any = getattr(exc, "orig", None)
    if orig is None:
        return None
    diag = getattr(orig, "diag", None)
    if diag is not None:
        constraint_name = getattr(diag, "constraint_name", None)
        if constraint_name:
            return constraint_name
    constraint_name = getattr(orig, "constraint_name", None)
    if constraint_name:
        return constraint_name
    message = str(orig)
    if "uq_lessons_section_id_order_index" in message:
        return "uq_lessons_section_id_order_index"
    if "fk_lessons_section_id_sections" in message:
        return "fk_lessons_section_id_sections"
    return None


def create_lesson(db: Session, lesson_in: LessonCreate) -> Lesson:
    """Create and persist a new lesson."""
    lesson = Lesson(
        section_id=lesson_in.section_id,
        title=lesson_in.title,
        lesson_type=lesson_in.lesson_type,
        content=lesson_in.content,
        order_index=lesson_in.order_index,
        is_required=lesson_in.is_required,
    )
    db.add(lesson)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = _constraint_name_from_integrity_error(exc)
        if constraint_name == "uq_lessons_section_id_order_index":
            raise LessonOrderIndexConflictError from exc
        if constraint_name == "fk_lessons_section_id_sections":
            raise SectionNotFoundError from exc
        raise
    db.refresh(lesson)
    return lesson


def get_lesson_by_id(db: Session, lesson_id: uuid.UUID) -> Lesson | None:
    """Fetch a lesson by ID."""
    stmt = select(Lesson).where(Lesson.id == lesson_id)
    return db.scalars(stmt).first()


def list_lessons_by_section(db: Session, section_id: uuid.UUID) -> list[Lesson]:
    """List all lessons for a section ordered by order_index."""
    stmt = (
        select(Lesson)
        .where(Lesson.section_id == section_id)
        .order_by(Lesson.order_index)
    )
    lessons = list(db.scalars(stmt).all())
    return sorted(lessons, key=lambda lesson: lesson.order_index)


def _get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    stmt = select(Enrollment).where(Enrollment.id == enrollment_id)
    return db.scalars(stmt).first()


def _get_course(db: Session, course_id: uuid.UUID) -> Course | None:
    stmt = select(Course).where(Course.id == course_id)
    return db.scalars(stmt).first()


def list_lessons_with_gating(
    db: Session,
    enrollment_id: uuid.UUID,
) -> list[dict[str, bool | int | str | uuid.UUID]]:
    """List lessons for an enrollment with completion and gating state."""
    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError
    if not enrollment.is_active:
        raise EnrollmentNotActiveError

    course = _get_course(db, enrollment.course_id)
    if course is None:
        raise CourseNotFoundError

    stmt = (
        select(
            Lesson,
            Section.order_index.label("section_order_index"),
            Progress.is_completed.label("is_completed"),
        )
        .join(Section, Section.id == Lesson.section_id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.lesson_id == Lesson.id,
                Progress.enrollment_id == enrollment_id,
            ),
        )
        .where(Section.course_id == enrollment.course_id)
        .order_by(Section.order_index, Lesson.order_index)
    )

    rows = db.execute(stmt).all()

    lesson_rows = [(lesson, completed_flag) for lesson, _, completed_flag in rows]
    gated = _compute_gating_sequence(lesson_rows)

    lessons_with_gating: list[dict[str, bool | int | str | uuid.UUID]] = []
    for lesson, is_completed, is_locked in gated:
        lessons_with_gating.append(
            {
                "id": lesson.id,
                "title": lesson.title,
                "lesson_type": lesson.lesson_type,
                "order_index": lesson.order_index,
                "is_required": lesson.is_required,
                "is_completed": is_completed,
                "is_locked": is_locked,
            }
        )

    return lessons_with_gating
