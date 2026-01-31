import uuid

import pytest

from app.domains.courses.models import Course
from app.domains.course_curriculum import service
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


def _section(course_id: uuid.UUID, order_index: int, title: str) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title=title,
        order_index=order_index,
    )


def _lesson(
    section_id: uuid.UUID,
    order_index: int,
    title: str,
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
                    "question": "Que es X?",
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
        is_required=True,
    )


def test_course_partially_completed(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1, "Section 1")
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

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
            "total_required_lessons": 2,
            "completed_required_lessons": 1,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["course"]["state"] == "in_progress"
    assert result["course"]["progress_percent"] == 50
    assert result["sections"][0]["lessons"][1]["completion_state"] == "in_progress"
    assert result["sections"][0]["lessons"][1]["primary_action"] == "resume"
    assert result["next_lesson"]["lesson_id"] == second.id
    assert result["next_lesson"]["is_locked"] is False
    assert result["contract_version"] == "v1"


def test_course_completed(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1, "Section 1")
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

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
            "total_required_lessons": 2,
            "completed_required_lessons": 2,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["course"]["state"] == "completed"
    assert result["sections"][0]["lessons"][0]["primary_action"] == "none"
    assert result["next_lesson"]["lesson_id"] == second.id


def test_lessons_blocked(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section = _section(course_id, 1, "Section 1")
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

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
            "total_required_lessons": 2,
            "completed_required_lessons": 0,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["sections"][0]["lessons"][1]["is_locked"] is True
    assert result["sections"][0]["lessons"][1]["lesson_state"] == "locked"
    assert result["sections"][0]["lessons"][1]["primary_action"] == "none"


def test_enrollment_inactive_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()

    def _raise(*args, **kwargs):
        raise progress_service.EnrollmentNotActiveError

    monkeypatch.setattr(progress_service, "calculate_course_progress", _raise)

    db = FakeSession(execute_rows=[])

    with pytest.raises(progress_service.EnrollmentNotActiveError):
        service.get_course_curriculum(db, course_id, enrollment_id)


def test_section_and_lesson_order(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course = _course(course_id)
    section_one = _section(course_id, 1, "Section 1")
    section_two = _section(course_id, 2, "Section 2")
    lesson_one = _lesson(section_one.id, 1, "Lesson 1")
    lesson_two = _lesson(section_one.id, 2, "Lesson 2")
    lesson_three = _lesson(section_two.id, 1, "Lesson 3")

    rows = [
        (course, section_one, lesson_one, True),
        (course, section_one, lesson_two, True),
        (course, section_two, lesson_three, None),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 50,
            "total_required_lessons": 3,
            "completed_required_lessons": 2,
        },
    )

    db = FakeSession(execute_rows=rows)
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["sections"][0]["id"] == section_one.id
    assert result["sections"][1]["id"] == section_two.id
    assert result["sections"][0]["lessons"][0]["id"] == lesson_one.id
    assert result["sections"][0]["lessons"][1]["id"] == lesson_two.id
    assert result["sections"][1]["lessons"][0]["id"] == lesson_three.id
