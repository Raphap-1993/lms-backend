"""Schemas for internal admin lesson management."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, model_validator

from app.domains.lessons.schemas import LessonCreate, LessonType


class AdminLessonRead(BaseModel):
    """Internal representation of a lesson for admin CRUD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    section_id: uuid.UUID
    title: str
    lesson_type: LessonType
    content: dict[str, Any]
    order_index: int
    is_required: bool
    created_at: datetime
    updated_at: datetime | None = None


class AdminLessonsRead(BaseModel):
    """Internal list response for admin lessons."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    section_id: uuid.UUID | None = None
    course_id: uuid.UUID | None = None
    lesson_type: LessonType | None = None
    lessons: list[AdminLessonRead]


class AdminLessonCreate(BaseModel):
    """Payload for admin-created lessons."""

    section_id: uuid.UUID
    title: str
    lesson_type: LessonType
    content: dict[str, Any]
    order_index: int | None = None
    is_required: bool = True

    @model_validator(mode="after")
    def validate_payload(self) -> "AdminLessonCreate":
        LessonCreate.model_validate(
            {
                "section_id": self.section_id,
                "title": self.title,
                "lesson_type": self.lesson_type,
                "content": self.content,
                "order_index": self.order_index if self.order_index is not None else 1,
                "is_required": self.is_required,
            }
        )
        return self


class AdminLessonUpdate(BaseModel):
    """Payload for admin updates on lessons."""

    title: str | None = None
    content: dict[str, Any] | None = None
    order_index: int | None = None
    is_required: bool | None = None
