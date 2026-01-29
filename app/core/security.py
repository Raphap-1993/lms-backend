"""Security helpers for hashing and verifying credentials."""

from __future__ import annotations

import hashlib

import bcrypt

_BCRYPT_MAX_BYTES = 72


def _prepare_password(password: str) -> bytes:
    """Prepare password bytes for bcrypt, pre-hashing if needed."""
    password_bytes = password.encode("utf-8")
    if len(password_bytes) > _BCRYPT_MAX_BYTES:
        return hashlib.sha256(password_bytes).digest()
    return password_bytes


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt with safe long-password handling."""
    prepared = _prepare_password(password)
    hashed = bcrypt.hashpw(prepared, bcrypt.gensalt())
    return hashed.decode("utf-8")



def verify_password(password: str, hashed: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    prepared = _prepare_password(password)
    return bcrypt.checkpw(prepared, hashed.encode("utf-8"))
