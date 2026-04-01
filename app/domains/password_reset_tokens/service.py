"""Password reset token services (invite + reset)."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password, validate_password_policy
from app.domains.password_reset_tokens.models import PasswordResetToken
from app.domains.users.models import User


DEFAULT_TOKEN_TTL_HOURS = 72
TOKEN_BYTES = 48
PASSWORD_RESET_REQUEST_MIN_INTERVAL_SECONDS = 60


class PasswordResetTokenInvalidError(Exception):
    """Raised when a token does not exist."""


class PasswordResetTokenExpiredError(Exception):
    """Raised when a token has expired."""


class PasswordResetTokenConsumedError(Exception):
    """Raised when a token has already been consumed."""


class PasswordResetUserNotFoundError(Exception):
    """Raised when the token points to a missing user."""


class PasswordResetTokenPersistenceError(Exception):
    """Raised when token issuance/consumption fails at DB level."""


class PasswordResetTokenRateLimitedError(Exception):
    """Raised when token issuance is requested too frequently."""


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _resolve_secret_material() -> bytes:
    configured = (
        os.getenv("APP_SECRET_ENCRYPTION_KEY", "").strip()
        or (settings.app_secret_encryption_key or "").strip()
    )
    if configured:
        return configured.encode("utf-8")

    jwt_secret = os.getenv("JWT_SECRET", "").strip() or (settings.jwt_secret or "").strip()
    if jwt_secret:
        return jwt_secret.encode("utf-8")

    raise RuntimeError("Missing secret material. Configure APP_SECRET_ENCRYPTION_KEY or JWT_SECRET.")


def _derive_hmac_key(*, purpose: str) -> bytes:
    material = _resolve_secret_material()
    return hashlib.sha256(b"lms::password_reset_tokens::" + purpose.encode("utf-8") + b"::" + material).digest()


def _hash_token(token: str, *, purpose: str) -> str:
    key = _derive_hmac_key(purpose=purpose)
    digest = hmac.new(key, token.encode("utf-8"), hashlib.sha256).hexdigest()
    return digest


def issue_token(
    db: Session,
    *,
    user_id: uuid.UUID,
    purpose: str,
    created_by: uuid.UUID | None = None,
    ttl_hours: int | None = None,
    min_interval_seconds: int | None = None,
) -> str:
    """Issue a one-time token for a user and purpose, returning the plaintext token."""
    user_exists = db.scalars(select(User.id).where(User.id == user_id)).first()
    if user_exists is None:
        raise PasswordResetUserNotFoundError

    now = _utcnow()
    min_interval = int(min_interval_seconds or 0)
    if min_interval > 0:
        latest_created_at = (
            db.scalars(
                select(PasswordResetToken.created_at)
                .where(PasswordResetToken.user_id == user_id)
                .where(PasswordResetToken.purpose == purpose)
                .order_by(PasswordResetToken.created_at.desc())
                .limit(1)
            )
            .first()
        )
        if latest_created_at is not None:
            latest = latest_created_at
            if latest.tzinfo is None:
                latest = latest.replace(tzinfo=timezone.utc)
            if latest > now - timedelta(seconds=min_interval):
                raise PasswordResetTokenRateLimitedError

    expires_at = now + timedelta(hours=int(ttl_hours or DEFAULT_TOKEN_TTL_HOURS))

    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user_id)
        .where(PasswordResetToken.purpose == purpose)
        .where(PasswordResetToken.consumed_at.is_(None))
        .values(consumed_at=now)
    )

    for _attempt in range(3):
        token = secrets.token_urlsafe(TOKEN_BYTES)
        token_hash = _hash_token(token, purpose=purpose)
        row = PasswordResetToken(
            user_id=user_id,
            token_hash=token_hash,
            purpose=purpose,
            expires_at=expires_at,
            consumed_at=None,
            created_by=created_by,
        )
        db.add(row)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            if "uq_password_reset_tokens_token_hash" in str(getattr(exc, "orig", exc)):
                continue
            raise PasswordResetTokenPersistenceError from exc
        db.refresh(row)
        return token

    raise PasswordResetTokenPersistenceError("Could not issue unique token")


def consume_token_and_set_password(
    db: Session,
    *,
    token: str,
    purpose: str,
    new_password: str,
) -> uuid.UUID:
    """Consume a token and set the user's password."""
    token_hash = _hash_token(token, purpose=purpose)
    row = db.scalars(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)).first()
    if row is None:
        raise PasswordResetTokenInvalidError

    now = _utcnow()
    if row.consumed_at is not None:
        raise PasswordResetTokenConsumedError
    if row.expires_at <= now:
        raise PasswordResetTokenExpiredError
    if row.purpose != purpose:
        raise PasswordResetTokenInvalidError

    user = db.scalars(select(User).where(User.id == row.user_id)).first()
    if user is None:
        raise PasswordResetUserNotFoundError

    validate_password_policy(new_password)
    user.hashed_password = hash_password(new_password)
    row.consumed_at = now

    db.add(user)
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise PasswordResetTokenPersistenceError from exc
    return user.id
