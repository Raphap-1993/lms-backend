"""Schemas for internal admin course instructor assignment."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminCourseInstructorRead(BaseModel):
    """Internal representation of an instructor assignment for a course."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    course_id: uuid.UUID
    instructor_id: uuid.UUID
    instructor_email: str
    assigned_at: datetime
    assigned_by: uuid.UUID | None = None


class AdminCourseInstructorsRead(BaseModel):
    """Internal list response for course instructors."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    course_id: uuid.UUID
    instructors: list[AdminCourseInstructorRead]


class AdminCourseInstructorAssign(BaseModel):
    """Payload for assigning an instructor to a course."""

    instructor_id: uuid.UUID

