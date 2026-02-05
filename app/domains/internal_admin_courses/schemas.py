"""Schemas for internal admin course management."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminCourseRead(BaseModel):
    """Internal representation of a course for admin CRUD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str | None = None
    is_published: bool
    sections_count: int = 0
    lessons_count: int = 0
    quizzes_count: int = 0
    is_publishable: bool = False
    created_at: datetime
    updated_at: datetime | None = None


class AdminCoursesRead(BaseModel):
    """Internal list response for admin courses."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    courses: list[AdminCourseRead]


class AdminCourseCreate(BaseModel):
    """Payload for admin-created courses."""

    title: str
    description: str | None = None
    is_published: bool = False


class AdminCourseUpdate(BaseModel):
    """Payload for admin updates on courses."""

    title: str | None = None
    description: str | None = None
    is_published: bool | None = None
