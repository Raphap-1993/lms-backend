"""Lesson player read model services."""

from dataclasses import dataclass
from datetime import datetime
import uuid

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.error_taxonomy import ENROLLMENT_INACTIVE, LESSON_LOCKED
from app.core.observability import get_correlation_id, log_structured
from app.domains.enrollments.models import Enrollment
from app.domains.lessons import service as lessons_service
from app.domains.lessons.models import Lesson
from app.domains.lesson_player.ui import map_player_state_to_ui
from app.domains.progress.models import Progress
from app.domains.sections.models import Section

HLS_URL_TEMPLATE = "https://videodelivery.net/{stream_id}/manifest/video.m3u8"
DASH_URL_TEMPLATE = "https://videodelivery.net/{stream_id}/manifest/video.mpd"
VIDEO_COMPLETION_THRESHOLD_PERCENT = 90


class EnrollmentNotFoundError(Exception):
    """Raised when the enrollment does not exist."""


class LessonNotInCourseError(Exception):
    """Raised when the lesson does not belong to the enrollment course."""


class InvalidVideoContentError(Exception):
    """Raised when video lesson content is missing playback fields."""


class InvalidTextContentError(Exception):
    """Raised when text lesson content is missing body."""


class InvalidQuizContentError(Exception):
    """Raised when quiz lesson content is invalid."""


@dataclass(frozen=True)
class _LessonGateItem:
    id: uuid.UUID
    section_id: uuid.UUID
    title: str
    lesson_type: str
    is_required: bool
    updated_at: datetime | None


def _get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    stmt = select(Enrollment).where(Enrollment.id == enrollment_id)
    return db.scalars(stmt).first()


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


def _player_state(is_completed: bool, is_locked: bool, has_error: bool) -> str:
    if has_error:
        return "error"
    if is_locked:
        return "blocked"
    if is_completed:
        return "completed"
    return "ready"


def _gating_payload(is_locked: bool, enrollment_inactive: bool) -> tuple[str | None, str | None]:
    if enrollment_inactive:
        return "enrollment_inactive", "Enrollment is inactive"
    if is_locked:
        return "previous_incomplete", "Complete previous lessons to unlock"
    return None, None


def _finalize_actions(
    base_actions: dict[str, bool],
    player_state: str,
    error_payload: dict[str, object] | None,
) -> dict[str, bool]:
    actions = {
        "can_play": bool(base_actions.get("can_play")),
        "can_resume": bool(base_actions.get("can_resume")),
        "can_seek": bool(base_actions.get("can_seek")),
        "can_mark_complete": bool(base_actions.get("can_mark_complete")),
        "can_submit_quiz": bool(base_actions.get("can_submit_quiz")),
    }
    can_retry = False
    if player_state == "blocked":
        for key in actions:
            actions[key] = False
    elif player_state == "error":
        for key in actions:
            actions[key] = False
        can_retry = bool(error_payload and error_payload.get("retryable"))

    actions["can_retry"] = can_retry
    return actions


def _derive_state_machine(
    *,
    is_locked: bool,
    is_completed: bool,
    is_current: bool,
    enrollment_inactive: bool,
    error_payload: dict[str, object] | None,
    base_actions: dict[str, bool],
) -> dict[str, object]:
    """Derive UX state machine outputs from gating/completion/error signals."""
    is_locked_effective = bool(is_locked) or enrollment_inactive
    gating_reason, gating_message = _gating_payload(is_locked, enrollment_inactive)
    lesson_state = _lesson_state(is_completed, is_locked_effective)
    completion_state = _completion_state(is_completed, is_current)
    player_state = _player_state(is_completed, is_locked_effective, error_payload is not None)
    allowed_actions = _finalize_actions(base_actions, player_state, error_payload)

    if is_locked_effective and gating_reason is None:
        gating_reason = "unknown"
        gating_message = "Lesson is locked"

    if enrollment_inactive:
        log_structured(
            "info",
            "lesson_player_blocked",
            error_code=ENROLLMENT_INACTIVE,
            correlation_id=get_correlation_id(),
        )
    elif is_locked_effective:
        log_structured(
            "info",
            "lesson_player_blocked",
            error_code=LESSON_LOCKED,
            correlation_id=get_correlation_id(),
        )

    return {
        "lesson_state": lesson_state,
        "player_state": player_state,
        "completion_state": completion_state,
        "allowed_actions": allowed_actions,
        "gating": {
            "is_locked": is_locked_effective,
            "reason": gating_reason,
            "message": gating_message,
        },
    }


def _build_error_payload(code: str, message: str, retryable: bool) -> dict[str, object]:
    log_structured(
        "warning",
        "lesson_player_error",
        error_code=code,
        correlation_id=get_correlation_id(),
        detail=message,
    )
    return {
        "code": code,
        "message": message,
        "retryable": retryable,
    }


def _normalize_optional_str(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    normalized = value.strip()
    return normalized or None


def _build_video_playback(content: dict) -> tuple[dict[str, object], int]:
    provider = content.get("provider")
    stream_id = content.get("stream_id")
    thumbnail_url = content.get("thumbnail_url")
    duration_seconds = content.get("duration_seconds")
    allow_resume = content.get("allow_resume")
    download_url = _normalize_optional_str(content.get("download_url"))
    download_label = _normalize_optional_str(content.get("download_label"))

    if provider != "cloudflare_stream":
        raise InvalidVideoContentError
    if not isinstance(stream_id, str) or not stream_id:
        raise InvalidVideoContentError
    if not isinstance(thumbnail_url, str) or not thumbnail_url:
        raise InvalidVideoContentError
    if not isinstance(duration_seconds, int) or duration_seconds <= 0:
        raise InvalidVideoContentError
    if allow_resume is not None and not isinstance(allow_resume, bool):
        raise InvalidVideoContentError

    resume_enabled = bool(allow_resume) if allow_resume is not None else False
    if download_url is None:
        download_label = None

    return (
        {
            "provider": provider,
            "stream_id": stream_id,
            "playback": {
                "hls_url": HLS_URL_TEMPLATE.format(stream_id=stream_id),
                "dash_url": DASH_URL_TEMPLATE.format(stream_id=stream_id),
            },
            "poster_url": thumbnail_url,
            "download_url": download_url,
            "download_label": download_label,
            "autoplay_allowed": False,
            "resume": {
                "enabled": resume_enabled,
                "start_position_seconds": 0,
            },
            "completion_trigger": {
                "type": "percent",
                "threshold_percent": VIDEO_COMPLETION_THRESHOLD_PERCENT,
            },
            "drm": None,
            "analytics": None,
        },
        duration_seconds,
    )


def _build_text_payload(content: dict) -> dict[str, object]:
    body = content.get("body")
    if not isinstance(body, str) or not body.strip():
        raise InvalidTextContentError
    return {"body": body}


def _parse_question_id(raw_id: object) -> uuid.UUID:
    if isinstance(raw_id, uuid.UUID):
        return raw_id
    try:
        return uuid.UUID(str(raw_id))
    except (ValueError, TypeError) as exc:
        raise InvalidQuizContentError from exc


def _build_quiz_payload(content: dict) -> dict[str, object]:
    questions = content.get("questions")
    passing_score = content.get("passing_score")
    time_limit_seconds = content.get("time_limit_seconds")

    if not isinstance(passing_score, int) or passing_score < 0 or passing_score > 100:
        raise InvalidQuizContentError
    if not isinstance(questions, list) or not questions:
        raise InvalidQuizContentError
    if time_limit_seconds is not None:
        if not isinstance(time_limit_seconds, int) or time_limit_seconds <= 0:
            raise InvalidQuizContentError

    sanitized_questions: list[dict[str, object]] = []
    for question in questions:
        if not isinstance(question, dict):
            raise InvalidQuizContentError
        question_type = question.get("type")
        if question_type != "multiple_choice":
            raise InvalidQuizContentError

        question_text = question.get("question")
        options = question.get("options")
        if not isinstance(question_text, str) or not question_text.strip():
            raise InvalidQuizContentError
        if not isinstance(options, list) or not options:
            raise InvalidQuizContentError
        if any(not isinstance(option, str) or not option.strip() for option in options):
            raise InvalidQuizContentError

        allow_multiple = question.get("allow_multiple")
        if allow_multiple is not None and not isinstance(allow_multiple, bool):
            raise InvalidQuizContentError

        sanitized_questions.append(
            {
                "id": _parse_question_id(question.get("id")),
                "type": "multiple_choice",
                "question": question_text,
                "options": options,
                "allow_multiple": allow_multiple,
            }
        )

    return {
        "passing_score": passing_score,
        "questions": sanitized_questions,
        "time_limit_seconds": time_limit_seconds,
    }


def get_lesson_player(
    db: Session,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
) -> dict[str, object]:
    """Return lesson player data for an enrollment."""
    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError

    enrollment_inactive = not enrollment.is_active

    target_content_expr = sa.case(
        (Lesson.id == lesson_id, Lesson.content),
        else_=sa.null(),
    ).label("target_content")

    stmt = (
        select(
            Lesson.id.label("lesson_id"),
            Lesson.section_id.label("section_id"),
            Lesson.title.label("lesson_title"),
            Lesson.lesson_type.label("lesson_type"),
            Lesson.is_required.label("is_required"),
            Lesson.updated_at.label("lesson_updated_at"),
            Progress.is_completed.label("is_completed"),
            target_content_expr,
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
        .where(Section.course_id == enrollment.course_id)
        .order_by(Section.order_index, Lesson.order_index)
    )

    rows = db.execute(stmt).all()
    if not rows:
        raise LessonNotInCourseError

    lesson_rows: list[tuple[_LessonGateItem, bool | None]] = []
    target_content: dict | None = None
    for row in rows:
        lesson_rows.append(
            (
                _LessonGateItem(
                    id=row.lesson_id,
                    section_id=row.section_id,
                    title=row.lesson_title,
                    lesson_type=row.lesson_type,
                    is_required=bool(row.is_required),
                    updated_at=row.lesson_updated_at,
                ),
                row.is_completed,
            )
        )
        if row.lesson_id == lesson_id and isinstance(row.target_content, dict):
            target_content = row.target_content

    gated = lessons_service._compute_gating_sequence(lesson_rows)

    current_lesson_id: uuid.UUID | None = None
    for lesson, is_completed, is_locked in gated:
        if lesson.is_required and not is_completed and not is_locked:
            current_lesson_id = lesson.id
            break

    target_index: int | None = None
    for index, (lesson, _is_completed, _is_locked) in enumerate(gated):
        if lesson.id == lesson_id:
            target_index = index
            break

    if target_index is None:
        raise LessonNotInCourseError

    lesson, is_completed, is_locked = gated[target_index]
    is_current = lesson.id == current_lesson_id
    is_locked_effective = bool(is_locked) or enrollment_inactive
    progress_percent = 100 if is_completed else 0

    next_hint = None
    if target_index + 1 < len(gated):
        next_lesson, _next_completed, next_locked = gated[target_index + 1]
        next_hint = {
            "lesson_id": next_lesson.id,
            "title": next_lesson.title,
            "is_locked": bool(next_locked),
        }

    error_payload = None

    video_payload = None
    text_payload = None
    quiz_payload = None
    duration_seconds = None

    base_actions = {
        "can_play": False,
        "can_resume": False,
        "can_seek": False,
        "can_mark_complete": False,
        "can_submit_quiz": False,
    }
    lesson_content = target_content if isinstance(target_content, dict) else None

    if not is_locked_effective:
        if lesson.lesson_type == "video":
            if lesson_content is None:
                error_payload = _build_error_payload(
                    "VIDEO_UNAVAILABLE",
                    "Video content is unavailable",
                    False,
                )
            else:
                try:
                    video_payload, duration_seconds = _build_video_playback(lesson_content)
                    base_actions["can_play"] = True
                    base_actions["can_seek"] = True
                    base_actions["can_mark_complete"] = not is_completed
                    base_actions["can_resume"] = bool(video_payload["resume"]["enabled"])
                except InvalidVideoContentError:
                    error_payload = _build_error_payload(
                        "VIDEO_UNAVAILABLE",
                        "Video content is unavailable",
                        False,
                    )
        elif lesson.lesson_type == "text":
            if lesson_content is None:
                error_payload = _build_error_payload(
                    "CONTENT_NOT_FOUND",
                    "Text content is unavailable",
                    False,
                )
            else:
                try:
                    text_payload = _build_text_payload(lesson_content)
                    base_actions["can_mark_complete"] = not is_completed
                except InvalidTextContentError:
                    error_payload = _build_error_payload(
                        "CONTENT_NOT_FOUND",
                        "Text content is unavailable",
                        False,
                    )
        elif lesson.lesson_type == "quiz":
            if lesson_content is None:
                error_payload = _build_error_payload(
                    "QUIZ_INVALID",
                    "Quiz content is unavailable",
                    False,
                )
            else:
                try:
                    quiz_payload = _build_quiz_payload(lesson_content)
                    base_actions["can_submit_quiz"] = not is_completed
                except InvalidQuizContentError:
                    error_payload = _build_error_payload(
                        "QUIZ_INVALID",
                        "Quiz content is unavailable",
                        False,
                    )

    state_payload = _derive_state_machine(
        is_locked=is_locked,
        is_completed=is_completed,
        is_current=is_current,
        enrollment_inactive=enrollment_inactive,
        error_payload=error_payload,
        base_actions=base_actions,
    )

    payload = {
        "contract_version": "v1",
        "lesson_id": lesson.id,
        "course_id": enrollment.course_id,
        "section_id": lesson.section_id,
        "title": lesson.title,
        "lesson_type": lesson.lesson_type,
        "duration_seconds": duration_seconds,
        "lesson_state": state_payload["lesson_state"],
        "player_state": state_payload["player_state"],
        "completion_state": state_payload["completion_state"],
        "progress_percent": progress_percent,
        "gating": state_payload["gating"],
        "allowed_actions": state_payload["allowed_actions"],
        "next_hint": next_hint,
        "timestamps": {
            "updated_at": lesson.updated_at,
        },
        "video": video_payload,
        "text": text_payload,
        "quiz": quiz_payload,
        "error": error_payload,
    }

    payload["ui_state"] = map_player_state_to_ui(payload)
    return payload
