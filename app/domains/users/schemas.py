"""Pydantic schemas for user operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class UserCreate(BaseModel):
    """Payload for creating a user."""

    email: EmailStr
    password: str


class UserRead(BaseModel):
    """Public representation of a user."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    is_active: bool
    created_at: datetime


class UserUpdate(BaseModel):
    """Payload for updating a user profile."""

    email: EmailStr | None = None
    password: str | None = None
    is_active: bool | None = None
