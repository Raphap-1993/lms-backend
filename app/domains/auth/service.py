"""Auth service: login, refresh, logout."""

from __future__ import annotations

import hmac
import os
import secrets
import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import and_, delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import AuthError, Role, encode_jwt
from app.core.config import settings
from app.core.security import hash_password, validate_password_policy, verify_password
from app.domains.auth.models import RefreshToken
from app.domains.users.models import User


class InvalidCredentialsError(Exception):
    """Raised when login credentials are invalid."""


class RefreshTokenError(Exception):
    """Raised when a refresh token is invalid or revoked."""


TOKEN_RETENTION_DAYS = 14


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _access_expires_in() -> int:
    return int(settings.jwt_access_expire_minutes * 60)


def _refresh_expires_in() -> int:
    return int(settings.jwt_refresh_expire_days * 24 * 60 * 60)


def _get_secret() -> str:
    secret = os.getenv("JWT_SECRET", "").strip() or (settings.jwt_secret or "").strip()
    if not secret:
        raise RuntimeError("JWT_SECRET must be set to issue tokens")
    return secret


def _hash_refresh_token(token: str, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), token.encode("utf-8"), "sha256").hexdigest()
    return digest


def _cleanup_user_refresh_tokens(db: Session, user_id) -> None:
    """Prune stale refresh tokens for a user to avoid unbounded table growth."""
    now = _utcnow()
    revoked_cutoff = now - timedelta(days=TOKEN_RETENTION_DAYS)
    stmt = (
        delete(RefreshToken)
        .where(RefreshToken.user_id == user_id)
        .where(
            (RefreshToken.expires_at <= now)
            | (
                and_(
                    RefreshToken.revoked.is_(True),
                    RefreshToken.created_at <= revoked_cutoff,
                )
            )
        )
    )
    db.execute(stmt)


def _issue_access_token(user: User) -> tuple[str, int]:
    secret = _get_secret()
    now = int(time.time())
    exp = now + _access_expires_in()
    role = user.role or Role.STUDENT.value
    claims = {
        "sub": str(user.id),
        "role": role,
        "iat": now,
        "exp": exp,
    }
    token = encode_jwt(claims, secret, settings.jwt_algorithm)
    return token, exp


def _persist_refresh_token(db: Session, user_id, token: str, expires_at: datetime) -> RefreshToken:
    secret = _get_secret()
    token_hash = _hash_refresh_token(token, secret)
    _cleanup_user_refresh_tokens(db, user_id)
    refresh = RefreshToken(
        token_hash=token_hash,
        user_id=user_id,
        expires_at=expires_at,
        revoked=False,
    )
    db.add(refresh)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise exc
    return refresh


def _rotate_refresh_token(db: Session, current: RefreshToken) -> tuple[str, RefreshToken]:
    current.revoked = True
    db.add(current)
    new_token = secrets.token_urlsafe(48)
    expires_at = _utcnow() + timedelta(seconds=_refresh_expires_in())
    refresh = _persist_refresh_token(db, current.user_id, new_token, expires_at)
    return new_token, refresh


def _get_user_by_email(db: Session, email: str) -> User | None:
    stmt = select(User).where(User.email == email)
    return db.scalars(stmt).first()


def _get_user_by_id(db: Session, user_id) -> User | None:
    stmt = select(User).where(User.id == user_id)
    return db.scalars(stmt).first()


def login(db: Session, email: str, password: str) -> dict[str, object]:
    """Authenticate a user and issue tokens."""
    user = _get_user_by_email(db, email)
    if user is None or not user.is_active:
        raise InvalidCredentialsError
    if not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError

    access_token, exp = _issue_access_token(user)
    refresh_token = secrets.token_urlsafe(48)
    expires_at = _utcnow() + timedelta(seconds=_refresh_expires_in())
    _persist_refresh_token(db, user.id, refresh_token, expires_at)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": int(exp - time.time()),
    }


def refresh(db: Session, refresh_token: str) -> dict[str, object]:
    """Rotate refresh token and issue a new access token."""
    secret = _get_secret()
    token_hash = _hash_refresh_token(refresh_token, secret)
    now = _utcnow()
    stmt = (
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .where(RefreshToken.revoked.is_(False))
        .where(RefreshToken.expires_at > now)
    )
    refresh_row = db.scalars(stmt).first()
    if refresh_row is None:
        raise RefreshTokenError

    user = _get_user_by_id(db, refresh_row.user_id)
    if user is None or not user.is_active:
        raise RefreshTokenError

    new_refresh_token, _new_row = _rotate_refresh_token(db, refresh_row)
    access_token, exp = _issue_access_token(user)

    return {
        "access_token": access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "expires_in": int(exp - time.time()),
    }


def logout(db: Session, refresh_token: str) -> dict[str, object]:
    """Revoke a refresh token (idempotent)."""
    secret = _get_secret()
    token_hash = _hash_refresh_token(refresh_token, secret)
    stmt = (
        update(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .where(RefreshToken.revoked.is_(False))
        .values(revoked=True)
    )
    db.execute(stmt)
    db.commit()
    return {"revoked": True}


def register(db: Session, email: str, password: str) -> User:
    """Register a new user (student role)."""
    validate_password_policy(password)
    user = User(email=email, hashed_password=hash_password(password), role=Role.STUDENT.value)
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise exc
    db.refresh(user)
    return user
