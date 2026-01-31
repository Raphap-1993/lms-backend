"""Schemas for navigation read model."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict

NavigationEvent = Literal[
    "lesson_completed",
    "lesson_exited",
    "course_opened",
    "dashboard_opened",
]

NavigationDestination = Literal[
    "lesson_player",
    "course_curriculum",
    "dashboard",
]

NavigationReason = Literal[
    "lesson_completed",
    "resume",
    "manual_exit",
    "course_completed",
    "locked",
]


class NavigationDecisionRequest(BaseModel):
    """Request payload for navigation decision."""

    model_config = ConfigDict(from_attributes=True)

    event: NavigationEvent
    course_id: uuid.UUID
    lesson_id: uuid.UUID | None = None


class NavigationDecisionRead(BaseModel):
    """Navigation decision response."""

    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["v1"] = "v1"
    destination: NavigationDestination
    course_id: uuid.UUID
    lesson_id: uuid.UUID | None = None
    reason: NavigationReason
