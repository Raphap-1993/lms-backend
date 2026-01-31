import uuid

from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.navigation_read import service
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


def _enrollment(course_id: uuid.UUID, is_active: bool = True) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id,
        is_active=is_active,
    )


def _section(course_id: uuid.UUID, order_index: int) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title=f"Section {order_index}",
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


def test_lesson_completed_goes_to_next_lesson() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, None),
        (section.order_index, second, None),
    ]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.decide_navigation(
        db,
        event="lesson_completed",
        course_id=course_id,
        lesson_id=first.id,
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == second.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "lesson_completed"
    assert decision["contract_version"] == "v1"


def test_lesson_completed_course_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")

    rows = [(section.order_index, first, None)]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.decide_navigation(
        db,
        event="lesson_completed",
        course_id=course_id,
        lesson_id=first.id,
    )

    assert decision["destination"] == "course_curriculum"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "course_completed"
    assert decision["contract_version"] == "v1"


def test_lesson_exited_goes_to_curriculum() -> None:
    course_id = uuid.uuid4()
    decision = service.decide_navigation(
        FakeSession(),
        event="lesson_exited",
        course_id=course_id,
        lesson_id=None,
    )

    assert decision["destination"] == "course_curriculum"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "manual_exit"
    assert decision["contract_version"] == "v1"


def test_course_opened_resumes_in_progress() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
    ]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.decide_navigation(
        db,
        event="course_opened",
        course_id=course_id,
        lesson_id=second.id,
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == second.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "resume"
    assert decision["contract_version"] == "v1"


def test_course_opened_goes_to_next_unlocked() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, None),
        (section.order_index, second, None),
    ]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.decide_navigation(
        db,
        event="course_opened",
        course_id=course_id,
        lesson_id=None,
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == first.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "resume"
    assert decision["contract_version"] == "v1"


def test_dashboard_opened_returns_dashboard() -> None:
    course_id = uuid.uuid4()
    decision = service.decide_navigation(
        FakeSession(),
        event="dashboard_opened",
        course_id=course_id,
        lesson_id=None,
    )

    assert decision["destination"] == "dashboard"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "manual_exit"
    assert decision["contract_version"] == "v1"


def test_locked_returns_curriculum() -> None:
    course_id = uuid.uuid4()
    decision = service.decide_navigation(
        FakeSession(),
        event="course_opened",
        course_id=course_id,
        lesson_id=None,
    )

    assert decision["destination"] == "course_curriculum"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "locked"
    assert decision["contract_version"] == "v1"
