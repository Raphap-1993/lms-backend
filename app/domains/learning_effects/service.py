"""Learning events effects engine.

Consumes validated learning events and applies idempotent side-effects.
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.feature_flags import video_auto_completion_enabled
from app.core.observability import get_correlation_id, log_structured
from app.domains.learning_events.models import LearningEvent
from app.domains.progress import service as progress_service
from app.domains.progress.models import Progress

VIDEO_PROGRESS_THRESHOLD_PERCENT = 90
SUPPORTED_EVENT_TYPES = {"video_progress", "video_completed", "quiz_submitted", "lesson_completed"}


class UnsupportedEventError(Exception):
    """Raised when event type is not supported for effects."""


class InvalidPayloadError(Exception):
    """Raised when payload is missing required fields for effects."""


def _should_complete_video(payload: dict[str, Any] | None) -> bool:
    if not video_auto_completion_enabled():
        return False
    if payload is None:
        return False
    position = payload.get("position_seconds")
    if not isinstance(position, int) or position < 0:
        raise InvalidPayloadError
    duration = payload.get("duration_seconds")
    if duration is None:
        return False
    if not isinstance(duration, int) or duration <= 0:
        raise InvalidPayloadError

    percent = int((position / duration) * 100)
    return percent >= VIDEO_PROGRESS_THRESHOLD_PERCENT


def _score_from_payload(payload: dict[str, Any] | None) -> int | None:
    if payload is None:
        raise InvalidPayloadError
    score = payload.get("score")
    if score is None:
        return None
    if not isinstance(score, int):
        raise InvalidPayloadError
    return score


def _progress_exists(
    db: Session,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
) -> bool:
    stmt = (
        select(Progress.id)
        .where(Progress.enrollment_id == enrollment_id)
        .where(Progress.lesson_id == lesson_id)
        .limit(1)
    )
    return db.execute(stmt).first() is not None


def apply_learning_event(db: Session, event_in: LearningEvent) -> dict[str, Any]:
    """Apply side-effects for a persisted learning event (idempotent)."""
    if event_in.event_type not in SUPPORTED_EVENT_TYPES:
        raise UnsupportedEventError

    completion_payload = None
    applied = False

    if event_in.event_type == "video_progress":
        if _should_complete_video(event_in.payload):
            if _progress_exists(db, event_in.enrollment_id, event_in.lesson_id):
                applied = False
            else:
                completion_payload = progress_service.complete_lesson(
                    db,
                    event_in.enrollment_id,
                    event_in.lesson_id,
                )
                applied = True
    elif event_in.event_type == "video_completed":
        if _progress_exists(db, event_in.enrollment_id, event_in.lesson_id):
            applied = False
        else:
            completion_payload = progress_service.complete_lesson(
                db,
                event_in.enrollment_id,
                event_in.lesson_id,
            )
            applied = True
    elif event_in.event_type == "lesson_completed":
        if _progress_exists(db, event_in.enrollment_id, event_in.lesson_id):
            applied = False
        else:
            completion_payload = progress_service.complete_lesson(
                db,
                event_in.enrollment_id,
                event_in.lesson_id,
            )
            applied = True
    elif event_in.event_type == "quiz_submitted":
        score = _score_from_payload(event_in.payload)
        if score is None:
            applied = False
        elif _progress_exists(db, event_in.enrollment_id, event_in.lesson_id):
            applied = False
        else:
            completion_payload = progress_service.complete_lesson(
                db,
                event_in.enrollment_id,
                event_in.lesson_id,
                score=score,
            )
            applied = True
    progress_summary = progress_service.calculate_course_progress(db, event_in.enrollment_id)

    result = {
        "applied": applied,
        "completion": completion_payload,
        "progress_summary": progress_summary,
    }
    log_structured(
        "info",
        "learning_effects",
        correlation_id=get_correlation_id(),
        event_id=str(event_in.id) if event_in.id else None,
        event_type=event_in.event_type,
        applied=applied,
    )
    return result
