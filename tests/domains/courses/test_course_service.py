import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.courses import service
from app.domains.courses.models import Course
from app.domains.courses.schemas import CourseCreate


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_items=None, commit_side_effect=None):
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_items = scalar_items or []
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
        return FakeScalarResult(self._scalar_items)


def test_course_create_defaults() -> None:
    course_in = CourseCreate(title="Intro to Testing")

    assert course_in.description is None
    assert course_in.is_published is False


def test_create_course_persists_and_returns_course() -> None:
    db = FakeSession()
    course_in = CourseCreate(title="Python 101", description="Basics", is_published=False)

    course = service.create_course(db, course_in)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert db.added == [course]
    assert course.title == course_in.title
    assert course.description == course_in.description
    assert course.is_published is False


def test_create_course_rolls_back_on_integrity_error() -> None:
    db = FakeSession(commit_side_effect=IntegrityError("conflict", None, None))
    course_in = CourseCreate(title="Python 101")

    with pytest.raises(service.CourseAlreadyExistsError):
        service.create_course(db, course_in)

    assert db.rollback_called is True


def test_get_course_returns_course_when_found() -> None:
    course = Course(
        id=uuid.uuid4(),
        title="SQL Basics",
        description=None,
        is_published=True,
    )
    db = FakeSession(scalar_items=[course])

    result = service.get_course(db, course.id)

    assert result is course


def test_get_course_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.get_course(db, uuid.uuid4())

    assert result is None


def test_list_courses_returns_all_courses() -> None:
    courses = [
        Course(id=uuid.uuid4(), title="Course A", description=None, is_published=False),
        Course(id=uuid.uuid4(), title="Course B", description=None, is_published=True),
    ]
    db = FakeSession(scalar_items=courses)

    result = service.list_courses(db)

    assert result == courses
