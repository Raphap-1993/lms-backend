"""Internal admin user management service."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.domains.internal_admin_users.schemas import AdminUserCreate, AdminUserUpdate
from app.domains.users.models import User


class AdminUserAlreadyExistsError(Exception):
    """Raised when an admin create/update conflicts with existing unique values."""


def get_user(db: Session, user_id: uuid.UUID) -> User | None:
    """Fetch a user by ID for admin management."""
    stmt = select(User).where(User.id == user_id)
    return db.scalars(stmt).first()


def list_users(db: Session) -> list[User]:
    """List users ordered by creation date descending."""
    stmt = select(User).order_by(User.created_at.desc())
    return list(db.scalars(stmt).all())


def create_user(db: Session, user_in: AdminUserCreate) -> User:
    """Create a user with explicit admin-controlled role and activation."""
    user = User(
        email=str(user_in.email),
        hashed_password=hash_password(user_in.password),
        role=user_in.role.value,
        is_active=user_in.is_active,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminUserAlreadyExistsError from exc
    db.refresh(user)
    return user


def update_user(db: Session, user_id: uuid.UUID, user_in: AdminUserUpdate) -> User | None:
    """Update admin-managed user fields."""
    user = get_user(db, user_id)
    if user is None:
        return None

    if user_in.email is not None:
        user.email = str(user_in.email)
    if user_in.password:
        user.hashed_password = hash_password(user_in.password)
    if user_in.role is not None:
        user.role = user_in.role.value
    if user_in.is_active is not None:
        user.is_active = user_in.is_active

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminUserAlreadyExistsError from exc
    db.refresh(user)
    return user

