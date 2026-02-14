import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.course_instructors.models import CourseInstructor
from app.domains.internal_admin_course_instructors import service


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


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


def test_list_course_instructors_raises_404_when_course_missing() -> None:
    db = FakeSession(scalar_queue=[[]])

    with pytest.raises(service.AdminCourseInstructorCourseNotFoundError):
        service.list_course_instructors(db, uuid.uuid4())


def test_assign_instructor_persists_assignment() -> None:
    course_id = uuid.uuid4()
    instructor_id = uuid.uuid4()
    admin_id = uuid.uuid4()
    db = FakeSession(
        scalar_queue=[[(course_id,)]],
        execute_queue=[[(instructor_id, "instructor", True)]],
    )

    created = service.assign_instructor(
        db,
        course_id=course_id,
        instructor_id=instructor_id,
        assigned_by=admin_id,
    )

    assert created in db.added
    assert created.course_id == course_id
    assert created.instructor_id == instructor_id
    assert created.assigned_by == admin_id
    assert db.commit_called is True
    assert db.refresh_called is True


def test_assign_instructor_rejects_non_instructor_role() -> None:
    course_id = uuid.uuid4()
    user_id = uuid.uuid4()
    db = FakeSession(
        scalar_queue=[[(course_id,)]],
        execute_queue=[[(user_id, "student", True)]],
    )

    with pytest.raises(service.AdminCourseInstructorInvalidRoleError):
        service.assign_instructor(
            db,
            course_id=course_id,
            instructor_id=user_id,
            assigned_by=None,
        )

    assert db.commit_called is False


def test_assign_instructor_raises_conflict_on_duplicate() -> None:
    course_id = uuid.uuid4()
    instructor_id = uuid.uuid4()
    db = FakeSession(
        scalar_queue=[[(course_id,)]],
        execute_queue=[[(instructor_id, "instructor", True)]],
        commit_side_effect=IntegrityError(
            "conflict",
            None,
            Exception("uq_course_instructors_course_id_instructor_id"),
        ),
    )

    with pytest.raises(service.AdminCourseInstructorAlreadyAssignedError):
        service.assign_instructor(
            db,
            course_id=course_id,
            instructor_id=instructor_id,
            assigned_by=None,
        )

    assert db.rollback_called is True


def test_remove_instructor_deletes_assignment() -> None:
    course_id = uuid.uuid4()
    instructor_id = uuid.uuid4()
    assignment = CourseInstructor(
        id=uuid.uuid4(),
        course_id=course_id,
        instructor_id=instructor_id,
        assigned_by=None,
        assigned_at=datetime(2026, 2, 6, tzinfo=timezone.utc),
    )
    db = FakeSession(scalar_queue=[[assignment]])

    removed = service.remove_instructor(db, course_id=course_id, instructor_id=instructor_id)

    assert removed is True
    assert db.deleted == [assignment]
    assert db.commit_called is True


def test_remove_instructor_returns_false_when_missing() -> None:
    db = FakeSession(scalar_queue=[[]])

    removed = service.remove_instructor(db, course_id=uuid.uuid4(), instructor_id=uuid.uuid4())

    assert removed is False
    assert db.deleted == []
    assert db.commit_called is False

