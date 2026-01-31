import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.sections import service
from app.domains.sections.models import Section
from app.domains.sections.schemas import SectionCreate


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


class _FakeDiag:
    def __init__(self, constraint_name: str):
        self.constraint_name = constraint_name


class _FakeOrig:
    def __init__(self, constraint_name: str):
        self.diag = _FakeDiag(constraint_name)


def _integrity_error(constraint_name: str) -> IntegrityError:
    return IntegrityError("stmt", {}, _FakeOrig(constraint_name))


def test_create_section_persists_and_returns_section() -> None:
    db = FakeSession()
    course_id = uuid.uuid4()
    section_in = SectionCreate(course_id=course_id, title="Intro", order_index=1)

    section = service.create_section(db, section_in)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert db.added == [section]
    assert section.course_id == course_id
    assert section.title == section_in.title
    assert section.order_index == section_in.order_index


def test_create_section_conflict_on_order_index() -> None:
    db = FakeSession(
        commit_side_effect=_integrity_error("uq_sections_course_id_order_index")
    )
    section_in = SectionCreate(course_id=uuid.uuid4(), title="Intro", order_index=1)

    with pytest.raises(service.SectionOrderIndexConflictError):
        service.create_section(db, section_in)

    assert db.rollback_called is True


def test_create_section_invalid_course_id() -> None:
    db = FakeSession(commit_side_effect=_integrity_error("fk_sections_course_id_courses"))
    section_in = SectionCreate(course_id=uuid.uuid4(), title="Intro", order_index=1)

    with pytest.raises(service.CourseNotFoundError):
        service.create_section(db, section_in)

    assert db.rollback_called is True


def test_get_section_by_id_returns_section() -> None:
    section = Section(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Intro",
        order_index=1,
    )
    db = FakeSession(scalar_items=[section])

    result = service.get_section_by_id(db, section.id)

    assert result is section


def test_list_sections_by_course_orders_by_index() -> None:
    course_id = uuid.uuid4()
    sections = [
        Section(
            id=uuid.uuid4(),
            course_id=course_id,
            title="Second",
            order_index=2,
        ),
        Section(
            id=uuid.uuid4(),
            course_id=course_id,
            title="First",
            order_index=1,
        ),
    ]
    db = FakeSession(scalar_items=sections)

    result = service.list_sections_by_course(db, course_id)

    assert [section.order_index for section in result] == [1, 2]
