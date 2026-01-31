import uuid
from datetime import datetime, timezone

from app.domains.courses.models import Course
from app.domains.internal_instructor_dashboard import service
from app.domains.instructor_dashboard import service as public_service
from app.domains.lessons.models import Lesson


class FakeResult:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class FakeSession:
    def __init__(self, execute_queue=None):
        self._execute_queue = list(execute_queue or [])

    def execute(self, stmt):
        return FakeResult(self._execute_queue.pop(0))


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=False,
        updated_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )


def _lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Lesson",
        lesson_type="text",
        content={"body": "Contenido"},
        order_index=1,
        is_required=True,
    )


def _queue(course_id: uuid.UUID, lesson: Lesson):
    courses_rows = [(_course(course_id),)]
    lessons_rows = [(course_id, 1, lesson)]
    return [courses_rows, lessons_rows]


def test_internal_instructor_dashboard_wraps_public_service() -> None:
    instructor_id = uuid.uuid4()
    course_id = uuid.uuid4()
    section_id = uuid.uuid4()
    lesson = _lesson(section_id)

    expected = public_service.build_instructor_dashboard(
        FakeSession(execute_queue=_queue(course_id, lesson)),
        instructor_id,
    )
    result = service.build_instructor_dashboard(
        FakeSession(execute_queue=_queue(course_id, lesson)),
        instructor_id,
    )

    assert result["contract_version"] == "internal-v1"
    for key, value in expected.items():
        assert result[key] == value
