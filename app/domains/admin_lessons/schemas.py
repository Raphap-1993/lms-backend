"""Pydantic schemas for admin lesson video attachment."""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict


class LessonVideoAttachRequest(BaseModel):
    """Payload to attach a Cloudflare Stream video to a lesson."""

    provider: Literal["cloudflare_stream"]
    stream_id: str
    thumbnail_url: str
    duration_seconds: int
    allow_resume: bool


class LessonVideoRead(BaseModel):
    """Response payload for lesson video attachment."""

    model_config = ConfigDict(from_attributes=True)

    lesson_id: uuid.UUID
    content: dict
