import uuid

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
        content={"provider": "cloudflare_stream"},
        order_index=order_index,
        is_required=True,
    )


def test_lesson_completed_goes_to_next_unlocked() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")
    third = _lesson(section.id, 3, "Lesson 3")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
        (section.order_index, third, None),
    ]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=second.id,
        action="lesson_completed",
        completion_state="completed",
        lesson_state="completed",
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == third.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "lesson_completed"


def test_lesson_completed_last_goes_to_curriculum() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    rows = [
        (section.order_index, first, True),
        (section.order_index, second, True),
    ]

    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    decision = service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=second.id,
        action="lesson_completed",
        completion_state="completed",
        lesson_state="completed",
    )

    assert decision["destination"] == "course_curriculum"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "course_completed"


def test_lesson_exited_goes_to_curriculum() -> None:
    course_id = uuid.uuid4()
    decision = service.student_journey_decision(
        FakeSession(),
        enrollment_id=uuid.uuid4(),
        course_id=course_id,
        current_lesson_id=None,
        action="lesson_exited",
        completion_state="not_started",
        lesson_state="unlocked",
    )

    assert decision["destination"] == "course_curriculum"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "manual_exit"


def test_course_opened_in_progress_returns_current() -> None:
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

    decision = service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=second.id,
        action="course_opened",
        completion_state="in_progress",
        lesson_state="unlocked",
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == second.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "resume"


def test_course_opened_without_progress_returns_next_unlocked() -> None:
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

    decision = service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=None,
        action="course_opened",
        completion_state="not_started",
        lesson_state="unlocked",
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == first.id
    assert decision["course_id"] == course_id
    assert decision["reason"] == "resume"


def test_never_returns_locked_lesson() -> None:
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

    decision = service.student_journey_decision(
        db,
        enrollment_id=enrollment.id,
        course_id=course_id,
        current_lesson_id=second.id,
        action="course_opened",
        completion_state="in_progress",
        lesson_state="locked",
    )

    assert decision["destination"] == "lesson_player"
    assert decision["lesson_id"] == first.id
    assert decision["course_id"] == course_id


def test_dashboard_opened_returns_dashboard() -> None:
    course_id = uuid.uuid4()
    decision = service.student_journey_decision(
        FakeSession(),
        enrollment_id=uuid.uuid4(),
        course_id=course_id,
        current_lesson_id=None,
        action="dashboard_opened",
        completion_state="not_started",
        lesson_state="unlocked",
    )

    assert decision["destination"] == "dashboard"
    assert decision["lesson_id"] is None
    assert decision["course_id"] == course_id
    assert decision["reason"] == "manual_exit"
