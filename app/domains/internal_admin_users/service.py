"""Internal admin user management service."""

from __future__ import annotations

import math
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import generate_secure_password, hash_password, validate_password_policy
from app.domains.internal_admin_users.schemas import AdminUserCreate, AdminUserUpdate
from app.domains.users.models import User


class AdminUserAlreadyExistsError(Exception):
    """Raised when an admin create/update conflicts with existing unique values."""


class AdminUserPersistenceError(Exception):
    """Raised when an admin delete operation fails at DB level."""


def get_user(db: Session, user_id: uuid.UUID) -> User | None:
    """Fetch a user by ID for admin management."""
    stmt = select(User).where(User.id == user_id)
    return db.scalars(stmt).first()


def list_users_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
) -> dict[str, object]:
    """List users with DB-level filtering and pagination."""
    clean_query = (query or "").strip()
    base_stmt = select(User)

    if clean_query:
        pattern = f"%{clean_query.lower()}%"
        base_stmt = base_stmt.where(
            or_(
                func.lower(User.email).like(pattern),
                func.lower(User.role).like(pattern),
            )
        )

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_items = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total_items / page_size)) if total_items else 1
    current_page = min(max(page, 1), total_pages)
    offset = (current_page - 1) * page_size

    users_stmt = (
        base_stmt.order_by(User.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    users = list(db.scalars(users_stmt).all())

    return {
        "contract_version": "internal-v1",
        "page": current_page,
        "page_size": page_size,
        "total_items": total_items,
        "total_pages": total_pages,
        "query": clean_query or None,
        "users": users,
    }


def create_user(db: Session, user_in: AdminUserCreate) -> User:
    """Create a user with explicit admin-controlled role and activation."""
    password = user_in.password or generate_secure_password()
    validate_password_policy(password)
    user = User(
        email=str(user_in.email),
        hashed_password=hash_password(password),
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
        validate_password_policy(user_in.password)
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


def delete_user(db: Session, user_id: uuid.UUID) -> bool:
    """Delete a user by ID for admin management."""
    user = get_user(db, user_id)
    if user is None:
        return False

    db.delete(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminUserPersistenceError from exc
    return True
