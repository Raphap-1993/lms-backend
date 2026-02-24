import uuid
from types import SimpleNamespace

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

    def first(self):
        return self._rows[0] if self._rows else None


class FakeSession:
    def __init__(self, execute_queue=None):
        self._execute_queue = list(execute_queue or [])

    def execute(self, stmt):
        rows = self._execute_queue.pop(0) if self._execute_queue else []
        return FakeResult(rows)


def _enrollment_row(course_id: uuid.UUID, is_active: bool = True) -> SimpleNamespace:
    return SimpleNamespace(course_id=course_id, is_active=is_active)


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


def test_course_partially_completed() -> None:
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

    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=course_id, is_active=True)],
            rows,
        ]
    )
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["course"]["state"] == "in_progress"
    assert result["course"]["progress_percent"] == 50
    assert result["sections"][0]["lessons"][1]["completion_state"] == "in_progress"
    assert result["sections"][0]["lessons"][1]["primary_action"] == "resume"
    assert result["next_lesson"]["lesson_id"] == second.id
    assert result["next_lesson"]["is_locked"] is False
    assert result["contract_version"] == "v1"


def test_course_completed() -> None:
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

    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=course_id, is_active=True)],
            rows,
        ]
    )
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["course"]["state"] == "completed"
    assert result["course"]["progress_percent"] == 100
    assert result["sections"][0]["lessons"][0]["primary_action"] == "none"
    assert result["next_lesson"]["lesson_id"] == second.id


def test_lessons_blocked() -> None:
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

    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=course_id, is_active=True)],
            rows,
        ]
    )
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["course"]["progress_percent"] == 0
    assert result["sections"][0]["lessons"][1]["is_locked"] is True
    assert result["sections"][0]["lessons"][1]["lesson_state"] == "locked"
    assert result["sections"][0]["lessons"][1]["primary_action"] == "none"


def test_enrollment_inactive_raises() -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()

    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=course_id, is_active=False)],
        ]
    )

    with pytest.raises(progress_service.EnrollmentNotActiveError):
        service.get_course_curriculum(db, course_id, enrollment_id)


def test_enrollment_not_found_raises() -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    db = FakeSession(execute_queue=[[]])

    with pytest.raises(progress_service.EnrollmentNotFoundError):
        service.get_course_curriculum(db, course_id, enrollment_id)


def test_enrollment_course_mismatch_raises() -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    other_course_id = uuid.uuid4()
    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=other_course_id, is_active=True)],
        ]
    )

    with pytest.raises(service.EnrollmentCourseMismatchError):
        service.get_course_curriculum(db, course_id, enrollment_id)


def test_section_and_lesson_order() -> None:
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

    db = FakeSession(
        execute_queue=[
            [_enrollment_row(course_id=course_id, is_active=True)],
            rows,
        ]
    )
    result = service.get_course_curriculum(db, course_id, enrollment_id)

    assert result["sections"][0]["id"] == section_one.id
    assert result["sections"][1]["id"] == section_two.id
    assert result["sections"][0]["lessons"][0]["id"] == lesson_one.id
    assert result["sections"][0]["lessons"][1]["id"] == lesson_two.id
    assert result["sections"][1]["lessons"][0]["id"] == lesson_three.id
