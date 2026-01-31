import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.courses.models import Course
from app.domains.enrollments import service
from app.domains.enrollments.schemas import EnrollmentCreate
from app.domains.users.models import User


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_queue=None, commit_side_effect=None):
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_queue = list(scalar_queue or [])
        self._commit_side_effect = commit_side_effect

    def add(self, obj):
        self.added.append(obj)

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


class _FakeDiag:
    def __init__(self, constraint_name: str):
        self.constraint_name = constraint_name


class _FakeOrig:
    def __init__(self, constraint_name: str):
        self.diag = _FakeDiag(constraint_name)


def _integrity_error(constraint_name: str) -> IntegrityError:
    return IntegrityError("stmt", {}, _FakeOrig(constraint_name))


def _user(user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        email="user@example.com",
        hashed_password="hashed",
    )


def _course(course_id: uuid.UUID | None = None) -> Course:
    return Course(
        id=course_id or uuid.uuid4(),
        title="Course",
        description=None,
        is_published=False,
    )


def test_enroll_user_in_course() -> None:
    user = _user()
    course = _course()
    db = FakeSession(scalar_queue=[[user], [course]])
    enrollment_in = EnrollmentCreate(user_id=user.id, course_id=course.id)

    enrollment = service.enroll_user_in_course(db, enrollment_in)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert enrollment.user_id == user.id
    assert enrollment.course_id == course.id


def test_prevent_duplicate_enrollment() -> None:
    user = _user()
    course = _course()
    db = FakeSession(
        scalar_queue=[[user], [course]],
        commit_side_effect=_integrity_error("uq_enrollments_user_id_course_id"),
    )
    enrollment_in = EnrollmentCreate(user_id=user.id, course_id=course.id)

    with pytest.raises(service.EnrollmentAlreadyExistsError):
        service.enroll_user_in_course(db, enrollment_in)

    assert db.rollback_called is True


def test_list_courses_for_user() -> None:
    user = _user()
    courses = [_course(), _course()]
    db = FakeSession(scalar_queue=[[user], courses])

    result = service.list_courses_for_user(db, user.id)

    assert result == courses


def test_list_users_for_course() -> None:
    course = _course()
    users = [_user(), _user()]
    db = FakeSession(scalar_queue=[[course], users])

    result = service.list_users_for_course(db, course.id)

    assert result == users


def test_enroll_fails_with_invalid_user() -> None:
    course = _course()
    db = FakeSession(scalar_queue=[[], [course]])
    enrollment_in = EnrollmentCreate(user_id=uuid.uuid4(), course_id=course.id)

    with pytest.raises(service.UserNotFoundError):
        service.enroll_user_in_course(db, enrollment_in)
