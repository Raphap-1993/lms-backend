import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.core.auth import Role
from app.core.security import verify_password
from app.domains.internal_admin_users import service
from app.domains.internal_admin_users.schemas import AdminUserCreate, AdminUserUpdate
from app.domains.users.models import User


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)

    def scalar_one(self):
        if not self._items:
            raise AssertionError("No rows available for scalar_one()")
        first_row = self._items[0]
        if isinstance(first_row, tuple):
            return first_row[0]
        return first_row


class FakeSession:
    def __init__(self, scalar_items=None, execute_queue=None, commit_side_effect=None):
        self.added = []
        self.deleted = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_items = scalar_items or []
        self._execute_queue = list(execute_queue or [])
        self._commit_side_effect = commit_side_effect

    def add(self, obj):
        self.added.append(obj)

    def delete(self, obj):
        self.deleted.append(obj)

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

    def execute(self, stmt):
        return FakeScalarResult(self._execute_queue.pop(0))


def _user(role: str = Role.STUDENT.value) -> User:
    return User(
        id=uuid.uuid4(),
        email="old@example.com",
        hashed_password="old-hash",
        role=role,
        is_active=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def test_list_users_paginated_returns_expected_payload() -> None:
    first = _user()
    second = _user(role=Role.INSTRUCTOR.value)
    db = FakeSession(
        scalar_items=[first, second],
        execute_queue=[[(2,)]],
    )

    result = service.list_users_paginated(db, page=1, page_size=20, query=None)

    assert result["contract_version"] == "internal-v1"
    assert result["page"] == 1
    assert result["page_size"] == 20
    assert result["total_items"] == 2
    assert result["total_pages"] == 1
    assert result["query"] is None
    assert result["users"] == [first, second]


def test_list_users_paginated_clamps_page() -> None:
    first = _user()
    db = FakeSession(
        scalar_items=[first],
        execute_queue=[[(3,)]],
    )

    result = service.list_users_paginated(db, page=99, page_size=2, query="admin")

    assert result["page"] == 2
    assert result["total_pages"] == 2
    assert result["query"] == "admin"


def test_create_user_applies_role_activation_and_password() -> None:
    db = FakeSession()

    created = service.create_user(
        db,
        AdminUserCreate(
            email="new@example.com",
            password="Secret123!",
            role=Role.INSTRUCTOR,
            is_active=False,
        ),
    )

    assert created in db.added
    assert created.email == "new@example.com"
    assert created.role == Role.INSTRUCTOR.value
    assert created.is_active is False
    assert verify_password("Secret123!", created.hashed_password) is True
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_user_rolls_back_on_integrity_error() -> None:
    db = FakeSession(commit_side_effect=IntegrityError("conflict", None, None))

    with pytest.raises(service.AdminUserAlreadyExistsError):
        service.create_user(
            db,
            AdminUserCreate(
                email="duplicate@example.com",
                password="Secret123!",
                role=Role.STUDENT,
            ),
        )

    assert db.rollback_called is True


def test_create_user_generates_password_when_missing(monkeypatch) -> None:
    db = FakeSession()
    monkeypatch.setattr(service, "generate_secure_password", lambda: "ServerGen1234")

    created = service.create_user(
        db,
        AdminUserCreate(
            email="new@example.com",
            role=Role.STUDENT,
        ),
    )

    assert verify_password("ServerGen1234", created.hashed_password) is True
    assert db.commit_called is True


def test_update_user_updates_admin_fields() -> None:
    current = _user(role=Role.STUDENT.value)
    db = FakeSession(scalar_items=[current])

    updated = service.update_user(
        db,
        current.id,
        AdminUserUpdate(
            email="updated@example.com",
            password="NewSecret123!",
            role=Role.ADMIN,
            is_active=False,
        ),
    )

    assert updated is current
    assert current.email == "updated@example.com"
    assert current.role == Role.ADMIN.value
    assert current.is_active is False
    assert verify_password("NewSecret123!", current.hashed_password) is True
    assert db.commit_called is True


def test_update_user_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.update_user(
        db,
        uuid.uuid4(),
        AdminUserUpdate(role=Role.INSTRUCTOR),
    )

    assert result is None


def test_delete_user_removes_record() -> None:
    current = _user()
    db = FakeSession(scalar_items=[current])

    deleted = service.delete_user(db, current.id)

    assert deleted is True
    assert db.deleted == [current]
    assert db.commit_called is True


def test_delete_user_returns_false_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    deleted = service.delete_user(db, uuid.uuid4())

    assert deleted is False
    assert db.deleted == []
    assert db.commit_called is False


def test_delete_user_rolls_back_on_integrity_error() -> None:
    current = _user()
    db = FakeSession(
        scalar_items=[current],
        commit_side_effect=IntegrityError("delete-failed", None, None),
    )

    with pytest.raises(service.AdminUserPersistenceError):
        service.delete_user(db, current.id)

    assert db.rollback_called is True
