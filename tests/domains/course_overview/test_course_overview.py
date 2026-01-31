import uuid

import pytest

from app.domains.courses.models import Course
from app.domains.course_overview import service
from app.domains.lessons.models import Lesson
from app.domains.progress import service as progress_service
from app.domains.sections.models import Section


class FakeResult:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class FakeSession:
    def __init__(self, execute_rows=None):
        self._execute_rows = list(execute_rows or [])

    def execute(self, stmt):
        return FakeResult(self._execute_rows)


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=True,
    )


def _section(course_id: uuid.UUID, order_index: int) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title=f"Section {order_index}",
        order_index=order_index,
    )


def _lesson(
    section_id: uuid.UUID,
    order_index: int,
    title: str,
    is_required: bool,
    lesson_type: str = "video",
) -> Lesson:
    content = {"embed_url": "https://player.example.com"}
    if lesson_type == "text":
        content = {"body": "Contenido"}
    if lesson_type == "quiz":
        content = {
            "questions": [
                {
                    "id": str(uuid.uuid4()),
                    "type": "multiple_choice",
                    "question": "¿Qué es X?",
                    "options": ["A", "B", "C"],
                    "correct_answer": "B",
                }
            ],
            "passing_score": 70,
        }
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type=lesson_type,
        content=content,
        order_index=order_index,
        is_required=is_required,
    )


def test_course_without_progress_first_lesson_current(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1", True)
    second = _lesson(section.id, 2, "Lesson 2", True)

    rows = [
        (course, section, first, None),
        (course, section, second, None),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 0,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_overview(db, course_id, enrollment_id)

    assert result["current_lesson_id"] == first.id
    assert result["sections"][0]["lessons"][0]["is_current"] is True
    assert result["sections"][0]["lessons"][1]["is_locked"] is True


def test_progress_partial_next_lesson_current(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1", True)
    second = _lesson(section.id, 2, "Lesson 2", True)

    rows = [
        (course, section, first, True),
        (course, section, second, None),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 50,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_overview(db, course_id, enrollment_id)

    assert result["current_lesson_id"] == second.id
    assert result["sections"][0]["lessons"][1]["is_current"] is True


def test_gating_applied_correctly(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1", True)
    second = _lesson(section.id, 2, "Lesson 2", True)

    rows = [
        (course, section, first, False),
        (course, section, second, None),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 0,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_overview(db, course_id, enrollment_id)

    assert result["sections"][0]["lessons"][1]["is_locked"] is True


def test_course_completed_no_current(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "Lesson 1", True)
    second = _lesson(section.id, 2, "Lesson 2", True)

    rows = [
        (course, section, first, True),
        (course, section, second, True),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 100,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_overview(db, course_id, enrollment_id)

    assert result["current_lesson_id"] is None


def test_invalid_enrollment_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()

    def _raise(*args, **kwargs):
        raise progress_service.EnrollmentNotFoundError

    monkeypatch.setattr(progress_service, "calculate_course_progress", _raise)

    db = FakeSession(execute_rows=[])

    with pytest.raises(progress_service.EnrollmentNotFoundError):
        service.get_course_overview(db, course_id, enrollment_id)
