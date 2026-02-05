"""Pydantic schemas for lesson operations."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, model_validator

LessonType = Literal["video", "text", "quiz"]


class LessonCreate(BaseModel):
    """Payload for creating a lesson."""

    section_id: uuid.UUID
    title: str
    lesson_type: LessonType
    content: dict[str, Any]
    order_index: int
    is_required: bool = True

    @model_validator(mode="after")
    def validate_content(self) -> "LessonCreate":
        if not isinstance(self.content, dict):
            raise ValueError("content must be an object")

        if self.lesson_type == "video":
            _validate_video_content(self.content)
        elif self.lesson_type == "text":
            _validate_text_content(self.content)
        elif self.lesson_type == "quiz":
            _validate_quiz_content(self.content)
        return self


class LessonRead(BaseModel):
    """Public representation of a lesson."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    section_id: uuid.UUID
    title: str
    lesson_type: LessonType
    content: dict[str, Any]
    order_index: int
    is_required: bool
    created_at: datetime
    updated_at: datetime | None


class LessonWithGatingRead(BaseModel):
    """Lesson representation with gating status."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    lesson_type: LessonType
    order_index: int
    is_required: bool
    is_completed: bool
    is_locked: bool


def _require_non_empty_str(value: Any, field_name: str) -> None:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field_name} must be a non-empty string")


def _validate_optional_description_html(content: dict[str, Any]) -> None:
    description_html = content.get("description_html")
    if description_html is None:
        return
    if not isinstance(description_html, str):
        raise ValueError("description_html must be a string")


def _validate_video_content(content: dict[str, Any]) -> None:
    _validate_optional_description_html(content)

    # Legacy draft shape kept for backward compatibility.
    if "provider" not in content and "stream_id" not in content:
        if "embed_url" not in content:
            raise ValueError("video content must include embed_url")
        _require_non_empty_str(content.get("embed_url"), "embed_url")
        return

    # Attached Cloudflare Stream shape used by production playback.
    provider = content.get("provider")
    if provider != "cloudflare_stream":
        raise ValueError("video provider must be cloudflare_stream")

    _require_non_empty_str(content.get("stream_id"), "stream_id")
    _require_non_empty_str(content.get("thumbnail_url"), "thumbnail_url")

    duration_seconds = content.get("duration_seconds")
    if not isinstance(duration_seconds, int) or duration_seconds <= 0:
        raise ValueError("duration_seconds must be a positive integer")

    allow_resume = content.get("allow_resume")
    if allow_resume is not None and not isinstance(allow_resume, bool):
        raise ValueError("allow_resume must be a boolean")


def _validate_text_content(content: dict[str, Any]) -> None:
    if "body" not in content:
        raise ValueError("text content must include body")
    _require_non_empty_str(content.get("body"), "body")


def _validate_quiz_content(content: dict[str, Any]) -> None:
    questions = content.get("questions")
    passing_score = content.get("passing_score")
    time_limit_seconds = content.get("time_limit_seconds")

    if not isinstance(questions, list) or not questions:
        raise ValueError("quiz content must include questions")
    if not isinstance(passing_score, int):
        raise ValueError("quiz content must include passing_score as int")
    if passing_score < 0 or passing_score > 100:
        raise ValueError("passing_score must be between 0 and 100")
    if time_limit_seconds is not None:
        if not isinstance(time_limit_seconds, int) or time_limit_seconds <= 0:
            raise ValueError("time_limit_seconds must be a positive integer")

    for idx, question in enumerate(questions):
        if not isinstance(question, dict):
            raise ValueError("each question must be an object")
        if "id" not in question:
            raise ValueError("each question must include id")
        question_id = question.get("id")
        if not isinstance(question_id, uuid.UUID):
            try:
                uuid.UUID(str(question_id))
            except (ValueError, TypeError) as exc:
                raise ValueError("question id must be a valid UUID") from exc
        if question.get("type") != "multiple_choice":
            raise ValueError("question type must be multiple_choice")
        _require_non_empty_str(question.get("question"), "question")

        options = question.get("options")
        if not isinstance(options, list) or not options:
            raise ValueError("question options must be a non-empty list")
        for option in options:
            _require_non_empty_str(option, "option")

        allow_multiple = question.get("allow_multiple")
        if allow_multiple is not None and not isinstance(allow_multiple, bool):
            raise ValueError("allow_multiple must be a boolean")

        correct_answer = question.get("correct_answer")
        if isinstance(correct_answer, str):
            _require_non_empty_str(correct_answer, "correct_answer")
            if correct_answer not in options:
                raise ValueError("correct_answer must be one of the options")
            continue

        if isinstance(correct_answer, list):
            if len(correct_answer) == 0:
                raise ValueError("correct_answer list must include at least one option")
            if allow_multiple is False and len(correct_answer) > 1:
                raise ValueError("correct_answer list supports one option when allow_multiple is false")
            for answer in correct_answer:
                _require_non_empty_str(answer, "correct_answer")
                if answer not in options:
                    raise ValueError("correct_answer must contain only valid options")
            continue

        raise ValueError("correct_answer must be a string or a list of strings")
