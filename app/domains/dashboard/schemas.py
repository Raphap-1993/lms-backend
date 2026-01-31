"""Pydantic schemas for dashboard read model."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

DashboardState = Literal["not_started", "in_progress", "completed"]
DashboardActionType = Literal["continue", "start", "review"]


class DashboardSummaryRead(BaseModel):
    """Summary counters for the dashboard."""

    total_courses: int
    completed_courses: int
    in_progress_courses: int


class DashboardPrimaryActionRead(BaseModel):
    """Primary action for a course card."""

    type: DashboardActionType
    lesson_id: uuid.UUID | None = None
    label: str


class DashboardNextLessonRead(BaseModel):
    """Next lesson preview for a course card."""

    lesson_id: uuid.UUID
    title: str
    is_locked: bool


class DashboardCourseCardRead(BaseModel):
    """Course card payload for the dashboard."""

    model_config = ConfigDict(from_attributes=True)

    enrollment_id: uuid.UUID
    course_id: uuid.UUID
    title: str
    cover_image_url: str | None = None
    progress_percent: int
    state: DashboardState
    primary_action: DashboardPrimaryActionRead
    next_lesson: DashboardNextLessonRead | None = None
    last_activity_at: datetime | None = None


class DashboardRead(BaseModel):
    """Dashboard response payload."""

    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["v1"] = "v1"
    user_id: uuid.UUID
    summary: DashboardSummaryRead
    courses: list[DashboardCourseCardRead]
