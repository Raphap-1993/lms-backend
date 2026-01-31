"""Schemas for student entry read model."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.domains.dashboard.schemas import DashboardSummaryRead
from app.domains.navigation_read.schemas import NavigationDestination, NavigationReason


class StudentEntryLessonRead(BaseModel):
    """Lesson hint for student entry."""

    model_config = ConfigDict(from_attributes=True)

    lesson_id: uuid.UUID
    title: str


class StudentEntryRead(BaseModel):
    """Student entry response payload."""

    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["v1"] = "v1"
    course_id: uuid.UUID
    dashboard_summary: DashboardSummaryRead
    progress_percent: int
    destination: NavigationDestination
    reason: NavigationReason
    lesson: StudentEntryLessonRead | None = None
