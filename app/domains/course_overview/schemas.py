"""Pydantic schemas for course overview read model."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict


LessonType = Literal["video", "text", "quiz"]


class LessonOverviewRead(BaseModel):
    """Lesson data for course overview."""

    model_config = ConfigDict(from_attributes=True)

    lesson_id: uuid.UUID
    title: str
    lesson_type: LessonType
    order_index: int
    is_required: bool
    is_completed: bool
    is_locked: bool
    is_current: bool


class SectionOverviewRead(BaseModel):
    """Section data for course overview."""

    model_config = ConfigDict(from_attributes=True)

    section_id: uuid.UUID
    title: str
    order_index: int
    lessons: list[LessonOverviewRead]


class CourseOverviewRead(BaseModel):
    """Course overview response."""

    model_config = ConfigDict(from_attributes=True)

    course_id: uuid.UUID
    title: str
    progress_percent: int
    current_lesson_id: uuid.UUID | None
    sections: list[SectionOverviewRead]
