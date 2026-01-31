"""Pydantic schemas for instructor lesson workflow."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict


LessonType = Literal["video", "text", "quiz"]


class InstructorLessonRead(BaseModel):
    """Instructor-facing lesson state."""

    model_config = ConfigDict(from_attributes=True)

    lesson_id: uuid.UUID
    title: str
    lesson_type: LessonType
    has_video: bool
    is_ready: bool
    missing_requirements: list[str]
    status: Literal["draft", "ready"]


class LessonReadyRead(BaseModel):
    """Result of marking a lesson as ready."""

    model_config = ConfigDict(from_attributes=True)

    lesson_id: uuid.UUID
    status: Literal["draft", "ready"]
    is_ready: bool
    missing_requirements: list[str]
