import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.internal_admin_sections import service
from app.domains.internal_admin_sections.schemas import AdminSectionCreate, AdminSectionUpdate
from app.domains.sections.models import Section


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


def _section() -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Section title",
        order_index=1,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
    )


def test_list_sections_paginated_returns_expected_payload() -> None:
    first = _section()
    second = _section()
    db = FakeSession(
        scalar_items=[first, second],
        execute_queue=[[(2,)]],
    )

    result = service.list_sections_paginated(db, page=1, page_size=20, query=None, course_id=None)

    assert result["contract_version"] == "internal-v1"
    assert result["page"] == 1
    assert result["page_size"] == 20
    assert result["total_items"] == 2
    assert result["total_pages"] == 1
    assert result["query"] is None
    assert result["sections"] == [first, second]


def test_list_sections_paginated_clamps_page() -> None:
    section = _section()
    db = FakeSession(
        scalar_items=[section],
        execute_queue=[[(3,)]],
    )

    result = service.list_sections_paginated(
        db,
        page=99,
        page_size=2,
        query="intro",
        course_id=section.course_id,
    )

    assert result["page"] == 2
    assert result["total_pages"] == 2
    assert result["query"] == "intro"
    assert result["course_id"] == section.course_id


def test_create_section_normalizes_title_and_persists() -> None:
    db = FakeSession()
    course_id = uuid.uuid4()

    created = service.create_section(
        db,
        AdminSectionCreate(
            course_id=course_id,
            title="  New Section  ",
            order_index=2,
        ),
    )

    assert created in db.added
    assert created.title == "New Section"
    assert created.course_id == course_id
    assert created.order_index == 2
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_section_assigns_next_order_when_missing() -> None:
    db = FakeSession(execute_queue=[[(4,)]])
    course_id = uuid.uuid4()

    created = service.create_section(
        db,
        AdminSectionCreate(
            course_id=course_id,
            title="  Auto order section  ",
        ),
    )

    assert created in db.added
    assert created.title == "Auto order section"
    assert created.course_id == course_id
    assert created.order_index == 5
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_section_raises_order_conflict() -> None:
    db = FakeSession(
        commit_side_effect=IntegrityError("conflict", None, Exception("uq_sections_course_id_order_index"))
    )

    with pytest.raises(service.AdminSectionOrderConflictError):
        service.create_section(
            db,
            AdminSectionCreate(
                course_id=uuid.uuid4(),
                title="Section",
                order_index=1,
            ),
        )

    assert db.rollback_called is True


def test_create_section_raises_course_not_found() -> None:
    db = FakeSession(
        commit_side_effect=IntegrityError("fk", None, Exception("fk_sections_course_id_courses"))
    )

    with pytest.raises(service.AdminSectionCourseNotFoundError):
        service.create_section(
            db,
            AdminSectionCreate(
                course_id=uuid.uuid4(),
                title="Section",
                order_index=1,
            ),
        )

    assert db.rollback_called is True


def test_update_section_updates_admin_fields() -> None:
    current = _section()
    db = FakeSession(scalar_items=[current])

    updated = service.update_section(
        db,
        current.id,
        AdminSectionUpdate(
            title=" Updated Section ",
            order_index=4,
        ),
    )

    assert updated is current
    assert current.title == "Updated Section"
    assert current.order_index == 4
    assert db.commit_called is True


def test_update_section_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.update_section(
        db,
        uuid.uuid4(),
        AdminSectionUpdate(title="Any"),
    )

    assert result is None


def test_delete_section_removes_record() -> None:
    current = _section()
    db = FakeSession(scalar_items=[current])

    deleted = service.delete_section(db, current.id)

    assert deleted is True
    assert db.deleted == [current]
    assert db.commit_called is True


def test_delete_section_returns_false_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    deleted = service.delete_section(db, uuid.uuid4())

    assert deleted is False
    assert db.deleted == []
    assert db.commit_called is False


def test_delete_section_rolls_back_on_integrity_error() -> None:
    current = _section()
    db = FakeSession(
        scalar_items=[current],
        commit_side_effect=IntegrityError("delete-failed", None, None),
    )

    with pytest.raises(service.AdminSectionPersistenceError):
        service.delete_section(db, current.id)

    assert db.rollback_called is True
