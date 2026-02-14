"""Schemas for password reset tokens (auth)."""

from pydantic import BaseModel, EmailStr


class PasswordResetRequestRequest(BaseModel):
    email: EmailStr


class PasswordResetRequestRead(BaseModel):
    sent: bool


class PasswordResetConfirmRequest(BaseModel):
    token: str
    password: str


class PasswordResetConfirmRead(BaseModel):
    updated: bool
