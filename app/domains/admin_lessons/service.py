"""Admin services for lesson video attachment."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.admin_lessons.schemas import LessonVideoAttachRequest
from app.domains.lessons.models import Lesson


class LessonNotFoundError(Exception):
    """Raised when the lesson does not exist."""


class LessonNotVideoError(Exception):
    """Raised when the lesson type is not video."""


class InvalidVideoDataError(Exception):
    """Raised when the provided video data is invalid."""


def _validate_video_payload(payload: LessonVideoAttachRequest) -> None:
    if payload.provider != "cloudflare_stream":
        raise InvalidVideoDataError
    if not isinstance(payload.stream_id, str) or not payload.stream_id.strip():
        raise InvalidVideoDataError
    if not isinstance(payload.thumbnail_url, str) or not payload.thumbnail_url.strip():
        raise InvalidVideoDataError
    if not isinstance(payload.duration_seconds, int) or payload.duration_seconds <= 0:
        raise InvalidVideoDataError


def attach_video_to_lesson(
    db: Session,
    lesson_id: uuid.UUID,
    payload: LessonVideoAttachRequest,
) -> Lesson:
    """Attach a Cloudflare Stream video to a lesson."""
    lesson = db.scalars(select(Lesson).where(Lesson.id == lesson_id)).first()
    if lesson is None:
        raise LessonNotFoundError
    if lesson.lesson_type != "video":
        raise LessonNotVideoError

    _validate_video_payload(payload)

    preserved_content: dict[str, object] = {}
    if isinstance(lesson.content, dict):
        preserved_content = dict(lesson.content)
        # Draft embed_url is replaced by stream metadata once attachment is completed.
        preserved_content.pop("embed_url", None)
        description_html = preserved_content.get("description_html")
        if isinstance(description_html, str) and not description_html.strip():
            preserved_content.pop("description_html", None)

    lesson.content = {
        **preserved_content,
        "provider": payload.provider,
        "stream_id": payload.stream_id,
        "thumbnail_url": payload.thumbnail_url,
        "duration_seconds": payload.duration_seconds,
        "allow_resume": payload.allow_resume,
    }

    db.add(lesson)
    db.commit()
    db.refresh(lesson)
    return lesson
