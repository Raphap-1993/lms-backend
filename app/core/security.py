"""Security helpers for hashing and verifying credentials."""

from __future__ import annotations

import hashlib
import secrets
import string
import re

import bcrypt

_BCRYPT_MAX_BYTES = 72
PASSWORD_MIN_LENGTH = 10
_LOWERCASE_RE = re.compile(r"[a-z]")
_UPPERCASE_RE = re.compile(r"[A-Z]")
_DIGIT_RE = re.compile(r"\d")
_PASSWORD_POLICY_ERROR = "Password must be at least 10 characters and include uppercase, lowercase, and a number."


class PasswordPolicyError(ValueError):
    """Raised when a password does not meet the minimum security policy."""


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


def validate_password_policy(password: str) -> None:
    """Validate minimum password complexity requirements."""
    if len(password) < PASSWORD_MIN_LENGTH:
        raise PasswordPolicyError(_PASSWORD_POLICY_ERROR)
    if _LOWERCASE_RE.search(password) is None:
        raise PasswordPolicyError(_PASSWORD_POLICY_ERROR)
    if _UPPERCASE_RE.search(password) is None:
        raise PasswordPolicyError(_PASSWORD_POLICY_ERROR)
    if _DIGIT_RE.search(password) is None:
        raise PasswordPolicyError(_PASSWORD_POLICY_ERROR)


def generate_secure_password(length: int = 24) -> str:
    """Generate a random password that always satisfies the minimum policy."""
    if length < PASSWORD_MIN_LENGTH:
        length = PASSWORD_MIN_LENGTH

    alphabet = string.ascii_letters + string.digits
    while True:
        candidate = "".join(secrets.choice(alphabet) for _ in range(length))
        try:
            validate_password_policy(candidate)
        except PasswordPolicyError:
            continue
        return candidate
