"""Application-level secret encryption helpers."""

from __future__ import annotations

import base64
import hashlib
import json
import os
from typing import Mapping

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


class SecretEncryptionKeyError(Exception):
    """Raised when secret encryption cannot resolve a valid key."""


class SecretDecryptionError(Exception):
    """Raised when encrypted payload cannot be decrypted."""


def encrypt_secret_payload(payload: Mapping[str, str]) -> str:
    """Encrypt a dictionary payload using application-level secret key."""
    normalized = {
        key: value
        for key, value in payload.items()
        if isinstance(key, str) and isinstance(value, str) and value.strip()
    }
    if not normalized:
        return ""
    token = _get_fernet().encrypt(json.dumps(normalized, separators=(",", ":")).encode("utf-8"))
    return token.decode("utf-8")


def decrypt_secret_payload(token: str | None) -> dict[str, str]:
    """Decrypt a payload token into a dictionary."""
    if not token:
        return {}

    try:
        raw = _get_fernet().decrypt(token.encode("utf-8"))
    except InvalidToken as exc:
        raise SecretDecryptionError("Invalid encrypted secret payload") from exc

    try:
        decoded = json.loads(raw.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise SecretDecryptionError("Decrypted payload is not valid JSON") from exc

    if not isinstance(decoded, dict):
        raise SecretDecryptionError("Decrypted payload must be an object")

    result: dict[str, str] = {}
    for key, value in decoded.items():
        if isinstance(key, str) and isinstance(value, str):
            result[key] = value
    return result


def mask_secret(value: str | None, *, visible: int = 4) -> str | None:
    """Return a masked representation safe for UI responses."""
    if value is None:
        return None
    trimmed = value.strip()
    if not trimmed:
        return None
    if len(trimmed) <= visible:
        return "*" * len(trimmed)
    return f"{'*' * (len(trimmed) - visible)}{trimmed[-visible:]}"


def _get_fernet() -> Fernet:
    return Fernet(_resolve_fernet_key())


def _resolve_fernet_key() -> bytes:
    configured_key = (
        os.getenv("APP_SECRET_ENCRYPTION_KEY", "").strip()
        or (settings.app_secret_encryption_key or "").strip()
    )
    if configured_key:
        return _normalize_key_material(configured_key)

    jwt_secret = os.getenv("JWT_SECRET", "").strip() or (settings.jwt_secret or "").strip()
    if jwt_secret:
        derived = hashlib.sha256(f"lms-settings::{jwt_secret}".encode("utf-8")).digest()
        return base64.urlsafe_b64encode(derived)

    raise SecretEncryptionKeyError(
        "Missing encryption key. Configure APP_SECRET_ENCRYPTION_KEY or JWT_SECRET."
    )


def _normalize_key_material(raw_value: str) -> bytes:
    encoded = raw_value.encode("utf-8")
    try:
        Fernet(encoded)
        return encoded
    except Exception:
        derived = hashlib.sha256(encoded).digest()
        return base64.urlsafe_b64encode(derived)

