import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.courses.models import Course
from app.domains.internal_admin_courses import service
from app.domains.internal_admin_courses.schemas import AdminCourseCreate, AdminCourseUpdate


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


def _course(is_published: bool = False) -> Course:
    return Course(
        id=uuid.uuid4(),
        title="Course title",
        description="Course description",
        is_published=is_published,
        owner_id=uuid.uuid4(),
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
    )


def test_list_courses_paginated_returns_expected_payload() -> None:
    first = _course(is_published=True)
    second = _course(is_published=False)
    db = FakeSession(
        scalar_items=[first, second],
        execute_queue=[[(2,)]],
    )

    result = service.list_courses_paginated(db, page=1, page_size=20, query=None)

    assert result["contract_version"] == "internal-v1"
    assert result["page"] == 1
    assert result["page_size"] == 20
    assert result["total_items"] == 2
    assert result["total_pages"] == 1
    assert result["query"] is None
    assert result["courses"] == [first, second]


def test_get_course_returns_match_when_present() -> None:
    current = _course()
    db = FakeSession(scalar_items=[current])

    found = service.get_course(db, current.id)

    assert found is current


def test_get_course_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    found = service.get_course(db, uuid.uuid4())

    assert found is None


def test_list_courses_paginated_clamps_page() -> None:
    first = _course()
    db = FakeSession(
        scalar_items=[first],
        execute_queue=[[(3,)]],
    )

    result = service.list_courses_paginated(db, page=99, page_size=2, query="retreat")

    assert result["page"] == 2
    assert result["total_pages"] == 2
    assert result["query"] == "retreat"


def test_create_course_normalizes_description_and_persists() -> None:
    db = FakeSession()

    created = service.create_course(
        db,
        AdminCourseCreate(
            title="  New Course  ",
            description="   ",
            is_published=False,
        ),
        owner_id=uuid.uuid4(),
    )

    assert created in db.added
    assert created.title == "New Course"
    assert created.description is None
    assert created.is_published is False
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_course_rejects_published_flag_without_content() -> None:
    db = FakeSession()

    with pytest.raises(service.AdminCoursePublishValidationError):
        service.create_course(
            db,
            AdminCourseCreate(
                title="Published course",
                description=None,
                is_published=True,
            ),
            owner_id=uuid.uuid4(),
        )

    assert db.commit_called is False


def test_create_course_rolls_back_on_integrity_error() -> None:
    db = FakeSession(commit_side_effect=IntegrityError("conflict", None, None))

    with pytest.raises(service.AdminCoursePersistenceError):
        service.create_course(
            db,
            AdminCourseCreate(
                title="Course",
                description=None,
                is_published=False,
            ),
            owner_id=uuid.uuid4(),
        )

    assert db.rollback_called is True


def test_update_course_updates_admin_fields() -> None:
    current = _course(is_published=False)
    db = FakeSession(scalar_items=[current], execute_queue=[[(1,)], [(1,)], [(1,)]])

    updated = service.update_course(
        db,
        current.id,
        AdminCourseUpdate(
            title=" Updated Course ",
            description=" Updated description ",
            is_published=True,
        ),
    )

    assert updated is current
    assert current.title == "Updated Course"
    assert current.description == "Updated description"
    assert current.is_published is True
    assert db.commit_called is True


def test_update_course_rejects_publish_when_not_ready() -> None:
    current = _course(is_published=False)
    db = FakeSession(scalar_items=[current], execute_queue=[[(1,)], [(0,)], [(1,)]])

    with pytest.raises(service.AdminCoursePublishValidationError):
        service.update_course(
            db,
            current.id,
            AdminCourseUpdate(is_published=True),
        )

    assert db.commit_called is False


def test_get_course_readiness_counts() -> None:
    db = FakeSession(execute_queue=[[(2,)], [(5,)], [(3,)]])

    result = service.get_course_readiness(db, uuid.uuid4())

    assert result == {
        "sections_count": 2,
        "lessons_count": 5,
        "quizzes_count": 3,
        "is_publishable": True,
    }


def test_update_course_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.update_course(
        db,
        uuid.uuid4(),
        AdminCourseUpdate(title="Any"),
    )

    assert result is None


def test_delete_course_removes_record() -> None:
    current = _course()
    db = FakeSession(scalar_items=[current])

    deleted = service.delete_course(db, current.id)

    assert deleted is True
    assert db.deleted == [current]
    assert db.commit_called is True


def test_delete_course_returns_false_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    deleted = service.delete_course(db, uuid.uuid4())

    assert deleted is False
    assert db.deleted == []
    assert db.commit_called is False


def test_delete_course_rolls_back_on_integrity_error() -> None:
    current = _course()
    db = FakeSession(
        scalar_items=[current],
        commit_side_effect=IntegrityError("delete-failed", None, None),
    )

    with pytest.raises(service.AdminCoursePersistenceError):
        service.delete_course(db, current.id)

    assert db.rollback_called is True
