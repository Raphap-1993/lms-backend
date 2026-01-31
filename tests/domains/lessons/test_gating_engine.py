import uuid

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.lessons import service
from app.domains.sections.models import Section


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeExecuteResult:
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
        return FakeExecuteResult(self._rows)


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description=None,
        is_published=False,
    )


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
        title=f"Section {order_index}",
        order_index=order_index,
    )


def _lesson(
    section_id: uuid.UUID,
    order_index: int,
    lesson_type: str,
    is_required: bool,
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
        title=f"Lesson {order_index}",
        lesson_type=lesson_type,
        content=content,
        order_index=order_index,
        is_required=is_required,
    )


def test_first_lesson_unlocked() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    section = _section(course_id, 1)
    lesson = _lesson(section.id, 1, "video", True)

    rows = [(lesson, section.order_index, None)]
    db = FakeSession(scalar_queue=[[enrollment], [course]], rows=rows)

    result = service.list_lessons_with_gating(db, enrollment.id)

    assert result[0]["is_locked"] is False


def test_second_lesson_locked_when_previous_required_not_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "video", True)
    second = _lesson(section.id, 2, "text", True)

    rows = [
        (first, section.order_index, False),
        (second, section.order_index, None),
    ]
    db = FakeSession(scalar_queue=[[enrollment], [course]], rows=rows)

    result = service.list_lessons_with_gating(db, enrollment.id)

    assert result[0]["is_locked"] is False
    assert result[1]["is_locked"] is True


def test_unlock_after_previous_required_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    section = _section(course_id, 1)
    first = _lesson(section.id, 1, "video", True)
    second = _lesson(section.id, 2, "text", True)

    rows = [
        (first, section.order_index, True),
        (second, section.order_index, None),
    ]
    db = FakeSession(scalar_queue=[[enrollment], [course]], rows=rows)

    result = service.list_lessons_with_gating(db, enrollment.id)

    assert result[1]["is_locked"] is False


def test_optional_lessons_do_not_block() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    section = _section(course_id, 1)
    optional = _lesson(section.id, 1, "text", False)
    required = _lesson(section.id, 2, "video", True)

    rows = [
        (optional, section.order_index, None),
        (required, section.order_index, None),
    ]
    db = FakeSession(scalar_queue=[[enrollment], [course]], rows=rows)

    result = service.list_lessons_with_gating(db, enrollment.id)

    assert result[0]["is_locked"] is False
    assert result[1]["is_locked"] is False


def test_quiz_not_approved_keeps_next_required_locked() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    section = _section(course_id, 1)
    quiz = _lesson(section.id, 1, "quiz", True)
    next_required = _lesson(section.id, 2, "video", True)

    rows = [
        (quiz, section.order_index, False),
        (next_required, section.order_index, None),
    ]
    db = FakeSession(scalar_queue=[[enrollment], [course]], rows=rows)

    result = service.list_lessons_with_gating(db, enrollment.id)

    assert result[0]["is_completed"] is False
    assert result[1]["is_locked"] is True
