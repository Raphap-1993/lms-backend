"""Pydantic schemas for course curriculum read model."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict

LessonType = Literal["video", "text", "quiz"]
LessonState = Literal["locked", "unlocked", "completed"]
CompletionState = Literal["not_started", "in_progress", "completed"]
LessonPrimaryAction = Literal["none", "start", "resume"]
CourseState = Literal["not_started", "in_progress", "completed"]


class CurriculumCourseRead(BaseModel):
    """Course summary for curriculum."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    progress_percent: int
    state: CourseState


class CurriculumLessonRead(BaseModel):
    """Lesson entry for curriculum."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    lesson_type: LessonType
    lesson_state: LessonState
    completion_state: CompletionState
    is_locked: bool
    primary_action: LessonPrimaryAction
    duration_seconds: int | None = None


class CurriculumSectionRead(BaseModel):
    """Section entry for curriculum."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    order_index: int
    lessons: list[CurriculumLessonRead]


class CurriculumNextLessonRead(BaseModel):
    """Next lesson hint for curriculum."""

    lesson_id: uuid.UUID
    title: str
    is_locked: bool


class CourseCurriculumRead(BaseModel):
    """Course curriculum response."""

    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["v1"] = "v1"
    course: CurriculumCourseRead
    sections: list[CurriculumSectionRead]
    next_lesson: CurriculumNextLessonRead | None = None
