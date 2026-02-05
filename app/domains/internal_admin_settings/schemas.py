"""Schemas for internal admin integration settings."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class AdminCloudflareSettingsRead(BaseModel):
    account_id: str | None
    max_duration_seconds: int
    upload_ttl_seconds: int
    token_configured: bool
    token_masked: str | None = None
    updated_at: datetime | None = None
    updated_by: uuid.UUID | None = None


class AdminIntegrationsSettingsRead(BaseModel):
    contract_version: Literal["internal-v1"] = "internal-v1"
    cloudflare: AdminCloudflareSettingsRead


class AdminCloudflareSettingsUpdate(BaseModel):
    account_id: str | None = None
    stream_api_token: str | None = None
    max_duration_seconds: int | None = Field(default=None, ge=60, le=21600)
    upload_ttl_seconds: int | None = Field(default=None, ge=60, le=86400)


class AdminIntegrationsSettingsUpdate(BaseModel):
    cloudflare: AdminCloudflareSettingsUpdate | None = None
