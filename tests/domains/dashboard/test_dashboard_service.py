import uuid
from datetime import datetime, timezone

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.dashboard import service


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
        is_published=True,
    )


def _enrollment(user_id: uuid.UUID, course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=user_id,
        course_id=course_id,
        is_active=True,
        enrolled_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )


def _lesson(
    section_id: uuid.UUID,
    order_index: int,
    lesson_type: str,
    is_required: bool,
    title_suffix: str,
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
        title=f"Lesson {title_suffix}",
        lesson_type=lesson_type,
        content=content,
        order_index=order_index,
        is_required=is_required,
    )


def test_dashboard_empty_when_no_enrollments() -> None:
    db = FakeSession(execute_queue=[[]])

    result = service.build_dashboard(db, uuid.uuid4())

    assert result["contract_version"] == "v1"
    assert result["summary"]["total_courses"] == 0
    assert result["summary"]["completed_courses"] == 0
    assert result["summary"]["in_progress_courses"] == 0
    assert result["courses"] == []


def test_course_not_started_primary_action_start() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    enrollment = _enrollment(user_id, course_id)
    course = _course(course_id)
    section_id = uuid.uuid4()
    lesson_one = _lesson(section_id, 1, "video", True, "1")

    enrollments_rows = [(enrollment, course)]
    progress_rows = [(enrollment.id, 1, 0)]
    lessons_rows = [(enrollment.id, 1, lesson_one, None)]
    last_activity_rows = [(enrollment.id, None)]

    db = FakeSession(execute_queue=[enrollments_rows, progress_rows, lessons_rows, last_activity_rows])

    result = service.build_dashboard(db, user_id)

    item = result["courses"][0]
    assert item["state"] == "not_started"
    assert item["progress_percent"] == 0
    assert item["primary_action"]["type"] == "start"
    assert item["primary_action"]["lesson_id"] == lesson_one.id
    assert item["next_lesson"]["lesson_id"] == lesson_one.id
    assert result["contract_version"] == "v1"
    assert result["summary"]["total_courses"] == 1


def test_course_in_progress_primary_action_continue() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    enrollment = _enrollment(user_id, course_id)
    course = _course(course_id)
    section_id = uuid.uuid4()
    lesson_one = _lesson(section_id, 1, "video", True, "1")
    lesson_two = _lesson(section_id, 2, "text", True, "2")

    enrollments_rows = [(enrollment, course)]
    progress_rows = [(enrollment.id, 2, 1)]
    lessons_rows = [
        (enrollment.id, 1, lesson_one, True),
        (enrollment.id, 1, lesson_two, None),
    ]
    last_activity_rows = [(enrollment.id, datetime(2026, 1, 30, tzinfo=timezone.utc))]

    db = FakeSession(execute_queue=[enrollments_rows, progress_rows, lessons_rows, last_activity_rows])

    result = service.build_dashboard(db, user_id)

    item = result["courses"][0]
    assert item["state"] == "in_progress"
    assert item["progress_percent"] == 50
    assert item["primary_action"]["type"] == "continue"
    assert item["primary_action"]["lesson_id"] == lesson_two.id


def test_course_completed_review_action() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    enrollment = _enrollment(user_id, course_id)
    course = _course(course_id)
    section_id = uuid.uuid4()
    lesson_one = _lesson(section_id, 1, "video", True, "1")
    lesson_two = _lesson(section_id, 2, "text", True, "2")

    enrollments_rows = [(enrollment, course)]
    progress_rows = [(enrollment.id, 2, 2)]
    lessons_rows = [
        (enrollment.id, 1, lesson_one, True),
        (enrollment.id, 1, lesson_two, True),
    ]
    last_activity_rows = [(enrollment.id, datetime(2026, 1, 30, tzinfo=timezone.utc))]

    db = FakeSession(execute_queue=[enrollments_rows, progress_rows, lessons_rows, last_activity_rows])

    result = service.build_dashboard(db, user_id)

    item = result["courses"][0]
    assert item["state"] == "completed"
    assert item["progress_percent"] == 100
    assert item["primary_action"]["type"] == "review"
    assert item["primary_action"]["lesson_id"] == lesson_two.id


def test_gating_reflected_in_next_lesson() -> None:
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    enrollment = _enrollment(user_id, course_id)
    course = _course(course_id)
    section_id = uuid.uuid4()
    lesson_one = _lesson(section_id, 1, "video", True, "1")
    lesson_two = _lesson(section_id, 2, "text", True, "2")

    enrollments_rows = [(enrollment, course)]
    progress_rows = [(enrollment.id, 2, 0)]
    lessons_rows = [
        (enrollment.id, 1, lesson_one, None),
        (enrollment.id, 1, lesson_two, None),
    ]
    last_activity_rows = [(enrollment.id, None)]

    db = FakeSession(execute_queue=[enrollments_rows, progress_rows, lessons_rows, last_activity_rows])

    result = service.build_dashboard(db, user_id)

    item = result["courses"][0]
    assert item["primary_action"]["lesson_id"] == lesson_one.id
    assert item["next_lesson"]["lesson_id"] == lesson_one.id
    assert item["next_lesson"]["is_locked"] is False
