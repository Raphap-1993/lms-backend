"""Pydantic schemas for instructor dashboard read model."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

ProgressState = Literal["ready", "incomplete", "blocked"]
PrimaryActionType = Literal["upload_video", "mark_ready", "publish_course", "none"]


class InstructorDashboardSummaryRead(BaseModel):
    """Summary counters for instructor dashboard."""

    total_courses: int
    published_courses: int
    draft_courses: int
    total_lessons: int
    ready_lessons: int
    blocked_lessons: int
    lessons_missing_video: int


class InstructorDashboardCourseStatsRead(BaseModel):
    """Per-course lesson stats."""

    total_lessons: int
    ready_lessons: int
    blocked_lessons: int
    missing_video_lessons: int


class InstructorDashboardPrimaryActionRead(BaseModel):
    """Primary action for instructor attention."""

    type: PrimaryActionType
    lesson_id: uuid.UUID | None = None
    message: str


class InstructorDashboardCourseRead(BaseModel):
    """Course entry for instructor dashboard."""

    model_config = ConfigDict(from_attributes=True)

    course_id: uuid.UUID
    title: str
    is_published: bool
    progress_state: ProgressState
    stats: InstructorDashboardCourseStatsRead
    primary_action: InstructorDashboardPrimaryActionRead
    last_updated_at: datetime | None = None


class InstructorDashboardRead(BaseModel):
    """Instructor dashboard response."""

    model_config = ConfigDict(from_attributes=True)

    instructor_id: uuid.UUID
    summary: InstructorDashboardSummaryRead
    courses: list[InstructorDashboardCourseRead]
