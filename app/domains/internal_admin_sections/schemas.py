"""Schemas for internal admin section management."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminSectionRead(BaseModel):
    """Internal representation of a section for admin CRUD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    course_id: uuid.UUID
    title: str
    order_index: int
    created_at: datetime
    updated_at: datetime | None = None


class AdminSectionsRead(BaseModel):
    """Internal list response for admin sections."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    course_id: uuid.UUID | None = None
    sections: list[AdminSectionRead]


class AdminSectionCreate(BaseModel):
    """Payload for admin-created sections."""

    course_id: uuid.UUID
    title: str
    order_index: int | None = None


class AdminSectionUpdate(BaseModel):
    """Payload for admin updates on sections."""

    title: str | None = None
    order_index: int | None = None
