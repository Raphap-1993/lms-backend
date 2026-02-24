"""Course curriculum read model services."""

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


def _course_state(total_required: int, completed_required: int) -> str:
    if total_required == 0:
        return "completed"
    if completed_required == 0:
        return "not_started"
    if completed_required >= total_required:
        return "completed"
    return "in_progress"


def _completion_state(is_completed: bool, is_current: bool) -> str:
    if is_completed:
        return "completed"
    if is_current:
        return "in_progress"
    return "not_started"


def _lesson_state(is_completed: bool, is_locked: bool) -> str:
    if is_completed:
        return "completed"
    if is_locked:
        return "locked"
    return "unlocked"


def _primary_action(lesson_state: str, completion_state: str) -> str:
    if lesson_state == "locked" or completion_state == "completed":
        return "none"
    if completion_state == "not_started":
        return "start"
    if completion_state == "in_progress":
        return "resume"
    return "none"


def _duration_seconds(lesson: Lesson) -> int | None:
    if lesson.lesson_type != "video":
        return None
    content = lesson.content if isinstance(lesson.content, dict) else {}
    duration = content.get("duration_seconds")
    if isinstance(duration, int) and duration > 0:
        return duration
    return None


def _resolve_current_index(gated: list[tuple[Lesson, bool, bool]]) -> int | None:
    for index, (lesson, is_completed, is_locked) in enumerate(gated):
        if lesson.is_required and not is_completed and not is_locked:
            return index
    return None


def _resolve_next_lesson(
    gated: list[tuple[Lesson, bool, bool]],
    current_index: int | None,
) -> dict[str, object] | None:
    if not gated:
        return None

    if current_index is None:
        lesson, _completed, is_locked = gated[-1]
        return {
            "lesson_id": lesson.id,
            "title": lesson.title,
            "is_locked": bool(is_locked),
        }

    lesson, _completed, is_locked = gated[current_index]
    return {
        "lesson_id": lesson.id,
        "title": lesson.title,
        "is_locked": bool(is_locked),
    }


def _get_enrollment_course(
    db: Session,
    enrollment_id: uuid.UUID,
) -> tuple[uuid.UUID, bool] | None:
    stmt = (
        select(
            Enrollment.course_id.label("course_id"),
            Enrollment.is_active.label("is_active"),
        )
        .where(Enrollment.id == enrollment_id)
        .limit(1)
    )
    row = db.execute(stmt).first()
    if row is None:
        return None
    return row.course_id, bool(row.is_active)


def get_course_curriculum(
    db: Session,
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID,
) -> dict[str, object]:
    """Build course curriculum for a student enrollment."""
    enrollment_meta = _get_enrollment_course(db, enrollment_id)
    if enrollment_meta is None:
        raise progress_service.EnrollmentNotFoundError

    enrollment_course_id, enrollment_is_active = enrollment_meta
    if not enrollment_is_active:
        raise progress_service.EnrollmentNotActiveError
    if enrollment_course_id != course_id:
        raise EnrollmentCourseMismatchError

    stmt = (
        select(
            Course,
            Section,
            Lesson,
            Progress.is_completed.label("is_completed"),
        )
        .select_from(Course)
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

    total_required = 0
    completed_required = 0
    for lesson, completed_flag, _section in lesson_rows:
        if not lesson.is_required:
            continue
        total_required += 1
        if bool(completed_flag):
            completed_required += 1

    if total_required == 0:
        progress_percent = 0
    else:
        progress_percent = int((completed_required / total_required) * 100)

    gated = lessons_service._compute_gating_sequence(
        [(lesson, completed_flag) for lesson, completed_flag, _ in lesson_rows]
    )

    current_index = _resolve_current_index(gated)
    next_lesson = _resolve_next_lesson(gated, current_index)

    sections_map: dict[uuid.UUID, dict[str, object]] = {}

    for index, (lesson, _completed_flag, section) in enumerate(lesson_rows):
        _gated_lesson, is_completed, is_locked = gated[index]
        is_current = current_index is not None and index == current_index

        completion_state = _completion_state(is_completed, is_current)
        lesson_state = _lesson_state(is_completed, is_locked)

        if section.id not in sections_map:
            sections_map[section.id] = {
                "id": section.id,
                "title": section.title,
                "order_index": section.order_index,
                "lessons": [],
            }

        sections_map[section.id]["lessons"].append(
            {
                "id": lesson.id,
                "title": lesson.title,
                "lesson_type": lesson.lesson_type,
                "lesson_state": lesson_state,
                "completion_state": completion_state,
                "is_locked": bool(is_locked),
                "primary_action": _primary_action(lesson_state, completion_state),
                "duration_seconds": _duration_seconds(lesson),
            }
        )

    sections = list(sections_map.values())

    return {
        "contract_version": "v1",
        "course": {
            "id": course.id,
            "title": course.title,
            "progress_percent": progress_percent,
            "state": _course_state(total_required, completed_required),
        },
        "sections": sections,
        "next_lesson": next_lesson,
    }
