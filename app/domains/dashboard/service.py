"""Dashboard read model services."""

import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons import service as lessons_service
from app.domains.lessons.models import Lesson
from app.domains.progress.models import Progress
from app.domains.sections.models import Section


class CourseNotFoundError(Exception):
    """Raised when an enrollment references a missing course."""


def _calculate_progress_stats(
    db: Session,
    enrollment_ids: list[uuid.UUID],
) -> dict[uuid.UUID, dict[str, int]]:
    if not enrollment_ids:
        return {}

    total_required_case = sa.case((Lesson.is_required.is_(True), 1))
    completed_required_case = sa.case(
        (sa.and_(Lesson.is_required.is_(True), Progress.is_completed.is_(True)), 1)
    )

    stmt = (
        select(
            Enrollment.id.label("enrollment_id"),
            sa.func.count(total_required_case).label("total_required"),
            sa.func.count(completed_required_case).label("completed_required"),
        )
        .select_from(Enrollment)
        .join(Course, Course.id == Enrollment.course_id)
        .outerjoin(Section, Section.course_id == Course.id)
        .outerjoin(Lesson, Lesson.section_id == Section.id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.enrollment_id == Enrollment.id,
                Progress.lesson_id == Lesson.id,
            ),
        )
        .where(Enrollment.id.in_(enrollment_ids))
        .group_by(Enrollment.id)
    )

    rows = db.execute(stmt).all()
    stats: dict[uuid.UUID, dict[str, int]] = {}
    for enrollment_id, total_required, completed_required in rows:
        stats[enrollment_id] = {
            "total_required": int(total_required or 0),
            "completed_required": int(completed_required or 0),
        }
    return stats


def _load_lessons_for_enrollments(
    db: Session,
    enrollment_ids: list[uuid.UUID],
) -> dict[uuid.UUID, list[tuple[Lesson, bool | None]]]:
    if not enrollment_ids:
        return {}

    stmt = (
        select(
            Enrollment.id.label("enrollment_id"),
            Section.order_index.label("section_order_index"),
            Lesson,
            Progress.is_completed.label("is_completed"),
        )
        .select_from(Enrollment)
        .join(Course, Course.id == Enrollment.course_id)
        .join(Section, Section.course_id == Course.id)
        .join(Lesson, Lesson.section_id == Section.id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.enrollment_id == Enrollment.id,
                Progress.lesson_id == Lesson.id,
            ),
        )
        .where(Enrollment.id.in_(enrollment_ids))
        .order_by(Enrollment.id, Section.order_index, Lesson.order_index)
    )

    rows = db.execute(stmt).all()
    lessons_by_enrollment: dict[uuid.UUID, list[tuple[Lesson, bool | None]]] = {}
    for enrollment_id, _section_order_index, lesson, is_completed in rows:
        lessons_by_enrollment.setdefault(enrollment_id, []).append((lesson, is_completed))
    return lessons_by_enrollment


def _load_last_activity(
    db: Session,
    enrollment_ids: list[uuid.UUID],
) -> dict[uuid.UUID, datetime | None]:
    if not enrollment_ids:
        return {}

    last_activity = sa.func.max(sa.func.coalesce(Progress.completed_at, Progress.created_at))

    stmt = (
        select(
            Enrollment.id.label("enrollment_id"),
            last_activity.label("last_activity_at"),
        )
        .select_from(Enrollment)
        .outerjoin(Progress, Progress.enrollment_id == Enrollment.id)
        .where(Enrollment.id.in_(enrollment_ids))
        .group_by(Enrollment.id)
    )

    rows = db.execute(stmt).all()
    return {enrollment_id: activity_at for enrollment_id, activity_at in rows}


def _state_from_progress(total_required: int, completed_required: int) -> str:
    if total_required == 0:
        return "completed"
    if completed_required == 0:
        return "not_started"
    if completed_required >= total_required:
        return "completed"
    return "in_progress"


def _progress_percent(total_required: int, completed_required: int) -> int:
    if total_required == 0:
        return 0
    return int((completed_required / total_required) * 100)


def _resolve_current_index(
    gated: list[tuple[Lesson, bool, bool]],
) -> int | None:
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


def build_dashboard(db: Session, user_id: uuid.UUID) -> dict[str, object]:
    """Build the student dashboard read model."""
    enrollments_rows = (
        db.execute(
            select(Enrollment, Course)
            .join(Course, Course.id == Enrollment.course_id)
            .where(Enrollment.user_id == user_id)
            .where(Enrollment.is_active.is_(True))
            .order_by(Enrollment.enrolled_at)
        ).all()
    )

    if not enrollments_rows:
        return {
            "contract_version": "v1",
            "user_id": user_id,
            "summary": {
                "total_courses": 0,
                "completed_courses": 0,
                "in_progress_courses": 0,
            },
            "courses": [],
        }

    enrollment_ids: list[uuid.UUID] = []
    enrollment_map: dict[uuid.UUID, Enrollment] = {}
    course_map: dict[uuid.UUID, Course] = {}

    for enrollment, course in enrollments_rows:
        enrollment_ids.append(enrollment.id)
        enrollment_map[enrollment.id] = enrollment
        course_map[enrollment.id] = course

    if len(course_map) != len(enrollment_ids):
        raise CourseNotFoundError

    progress_stats = _calculate_progress_stats(db, enrollment_ids)
    lessons_by_enrollment = _load_lessons_for_enrollments(db, enrollment_ids)
    last_activity_map = _load_last_activity(db, enrollment_ids)

    courses: list[dict[str, object]] = []
    completed_courses = 0
    in_progress_courses = 0

    for enrollment_id in enrollment_ids:
        course = course_map[enrollment_id]
        enrollment = enrollment_map[enrollment_id]
        stats = progress_stats.get(
            enrollment_id, {"total_required": 0, "completed_required": 0}
        )
        total_required = stats["total_required"]
        completed_required = stats["completed_required"]
        progress_percent = _progress_percent(total_required, completed_required)
        state = _state_from_progress(total_required, completed_required)

        if state == "completed":
            completed_courses += 1
        elif state == "in_progress":
            in_progress_courses += 1

        lesson_rows = lessons_by_enrollment.get(enrollment_id, [])
        gated = lessons_service._compute_gating_sequence(lesson_rows)
        current_index = _resolve_current_index(gated)

        current_lesson_id = None
        if current_index is not None:
            current_lesson_id = gated[current_index][0].id

        next_lesson = _resolve_next_lesson(gated, current_index)

        if state == "completed":
            primary_action = {
                "type": "review",
                "lesson_id": next_lesson["lesson_id"] if next_lesson else None,
                "label": "Revisar",
            }
        elif state == "not_started":
            primary_action = {
                "type": "start",
                "lesson_id": current_lesson_id,
                "label": "Empezar",
            }
        else:
            primary_action = {
                "type": "continue",
                "lesson_id": current_lesson_id,
                "label": "Continuar",
            }

        last_activity_at = last_activity_map.get(enrollment_id) or enrollment.enrolled_at

        courses.append(
            {
                "enrollment_id": enrollment_id,
                "course_id": course.id,
                "title": course.title,
                "cover_image_url": None,
                "progress_percent": progress_percent,
                "state": state,
                "primary_action": primary_action,
                "next_lesson": next_lesson,
                "last_activity_at": last_activity_at,
            }
        )

    summary = {
        "total_courses": len(enrollment_ids),
        "completed_courses": completed_courses,
        "in_progress_courses": in_progress_courses,
    }

    return {
        "contract_version": "v1",
        "user_id": user_id,
        "summary": summary,
        "courses": courses,
    }
