"""User domain services."""

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password, validate_password_policy
from app.domains.users.models import User
from app.domains.users.schemas import UserCreate, UserUpdate


class UserAlreadyExistsError(Exception):
    """Raised when a user with the same unique field already exists."""


def create_user(db: Session, user_in: UserCreate) -> User:
    """Create and persist a new user."""
    validate_password_policy(user_in.password)
    user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UserAlreadyExistsError from exc
    db.refresh(user)
    return user


def get_user(db: Session, user_id: uuid.UUID) -> User | None:
    """Fetch a user by ID."""
    stmt = select(User).where(User.id == user_id)
    return db.scalars(stmt).first()


def list_users(db: Session) -> list[User]:
    """List all users."""
    stmt = select(User)
    return list(db.scalars(stmt).all())


def update_user(db: Session, user_id: uuid.UUID, user_in: UserUpdate) -> User | None:
    """Update a user profile."""
    user = get_user(db, user_id)
    if user is None:
        return None

    if user_in.email is not None:
        user.email = str(user_in.email)
    if user_in.password:
        validate_password_policy(user_in.password)
        user.hashed_password = hash_password(user_in.password)
    if user_in.is_active is not None:
        user.is_active = user_in.is_active

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UserAlreadyExistsError from exc
    db.refresh(user)
    return user
