"""Course overview read model services."""

import uuid

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons import service as lessons_service
from app.domains.lessons.models import Lesson
from app.domains.progress import service as progress_service
from app.domains.progress.models import Progress
from app.domains.sections.models import Section


class EnrollmentCourseMismatchError(Exception):
    """Raised when enrollment does not belong to the requested course."""


def get_course_overview(
    db: Session,
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID,
) -> dict[str, object]:
    """Build course overview for an enrollment."""
    progress_summary = progress_service.calculate_course_progress(db, enrollment_id)
    if progress_summary["course_id"] != course_id:
        raise EnrollmentCourseMismatchError

    progress_percent = progress_summary["progress_percent"]

    stmt = (
        select(
            Course,
            Section,
            Lesson,
            Progress.is_completed.label("is_completed"),
        )
        .select_from(Course)
        .join(Enrollment, Enrollment.course_id == Course.id)
        .outerjoin(Section, Section.course_id == Course.id)
        .outerjoin(Lesson, Lesson.section_id == Section.id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.lesson_id == Lesson.id,
                Progress.enrollment_id == enrollment_id,
            ),
        )
        .where(Course.id == course_id)
        .where(Enrollment.id == enrollment_id)
        .order_by(Section.order_index, Lesson.order_index)
    )

    rows = db.execute(stmt).all()
    if not rows:
        raise progress_service.CourseNotFoundError

    course: Course = rows[0][0]

    lesson_rows: list[tuple[Lesson, bool | None, Section]] = []
    for _course, section, lesson, completed_flag in rows:
        if section is None or lesson is None:
            continue
        lesson_rows.append((lesson, completed_flag, section))

    gated = lessons_service._compute_gating_sequence(
        [(lesson, completed_flag) for lesson, completed_flag, _ in lesson_rows]
    )

    sections_map: dict[uuid.UUID, dict[str, object]] = {}
    current_lesson_id: uuid.UUID | None = None

    for index, (lesson, _completed_flag, section) in enumerate(lesson_rows):
        _gated_lesson, is_completed, is_locked = gated[index]

        is_current = False
        if (
            current_lesson_id is None
            and lesson.is_required
            and not is_completed
            and not is_locked
        ):
            current_lesson_id = lesson.id
            is_current = True

        if section.id not in sections_map:
            sections_map[section.id] = {
                "section_id": section.id,
                "title": section.title,
                "order_index": section.order_index,
                "lessons": [],
            }

        sections_map[section.id]["lessons"].append(
            {
                "lesson_id": lesson.id,
                "title": lesson.title,
                "lesson_type": lesson.lesson_type,
                "order_index": lesson.order_index,
                "is_required": lesson.is_required,
                "is_completed": is_completed,
                "is_locked": is_locked,
                "is_current": is_current,
            }
        )

    sections = list(sections_map.values())

    return {
        "course_id": course.id,
        "title": course.title,
        "progress_percent": progress_percent,
        "current_lesson_id": current_lesson_id,
        "sections": sections,
    }
