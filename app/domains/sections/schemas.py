"""Pydantic schemas for section operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SectionCreate(BaseModel):
    """Payload for creating a section."""

    course_id: uuid.UUID
    title: str
    order_index: int


class SectionRead(BaseModel):
    """Public representation of a section."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    order_index: int
    created_at: datetime
    updated_at: datetime | None
