import uuid

import pytest

from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.navigation_read import service as navigation_read_service
from app.domains.sections.models import Section
from app.domains.student_entry import service as student_entry_service


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeResult:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class FakeSession:
    def __init__(self, scalar_queue=None, rows=None):
        self._scalar_queue = list(scalar_queue or [])
        self._rows = list(rows or [])
        self._default_scalar = None

    def scalars(self, stmt):
        if self._scalar_queue:
            items = self._scalar_queue.pop(0)
            if self._default_scalar is None:
                self._default_scalar = list(items)
            return FakeScalarResult(items)
        if self._default_scalar is not None:
            return FakeScalarResult(self._default_scalar)
        return FakeScalarResult([])

    def execute(self, stmt):
        return FakeResult(self._rows)


def _enrollment(course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id,
        is_active=True,
    )


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=1,
    )


def _lesson(section_id: uuid.UUID, order_index: int, title: str) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type="video",
        content={"embed_url": "https://player.example.com"},
        order_index=order_index,
        is_required=True,
    )


def test_consistency_with_navigation_decision(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
    ]

    def _dashboard(_db, _user_id):
        return {
            "summary": {
                "total_courses": 1,
                "completed_courses": 0,
                "in_progress_courses": 1,
            }
        }

    def _curriculum(_db, _course_id, _enrollment_id):
        return {
            "course": {"progress_percent": 50},
            "sections": [
                {
                    "lessons": [
                        {"id": first.id, "title": first.title, "is_locked": False},
                        {"id": second.id, "title": second.title, "is_locked": False},
                    ]
                }
            ],
        }

    monkeypatch.setattr("app.domains.dashboard.service.build_dashboard", _dashboard)
    monkeypatch.setattr("app.domains.course_curriculum.service.get_course_curriculum", _curriculum)

    db_entry = FakeSession(scalar_queue=[[enrollment]], rows=rows)
    entry = student_entry_service.get_student_entry(db_entry, course_id)

    db_nav = FakeSession(scalar_queue=[[enrollment]], rows=rows)
    navigation = navigation_read_service.decide_navigation(
        db_nav,
        event="course_opened",
        course_id=course_id,
        lesson_id=None,
    )

    assert entry["destination"] == navigation["destination"]
    assert entry["lesson"]["lesson_id"] == navigation["lesson_id"]
    assert entry["reason"] == navigation["reason"]


def test_no_blocked_lesson_returned(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
    ]

    def _dashboard(_db, _user_id):
        return {"summary": {"total_courses": 1, "completed_courses": 0, "in_progress_courses": 1}}

    def _curriculum(_db, _course_id, _enrollment_id):
        return {
            "course": {"progress_percent": 50},
            "sections": [
                {
                    "lessons": [
                        {"id": first.id, "title": first.title, "is_locked": False},
                        {"id": second.id, "title": second.title, "is_locked": True},
                    ]
                }
            ],
        }

    monkeypatch.setattr("app.domains.dashboard.service.build_dashboard", _dashboard)
    monkeypatch.setattr("app.domains.course_curriculum.service.get_course_curriculum", _curriculum)

    db_entry = FakeSession(scalar_queue=[[enrollment]], rows=rows)
    entry = student_entry_service.get_student_entry(db_entry, course_id)

    assert entry["lesson"] is None


def test_stable_output_same_input(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
    ]

    def _dashboard(_db, _user_id):
        return {"summary": {"total_courses": 1, "completed_courses": 0, "in_progress_courses": 1}}

    def _curriculum(_db, _course_id, _enrollment_id):
        return {
            "course": {"progress_percent": 50},
            "sections": [
                {
                    "lessons": [
                        {"id": first.id, "title": first.title, "is_locked": False},
                        {"id": second.id, "title": second.title, "is_locked": False},
                    ]
                }
            ],
        }

    monkeypatch.setattr("app.domains.dashboard.service.build_dashboard", _dashboard)
    monkeypatch.setattr("app.domains.course_curriculum.service.get_course_curriculum", _curriculum)

    db_first = FakeSession(scalar_queue=[[enrollment]], rows=rows)
    db_second = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    first_entry = student_entry_service.get_student_entry(db_first, course_id)
    second_entry = student_entry_service.get_student_entry(db_second, course_id)

    assert first_entry == second_entry
