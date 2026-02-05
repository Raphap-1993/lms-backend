"""Pydantic schemas for progress operations."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class ProgressCreate(BaseModel):
    """Payload for creating progress for a lesson."""

    enrollment_id: uuid.UUID
    lesson_id: uuid.UUID
    score: int | None = None
    quiz_answers: dict[uuid.UUID, list[str]] | None = None
    manual_review: bool | None = None


class ProgressRead(BaseModel):
    """Public representation of progress."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    enrollment_id: uuid.UUID
    lesson_id: uuid.UUID
    is_completed: bool
    score: int | None
    completed_at: datetime | None
    created_at: datetime


LessonType = Literal["video", "text", "quiz"]


class LessonCompleteRequest(BaseModel):
    """Payload for completing a lesson."""

    enrollment_id: uuid.UUID
    lesson_id: uuid.UUID
    score: int | None = None
    quiz_answers: dict[uuid.UUID, list[str]] | None = None
    manual_review: bool | None = None


class LessonProgressRead(BaseModel):
    """Public representation of lesson completion result."""

    model_config = ConfigDict(from_attributes=True)

    enrollment_id: uuid.UUID
    lesson_id: uuid.UUID
    lesson_type: LessonType
    is_completed: bool
    score: int | None
    completed_at: datetime | None


class CourseProgressRead(BaseModel):
    """Public representation of course progress percentage."""

    model_config = ConfigDict(from_attributes=True)

    enrollment_id: uuid.UUID
    course_id: uuid.UUID
    total_required_lessons: int
    completed_required_lessons: int
    progress_percent: int
