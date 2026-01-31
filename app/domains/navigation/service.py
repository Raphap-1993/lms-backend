"""Student journey navigation orchestration."""

from __future__ import annotations

import uuid

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.observability import get_correlation_id, log_structured
from app.domains.enrollments.models import Enrollment
from app.domains.lessons import service as lessons_service
from app.domains.lessons.models import Lesson
from app.domains.progress.models import Progress
from app.domains.sections.models import Section

_VALID_ACTIONS = {
    "lesson_completed",
    "lesson_exited",
    "course_opened",
    "dashboard_opened",
}
_VALID_COMPLETION_STATES = {"completed", "in_progress", "not_started"}
_VALID_LESSON_STATES = {"locked", "unlocked", "completed"}


def _decision(
    destination: str,
    lesson_id: uuid.UUID | None,
    course_id: uuid.UUID,
    reason: str,
) -> dict[str, object]:
    return {
        "destination": destination,
        "lesson_id": lesson_id,
        "course_id": course_id,
        "reason": reason,
    }


def _curriculum(course_id: uuid.UUID, reason: str) -> dict[str, object]:
    return _decision("course_curriculum", None, course_id, reason)


def _dashboard(course_id: uuid.UUID, reason: str) -> dict[str, object]:
    return _decision("dashboard", None, course_id, reason)


def _lesson_player(
    course_id: uuid.UUID,
    lesson_id: uuid.UUID,
    reason: str,
) -> dict[str, object]:
    return _decision("lesson_player", lesson_id, course_id, reason)


def _get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    stmt = select(Enrollment).where(Enrollment.id == enrollment_id)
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


def _find_next_unlocked(
    gated: list[tuple[Lesson, bool, bool]],
    start_index: int | None,
) -> int | None:
    if not gated:
        return None
    start = start_index if start_index is not None else -1
    for index in range(start + 1, len(gated)):
        lesson, _completed, is_locked = gated[index]
        if not is_locked:
            return index
    return None


def student_journey_decision(
    db: Session,
    enrollment_id: uuid.UUID,
    course_id: uuid.UUID,
    current_lesson_id: uuid.UUID | None,
    action: str,
    completion_state: str,
    lesson_state: str,
) -> dict[str, object]:
    """Decide the next navigation step for a student journey."""
    def _log_decision(decision: dict[str, object]) -> dict[str, object]:
        log_structured(
            "info",
            "navigation_decision",
            correlation_id=get_correlation_id(),
            destination=decision.get("destination"),
            reason=decision.get("reason"),
            course_id=str(decision.get("course_id")),
            lesson_id=str(decision.get("lesson_id")) if decision.get("lesson_id") else None,
        )
        return decision

    if action == "dashboard_opened":
        return _log_decision(_dashboard(course_id, "manual_exit"))

    if action == "lesson_exited":
        return _log_decision(_curriculum(course_id, "manual_exit"))

    if action not in _VALID_ACTIONS:
        return _log_decision(_curriculum(course_id, "locked"))

    if completion_state not in _VALID_COMPLETION_STATES:
        return _log_decision(_curriculum(course_id, "locked"))

    if lesson_state not in _VALID_LESSON_STATES:
        return _log_decision(_curriculum(course_id, "locked"))

    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None or not enrollment.is_active:
        return _log_decision(_curriculum(course_id, "locked"))

    if enrollment.course_id != course_id:
        return _log_decision(_curriculum(course_id, "locked"))

    rows = _load_lesson_rows(db, course_id, enrollment_id)
    if not rows:
        return _log_decision(_curriculum(course_id, "locked"))

    lesson_rows: list[tuple[Lesson, bool | None]] = []
    for _order, lesson, completed_flag in rows:
        if action == "lesson_completed" and lesson.id == current_lesson_id:
            completed_flag = True
        lesson_rows.append((lesson, completed_flag))
    gated = lessons_service._compute_gating_sequence(lesson_rows)
    if not gated:
        return _log_decision(_curriculum(course_id, "locked"))

    index_map: dict[uuid.UUID, tuple[int, bool]] = {
        lesson.id: (index, bool(is_locked))
        for index, (lesson, _completed, is_locked) in enumerate(gated)
    }

    if action == "lesson_completed":
        if current_lesson_id is None:
            return _log_decision(_curriculum(course_id, "locked"))
        current_entry = index_map.get(current_lesson_id)
        if current_entry is None:
            return _log_decision(_curriculum(course_id, "locked"))
        current_index, _locked = current_entry
        next_index = _find_next_unlocked(gated, current_index)
        if next_index is not None:
            next_lesson, _completed, _locked = gated[next_index]
            return _log_decision(
                _lesson_player(course_id, next_lesson.id, "lesson_completed")
            )
        return _log_decision(_curriculum(course_id, "course_completed"))

    if action == "course_opened" and completion_state == "in_progress" and current_lesson_id:
        current_entry = index_map.get(current_lesson_id)
        if current_entry is not None:
            current_index, is_locked = current_entry
            if not is_locked:
                lesson, _completed, _locked = gated[current_index]
                return _log_decision(_lesson_player(course_id, lesson.id, "resume"))

    next_index = _find_next_unlocked(gated, -1)
    if next_index is not None:
        next_lesson, _completed, _locked = gated[next_index]
        return _log_decision(_lesson_player(course_id, next_lesson.id, "resume"))

    current_index = _resolve_current_index(gated)
    if current_index is None:
        return _log_decision(_curriculum(course_id, "course_completed"))
    return _log_decision(_curriculum(course_id, "locked"))


def decide_navigation(
    db: Session,
    enrollment_id: uuid.UUID,
    course_id: uuid.UUID,
    current_lesson_id: uuid.UUID | None,
    action: str,
    completion_state: str,
    lesson_state: str,
) -> dict[str, object]:
    """Backward-compatible wrapper for older internal callers."""
    result = student_journey_decision(
        db=db,
        enrollment_id=enrollment_id,
        course_id=course_id,
        current_lesson_id=current_lesson_id,
        action=action,
        completion_state=completion_state,
        lesson_state=lesson_state,
    )

    destination = result["destination"]
    next_action = {
        "lesson_player": "go_to_lesson",
        "course_curriculum": "go_to_curriculum",
        "dashboard": "go_to_dashboard",
    }.get(destination, "go_to_curriculum")

    return {
        "next_action": next_action,
        "lesson_id": result["lesson_id"],
        "reason": result["reason"],
    }
