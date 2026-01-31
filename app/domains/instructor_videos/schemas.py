"""Pydantic schemas for instructor video uploads."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class UploadUrlRequest(BaseModel):
    """Request payload to create a direct upload URL."""

    provider: str


class UploadUrlRead(BaseModel):
    """Response payload for a direct upload URL."""

    model_config = ConfigDict(from_attributes=True)

    provider: Literal["cloudflare_stream"]
    stream_id: str
    upload_url: str
    expires_at: datetime


class VideoStatusRead(BaseModel):
    """Minimal video status from Cloudflare Stream."""

    model_config = ConfigDict(from_attributes=True)

    provider: Literal["cloudflare_stream"]
    stream_id: str
    ready_to_stream: bool | None
    state: str | None
    percent_complete: int | None
