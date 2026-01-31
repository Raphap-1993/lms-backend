import uuid

from app.core.observability import reset_correlation_id, set_correlation_id
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.navigation import service
from app.domains.sections.models import Section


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

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)

    def execute(self, stmt):
        return FakeResult(self._rows)


def _enrollment(course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id,
        is_active=True,
    )


def _section(course_id: uuid.UUID, order_index: int) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=order_index,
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


def test_navigation_logs_correlation_id(monkeypatch) -> None:
    captured = {}

    def _fake_log(level, message, **fields):
        if message == "navigation_decision":
            captured.update(fields)

    monkeypatch.setattr("app.domains.navigation.service.log_structured", _fake_log)

    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")

    rows = [(section.order_index, first, None)]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)
    token = set_correlation_id("cid-nav")

    service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=first.id,
        action="lesson_completed",
        completion_state="completed",
        lesson_state="completed",
    )

    reset_correlation_id(token)

    assert captured["correlation_id"] == "cid-nav"
