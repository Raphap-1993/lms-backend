"""Learning events capture services."""

import hashlib
import json
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.feature_flags import learning_events_effects_enabled
from app.core.observability import emit_audit_log, get_correlation_id, log_structured
from app.domains.enrollments.models import Enrollment
from app.domains.learning_effects import service as effects_service
from app.domains.learning_events.models import LearningEvent
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section
from app.domains.users.models import User
from app.domains.learning_events.schemas import EventType, LearningEventCreate


class UserNotFoundError(Exception):
    """Raised when the user does not exist."""


class EnrollmentNotFoundError(Exception):
    """Raised when the enrollment does not exist."""


class EnrollmentNotActiveError(Exception):
    """Raised when the enrollment is inactive."""


class EnrollmentUserMismatchError(Exception):
    """Raised when enrollment does not belong to the user."""


class LessonNotFoundError(Exception):
    """Raised when the lesson does not exist."""


class LessonNotInCourseError(Exception):
    """Raised when the lesson does not belong to the enrollment course."""


class InvalidEventTypeError(Exception):
    """Raised when event_type is invalid."""


class InvalidPayloadError(Exception):
    """Raised when payload validation fails."""


def _get_user(db: Session, user_id: uuid.UUID) -> User | None:
    return db.scalars(select(User).where(User.id == user_id)).first()


def _get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    return db.scalars(select(Enrollment).where(Enrollment.id == enrollment_id)).first()


def _get_lesson(db: Session, lesson_id: uuid.UUID) -> Lesson | None:
    return db.scalars(select(Lesson).where(Lesson.id == lesson_id)).first()


def _get_section(db: Session, section_id: uuid.UUID) -> Section | None:
    return db.scalars(select(Section).where(Section.id == section_id)).first()


def _get_event_by_hash(db: Session, event_hash: str) -> LearningEvent | None:
    stmt = select(LearningEvent).where(LearningEvent.event_hash == event_hash)
    return db.scalars(stmt).first()


def _validate_event_type(event_type: str) -> None:
    allowed = set(EventType.__args__)
    if event_type not in allowed:
        raise InvalidEventTypeError


def _validate_payload(event_type: str, payload: dict[str, Any] | None) -> None:
    if payload is None:
        if event_type in {"video_progress", "quiz_submitted"}:
            raise InvalidPayloadError
        return

    if not isinstance(payload, dict):
        raise InvalidPayloadError

    if event_type == "video_progress":
        position = payload.get("position_seconds")
        if not isinstance(position, int) or position < 0:
            raise InvalidPayloadError
        duration = payload.get("duration_seconds")
        if duration is not None and (not isinstance(duration, int) or duration <= 0):
            raise InvalidPayloadError
    elif event_type == "quiz_submitted":
        score = payload.get("score")
        answers = payload.get("answers")
        if score is None and answers is None:
            raise InvalidPayloadError
        if score is not None and (not isinstance(score, int) or score < 0 or score > 100):
            raise InvalidPayloadError
        if answers is not None:
            _validate_quiz_answers(answers)
    elif event_type == "lesson_resumed":
        position = payload.get("position_seconds")
        if position is not None and (not isinstance(position, int) or position < 0):
            raise InvalidPayloadError


def _normalize_answer_values(raw_answers: object) -> list[str]:
    if isinstance(raw_answers, str):
        if not raw_answers.strip():
            raise InvalidPayloadError
        return [raw_answers]
    if isinstance(raw_answers, list) and raw_answers:
        normalized: list[str] = []
        for option in raw_answers:
            if not isinstance(option, str) or not option.strip():
                raise InvalidPayloadError
            normalized.append(option)
        return normalized
    raise InvalidPayloadError


def _validate_quiz_answers(answers: object) -> None:
    if isinstance(answers, dict):
        if not answers:
            raise InvalidPayloadError
        for key, value in answers.items():
            if not isinstance(key, str) or not key.strip():
                raise InvalidPayloadError
            _normalize_answer_values(value)
        return
    if isinstance(answers, list):
        if not answers:
            raise InvalidPayloadError
        for entry in answers:
            if not isinstance(entry, dict):
                raise InvalidPayloadError
            question_id = entry.get("question_id") or entry.get("id")
            if not isinstance(question_id, str) or not question_id.strip():
                raise InvalidPayloadError
            _normalize_answer_values(entry.get("answers") or entry.get("answer"))
        return
    raise InvalidPayloadError


def _event_hash(event_in: LearningEventCreate) -> str:
    payload = event_in.payload if event_in.payload is not None else None
    base = {
        "event_type": event_in.event_type,
        "user_id": str(event_in.user_id),
        "enrollment_id": str(event_in.enrollment_id),
        "lesson_id": str(event_in.lesson_id),
        "occurred_at": event_in.occurred_at.isoformat(),
        "payload": payload,
    }
    data = json.dumps(base, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def capture_event(db: Session, event_in: LearningEventCreate) -> dict[str, object]:
    """Validate and capture a learning event (idempotent)."""
    _validate_event_type(event_in.event_type)
    _validate_payload(event_in.event_type, event_in.payload)

    user = _get_user(db, event_in.user_id)
    if user is None:
        raise UserNotFoundError

    enrollment = _get_enrollment(db, event_in.enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError
    if not enrollment.is_active:
        raise EnrollmentNotActiveError
    if enrollment.user_id != event_in.user_id:
        raise EnrollmentUserMismatchError

    lesson = _get_lesson(db, event_in.lesson_id)
    if lesson is None:
        raise LessonNotFoundError

    section = _get_section(db, lesson.section_id)
    if section is None or section.course_id != enrollment.course_id:
        raise LessonNotInCourseError

    event_hash = _event_hash(event_in)
    correlation_id = get_correlation_id()
    event = LearningEvent(
        event_type=event_in.event_type,
        user_id=event_in.user_id,
        enrollment_id=event_in.enrollment_id,
        course_id=enrollment.course_id,
        lesson_id=event_in.lesson_id,
        occurred_at=event_in.occurred_at,
        payload=event_in.payload,
        event_hash=event_hash,
        correlation_id=correlation_id,
    )

    db.add(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = _get_event_by_hash(db, event_hash)
        if existing is not None:
            return {"event_id": existing.id, "accepted": True}
        raise
    db.refresh(event)

    emit_audit_log(
        event_type=event_in.event_type,
        entity_id=event.id,
        correlation_id=correlation_id,
        lesson_id=str(event_in.lesson_id),
        enrollment_id=str(event_in.enrollment_id),
    )
    if event.event_type in effects_service.SUPPORTED_EVENT_TYPES:
        if learning_events_effects_enabled():
            effects_service.apply_learning_event(db, event)
        else:
            log_structured(
                "info",
                "learning_effects_skipped",
                correlation_id=correlation_id,
                event_id=str(event.id),
                event_type=event.event_type,
            )
    return {"event_id": event.id, "accepted": True}
