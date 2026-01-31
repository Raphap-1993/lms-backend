"""Navigation read model services."""

from __future__ import annotations

import uuid

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.enrollments.models import Enrollment
from app.domains.lessons import service as lessons_service
from app.domains.lessons.models import Lesson
from app.domains.navigation import service as navigation_service
from app.domains.progress.models import Progress
from app.domains.sections.models import Section


def _get_latest_active_enrollment(
    db: Session, course_id: uuid.UUID
) -> Enrollment | None:
    stmt = (
        select(Enrollment)
        .where(Enrollment.course_id == course_id)
        .where(Enrollment.is_active.is_(True))
        .order_by(Enrollment.enrolled_at.desc())
        .limit(1)
    )
    return db.scalars(stmt).first()


def _load_lesson_rows(
    db: Session,
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID,
) -> list[tuple[int, Lesson, bool | None]]:
    stmt = (
        select(
            Section.order_index.label("section_order_index"),
            Lesson,
            Progress.is_completed.label("is_completed"),
        )
        .select_from(Section)
        .join(Lesson, Lesson.section_id == Section.id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.lesson_id == Lesson.id,
                Progress.enrollment_id == enrollment_id,
            ),
        )
        .where(Section.course_id == course_id)
        .order_by(Section.order_index, Lesson.order_index)
    )
    return list(db.execute(stmt).all())


def _resolve_current_index(gated: list[tuple[Lesson, bool, bool]]) -> int | None:
    for index, (lesson, is_completed, is_locked) in enumerate(gated):
        if lesson.is_required and not is_completed and not is_locked:
            return index
    return None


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


def _safe_decision(
    db: Session,
    course_id: uuid.UUID,
    action: str,
) -> dict[str, object]:
    return navigation_service.student_journey_decision(
        db=db,
        enrollment_id=uuid.UUID(int=0),
        course_id=course_id,
        current_lesson_id=None,
        action=action,
        completion_state="not_started",
        lesson_state="locked",
    )


def decide_navigation(
    db: Session,
    event: str,
    course_id: uuid.UUID,
    lesson_id: uuid.UUID | None,
) -> dict[str, object]:
    """Return navigation decision for a student event."""
    if event in {"dashboard_opened", "lesson_exited"}:
        decision = navigation_service.student_journey_decision(
            db=db,
            enrollment_id=uuid.UUID(int=0),
            course_id=course_id,
            current_lesson_id=lesson_id,
            action=event,
            completion_state="not_started",
            lesson_state="unlocked",
        )
        decision["contract_version"] = "v1"
        return decision

    enrollment = _get_latest_active_enrollment(db, course_id)
    if enrollment is None:
        decision = _safe_decision(db, course_id, event)
        decision["contract_version"] = "v1"
        return decision

    rows = _load_lesson_rows(db, course_id, enrollment.id)
    if not rows:
        decision = _safe_decision(db, course_id, event)
        decision["contract_version"] = "v1"
        return decision

    lesson_rows = [(lesson, completed_flag) for _order, lesson, completed_flag in rows]
    gated = lessons_service._compute_gating_sequence(lesson_rows)
    if not gated:
        decision = _safe_decision(db, course_id, event)
        decision["contract_version"] = "v1"
        return decision

    current_index = _resolve_current_index(gated)

    target_lesson_id = lesson_id
    if target_lesson_id is None and current_index is not None:
        target_lesson_id = gated[current_index][0].id

    if target_lesson_id is None:
        decision = _safe_decision(db, course_id, event)
        decision["contract_version"] = "v1"
        return decision

    target_index = None
    for index, (lesson, _completed, _locked) in enumerate(gated):
        if lesson.id == target_lesson_id:
            target_index = index
            break

    if target_index is None:
        decision = _safe_decision(db, course_id, event)
        decision["contract_version"] = "v1"
        return decision

    lesson, is_completed, is_locked = gated[target_index]
    is_current = current_index is not None and current_index == target_index

    if event == "lesson_completed":
        completion_state = "completed"
        lesson_state = "completed"
    else:
        completion_state = _completion_state(is_completed, is_current)
        lesson_state = _lesson_state(is_completed, is_locked)

    decision = navigation_service.student_journey_decision(
        db=db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=lesson.id,
        action=event,
        completion_state=completion_state,
        lesson_state=lesson_state,
    )
    decision["contract_version"] = "v1"
    return decision
