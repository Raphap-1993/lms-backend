"""Schemas for internal admin dashboard read model."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminDashboardSummaryRead(BaseModel):
    total_users: int
    total_courses: int
    published_courses: int
    draft_courses: int
    total_enrollments: int
    active_enrollments: int


class AdminCourseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    course_id: uuid.UUID
    title: str
    is_published: bool
    enrollments_count: int
    active_enrollments_count: int
    updated_at: datetime | None = None


class AdminDashboardRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["internal-v1"] = "internal-v1"
    summary: AdminDashboardSummaryRead
    courses: list[AdminCourseRead]
