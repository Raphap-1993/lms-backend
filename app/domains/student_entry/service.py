"""Student entry read model service."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.course_curriculum import service as curriculum_service
from app.domains.dashboard import service as dashboard_service
from app.domains.enrollments.models import Enrollment
from app.domains.navigation_read import service as navigation_service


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


def _empty_summary() -> dict[str, int]:
    return {
        "total_courses": 0,
        "completed_courses": 0,
        "in_progress_courses": 0,
    }


def get_student_entry(
    db: Session,
    course_id: uuid.UUID,
) -> dict[str, object]:
    """Build the student entry UX payload."""
    navigation = navigation_service.decide_navigation(
        db=db,
        event="course_opened",
        course_id=course_id,
        lesson_id=None,
    )

    enrollment = _get_latest_active_enrollment(db, course_id)
    summary = _empty_summary()
    progress_percent = 0
    lesson_payload = None

    if enrollment is not None:
        dashboard = dashboard_service.build_dashboard(db, enrollment.user_id)
        summary = dashboard.get("summary", summary)

        try:
            curriculum = curriculum_service.get_course_curriculum(
                db,
                course_id,
                enrollment.id,
            )
        except Exception:
            curriculum = None

        if curriculum is not None:
            course = curriculum.get("course") or {}
            progress_percent = int(course.get("progress_percent") or 0)

            lesson_id = navigation.get("lesson_id")
            if navigation.get("destination") == "lesson_player" and lesson_id is not None:
                for section in curriculum.get("sections", []):
                    for lesson in section.get("lessons", []):
                        if lesson.get("id") == lesson_id:
                            if not lesson.get("is_locked", True):
                                lesson_payload = {
                                    "lesson_id": lesson_id,
                                    "title": lesson.get("title") or "",
                                }
                            break

    return {
        "contract_version": "v1",
        "course_id": course_id,
        "dashboard_summary": summary,
        "progress_percent": progress_percent,
        "destination": navigation.get("destination"),
        "reason": navigation.get("reason"),
        "lesson": lesson_payload,
    }
