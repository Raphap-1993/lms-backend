import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.internal_admin_enrollments import service
from app.domains.internal_admin_enrollments.schemas import AdminEnrollmentCreate, AdminEnrollmentUpdate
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
    def __init__(self, scalar_queue=None, execute_queue=None, commit_side_effect=None):
        self.added = []
        self.deleted = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_queue = list(scalar_queue or [])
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
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)

    def execute(self, stmt):
        return FakeScalarResult(self._execute_queue.pop(0))


def _user(user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        email="student@example.com",
        hashed_password="hashed-password",
        role="student",
        is_active=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def _course(course_id: uuid.UUID | None = None) -> Course:
    return Course(
        id=course_id or uuid.uuid4(),
        title="Icaros 101",
        description=None,
        is_published=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def _enrollment(user_id: uuid.UUID, course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=user_id,
        course_id=course_id,
        enrolled_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
        is_active=True,
    )


def test_list_enrollments_paginated_returns_expected_payload() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    db = FakeSession(
        execute_queue=[
            [(2,)],
            [
                (
                    uuid.uuid4(),
                    user_id,
                    course_id,
                    datetime(2026, 1, 3, tzinfo=timezone.utc),
                    True,
                    "student@example.com",
                    "Icaros 101",
                ),
                (
                    uuid.uuid4(),
                    user_id,
                    course_id,
                    datetime(2026, 1, 2, tzinfo=timezone.utc),
                    False,
                    "student@example.com",
                    "Icaros 101",
                ),
            ],
        ]
    )

    result = service.list_enrollments_paginated(
        db,
        page=1,
        page_size=20,
        query=None,
        user_id=None,
        course_id=None,
        is_active=None,
    )

    assert result["contract_version"] == "internal-v1"
    assert result["page"] == 1
    assert result["page_size"] == 20
    assert result["total_items"] == 2
    assert result["total_pages"] == 1
    assert result["query"] is None
    assert len(result["enrollments"]) == 2
    assert result["enrollments"][0]["user_email"] == "student@example.com"
    assert result["enrollments"][0]["course_title"] == "Icaros 101"


def test_list_enrollments_paginated_clamps_page() -> None:
    db = FakeSession(
        execute_queue=[
            [(3,)],
            [],
        ]
    )

    result = service.list_enrollments_paginated(
        db,
        page=99,
        page_size=2,
        query="icaros",
        user_id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        is_active=True,
    )

    assert result["page"] == 2
    assert result["total_pages"] == 2
    assert result["query"] == "icaros"
    assert result["is_active"] is True


def test_create_enrollment_persists_record() -> None:
    user = _user()
    course = _course()
    db = FakeSession(scalar_queue=[[user], [course]])

    created = service.create_enrollment(
        db,
        AdminEnrollmentCreate(user_id=user.id, course_id=course.id, is_active=False),
    )

    assert created in db.added
    assert created.user_id == user.id
    assert created.course_id == course.id
    assert created.is_active is False
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_enrollment_raises_user_not_found() -> None:
    db = FakeSession(scalar_queue=[[]])

    with pytest.raises(service.AdminEnrollmentUserNotFoundError):
        service.create_enrollment(
            db,
            AdminEnrollmentCreate(user_id=uuid.uuid4(), course_id=uuid.uuid4(), is_active=True),
        )


def test_create_enrollment_raises_course_not_found() -> None:
    user = _user()
    db = FakeSession(scalar_queue=[[user], []])

    with pytest.raises(service.AdminEnrollmentCourseNotFoundError):
        service.create_enrollment(
            db,
            AdminEnrollmentCreate(user_id=user.id, course_id=uuid.uuid4(), is_active=True),
        )


def test_create_enrollment_raises_duplicate_conflict() -> None:
    user = _user()
    course = _course()
    db = FakeSession(
        scalar_queue=[[user], [course]],
        commit_side_effect=IntegrityError("conflict", None, Exception("uq_enrollments_user_id_course_id")),
    )

    with pytest.raises(service.AdminEnrollmentAlreadyExistsError):
        service.create_enrollment(
            db,
            AdminEnrollmentCreate(user_id=user.id, course_id=course.id, is_active=True),
        )

    assert db.rollback_called is True


def test_update_enrollment_updates_is_active() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    enrollment = _enrollment(user_id, course_id)
    db = FakeSession(scalar_queue=[[enrollment]])

    updated = service.update_enrollment(
        db,
        enrollment.id,
        AdminEnrollmentUpdate(is_active=False),
    )

    assert updated is enrollment
    assert enrollment.is_active is False
    assert db.commit_called is True
    assert db.refresh_called is True


def test_update_enrollment_returns_none_when_missing() -> None:
    db = FakeSession(scalar_queue=[[]])

    result = service.update_enrollment(
        db,
        uuid.uuid4(),
        AdminEnrollmentUpdate(is_active=False),
    )

    assert result is None


def test_delete_enrollment_removes_record() -> None:
    enrollment = _enrollment(uuid.uuid4(), uuid.uuid4())
    db = FakeSession(scalar_queue=[[enrollment]])

    deleted = service.delete_enrollment(db, enrollment.id)

    assert deleted is True
    assert db.deleted == [enrollment]
    assert db.commit_called is True


def test_delete_enrollment_returns_false_when_missing() -> None:
    db = FakeSession(scalar_queue=[[]])

    deleted = service.delete_enrollment(db, uuid.uuid4())

    assert deleted is False
    assert db.deleted == []
    assert db.commit_called is False
