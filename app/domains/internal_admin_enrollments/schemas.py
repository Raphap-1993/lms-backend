"""Schemas for internal admin enrollment management."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminEnrollmentRead(BaseModel):
    """Internal representation of an enrollment for admin CORD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    course_id: uuid.UUID
    enrolled_at: datetime
    is_active: bool
    user_email: str | None = None
    course_title: str | None = None


class AdminEnrollmentsRead(BaseModel):
    """Internal list response for admin enrollments."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    user_id: uuid.UUID | None = None
    course_id: uuid.UUID | None = None
    is_active: bool | None = None
    enrollments: list[AdminEnrollmentRead]


class AdminEnrollmentCreate(BaseModel):
    """Payload for admin-created enrollments."""

    user_id: uuid.UUID
    course_id: uuid.UUID
    is_active: bool = True


class AdminEnrollmentUpdate(BaseModel):
    """Payload for admin updates on enrollments."""

    is_active: bool | None = None

