"""Schemas for internal instructor dashboard read model."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.domains.instructor_dashboard.schemas import (
    InstructorDashboardCourseRead,
    InstructorDashboardSummaryRead,
)


class InstructorDashboardRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["internal-v1"] = "internal-v1"
    instructor_id: uuid.UUID
    summary: InstructorDashboardSummaryRead
    courses: list[InstructorDashboardCourseRead]
