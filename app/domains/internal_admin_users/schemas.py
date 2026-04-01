"""Schemas for internal admin user management."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr

from app.core.auth import Role


class AdminUserRead(BaseModel):
    """Internal representation of a user for admin CRUD screens."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    role: Role
    is_active: bool
    created_at: datetime
    updated_at: datetime


class AdminUsersRead(BaseModel):
    """Internal list response for admin users."""

    contract_version: Literal["internal-v1"] = "internal-v1"
    page: int
    page_size: int
    total_items: int
    total_pages: int
    query: str | None = None
    users: list[AdminUserRead]


class AdminUserCreate(BaseModel):
    """Payload for admin-created users."""

    email: EmailStr
    password: str | None = None
    role: Role = Role.STUDENT
    is_active: bool = True


class AdminUserUpdate(BaseModel):
    """Payload for admin updates on users."""

    email: EmailStr | None = None
    password: str | None = None
    role: Role | None = None
    is_active: bool | None = None
