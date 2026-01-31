"""Pydantic schemas for learning events capture."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

EventType = Literal[
    "lesson_viewed",
    "video_started",
    "video_progress",
    "video_completed",
    "lesson_completed",
    "quiz_started",
    "quiz_submitted",
    "lesson_resumed",
]


class LearningEventCreate(BaseModel):
    """Incoming learning event payload."""

    model_config = ConfigDict(from_attributes=True)

    event_type: EventType
    user_id: uuid.UUID
    enrollment_id: uuid.UUID
    lesson_id: uuid.UUID
    payload: dict[str, Any] | None = None
    occurred_at: datetime


class LearningEventAcceptedRead(BaseModel):
    """Event capture response."""

    model_config = ConfigDict(from_attributes=True)

    event_id: uuid.UUID
    accepted: bool
