"""Pydantic schemas for enrollment operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class EnrollmentCreate(BaseModel):
    """Payload for creating an enrollment."""

    user_id: uuid.UUID
    course_id: uuid.UUID
    is_active: bool = True


class EnrollmentRead(BaseModel):
    """Public representation of an enrollment."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    course_id: uuid.UUID
    enrolled_at: datetime
    is_active: bool
