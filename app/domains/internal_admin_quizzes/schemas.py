"""Schemas for internal admin quiz management."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, model_validator

from app.domains.lessons.schemas import LessonCreate


class AdminQuizRead(BaseModel):
    """Internal representation of a quiz for admin CRUD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    section_id: uuid.UUID
    title: str
    content: dict[str, Any]
    order_index: int
    is_required: bool
    created_at: datetime
    updated_at: datetime | None = None


class AdminQuizzesRead(BaseModel):
    """Internal list response for admin quizzes."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    section_id: uuid.UUID | None = None
    course_id: uuid.UUID | None = None
    quizzes: list[AdminQuizRead]


class AdminQuizCreate(BaseModel):
    """Payload for admin-created quizzes."""

    section_id: uuid.UUID
    title: str
    content: dict[str, Any]
    order_index: int | None = None
    is_required: bool = True

    @model_validator(mode="after")
    def validate_payload(self) -> "AdminQuizCreate":
        LessonCreate.model_validate(
            {
                "section_id": self.section_id,
                "title": self.title,
                "lesson_type": "quiz",
                "content": self.content,
                "order_index": self.order_index if self.order_index is not None else 1,
                "is_required": self.is_required,
            }
        )
        return self


class AdminQuizUpdate(BaseModel):
    """Payload for admin updates on quizzes."""

    title: str | None = None
    content: dict[str, Any] | None = None
    order_index: int | None = None
    is_required: bool | None = None
