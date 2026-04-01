import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.core.security import PasswordPolicyError, verify_password
from app.domains.users import service
from app.domains.users.models import User
from app.domains.users.schemas import UserUpdate


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_items=None, commit_side_effect=None):
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_items = scalar_items or []
        self._commit_side_effect = commit_side_effect

    def commit(self):
        self.commit_called = True
        if self._commit_side_effect:
            raise self._commit_side_effect

    def rollback(self):
        self.rollback_called = True

    def refresh(self, obj):
        self.refresh_called = True

    def scalars(self, stmt):
        return FakeScalarResult(self._scalar_items)


def test_update_user_updates_email_and_password() -> None:
    user = User(
        id=uuid.uuid4(),
        email="old@example.com",
        hashed_password="old-hash",
        role="student",
        is_active=True,
    )
    db = FakeSession(scalar_items=[user])

    updated = service.update_user(
        db,
        user.id,
        UserUpdate(email="new@example.com", password="Secret123!"),
    )

    assert updated is user
    assert db.commit_called is True
    assert db.refresh_called is True
    assert user.email == "new@example.com"
    assert verify_password("Secret123!", user.hashed_password) is True


def test_update_user_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.update_user(
        db,
        uuid.uuid4(),
        UserUpdate(email="new@example.com"),
    )

    assert result is None


def test_update_user_rolls_back_on_integrity_error() -> None:
    user = User(
        id=uuid.uuid4(),
        email="old@example.com",
        hashed_password="old-hash",
        role="student",
        is_active=True,
    )
    db = FakeSession(
        scalar_items=[user],
        commit_side_effect=IntegrityError("conflict", None, None),
    )

    with pytest.raises(service.UserAlreadyExistsError):
        service.update_user(db, user.id, UserUpdate(email="duplicate@example.com"))

    assert db.rollback_called is True


def test_update_user_rejects_weak_password() -> None:
    user = User(
        id=uuid.uuid4(),
        email="old@example.com",
        hashed_password="old-hash",
        role="student",
        is_active=True,
    )
    db = FakeSession(scalar_items=[user])

    with pytest.raises(PasswordPolicyError):
        service.update_user(
            db,
            user.id,
            UserUpdate(password="weakpass"),
        )

    assert db.commit_called is False
