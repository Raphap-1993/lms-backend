"""Pydantic schemas for course operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CourseCreate(BaseModel):
    """Payload for creating a course."""

    title: str
    description: str | None = None
    is_published: bool = False


class CourseRead(BaseModel):
    """Public representation of a course."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str | None = None
    is_published: bool
    created_at: datetime
    updated_at: datetime
