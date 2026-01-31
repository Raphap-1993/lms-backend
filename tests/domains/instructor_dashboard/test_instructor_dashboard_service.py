import uuid
from datetime import datetime, timezone

from app.domains.courses.models import Course
from app.domains.instructor_dashboard import service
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


def _course(course_id: uuid.UUID, is_published: bool) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=is_published,
        updated_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )


def _video_lesson(section_id: uuid.UUID, order_index: int, ready: bool) -> Lesson:
    content = {
        "provider": "cloudflare_stream",
        "stream_id": "stream-123" if ready else "",
        "duration_seconds": 120,
    }
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Video Lesson",
        lesson_type="video",
        content=content,
        order_index=order_index,
        is_required=True,
    )


def _text_lesson(section_id: uuid.UUID, order_index: int, ready: bool) -> Lesson:
    content = {"body": "Contenido"} if ready else {"body": ""}
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Text Lesson",
        lesson_type="text",
        content=content,
        order_index=order_index,
        is_required=True,
    )


def test_instructor_without_courses() -> None:
    db = FakeSession(execute_queue=[[]])

    result = service.build_instructor_dashboard(db, uuid.uuid4())

    assert result["summary"]["total_courses"] == 0
    assert result["summary"]["published_courses"] == 0
    assert result["summary"]["draft_courses"] == 0
    assert result["summary"]["total_lessons"] == 0
    assert result["summary"]["ready_lessons"] == 0
    assert result["summary"]["blocked_lessons"] == 0
    assert result["summary"]["lessons_missing_video"] == 0
    assert result["courses"] == []


def test_course_draft_with_incomplete_lessons() -> None:
    instructor_id = uuid.uuid4()
    course_id = uuid.uuid4()
    course = _course(course_id, is_published=False)
    section_id = uuid.uuid4()
    lesson = _text_lesson(section_id, 1, ready=False)

    courses_rows = [(course,)]
    lessons_rows = [(course_id, 1, lesson)]

    db = FakeSession(execute_queue=[courses_rows, lessons_rows])

    result = service.build_instructor_dashboard(db, instructor_id)

    item = result["courses"][0]
    assert item["progress_state"] == "blocked"
    assert item["stats"]["blocked_lessons"] == 1
    assert item["stats"]["ready_lessons"] == 0
    assert item["primary_action"]["type"] == "mark_ready"
    assert item["primary_action"]["lesson_id"] == lesson.id


def test_course_with_missing_video() -> None:
    instructor_id = uuid.uuid4()
    course_id = uuid.uuid4()
    course = _course(course_id, is_published=False)
    section_id = uuid.uuid4()
    lesson = _video_lesson(section_id, 1, ready=False)

    courses_rows = [(course,)]
    lessons_rows = [(course_id, 1, lesson)]

    db = FakeSession(execute_queue=[courses_rows, lessons_rows])

    result = service.build_instructor_dashboard(db, instructor_id)

    item = result["courses"][0]
    assert item["progress_state"] == "incomplete"
    assert item["stats"]["missing_video_lessons"] == 1
    assert item["primary_action"]["type"] == "upload_video"
    assert item["primary_action"]["lesson_id"] == lesson.id


def test_course_ready_publish_action() -> None:
    instructor_id = uuid.uuid4()
    course_id = uuid.uuid4()
    course = _course(course_id, is_published=False)
    section_id = uuid.uuid4()
    lesson = _video_lesson(section_id, 1, ready=True)

    courses_rows = [(course,)]
    lessons_rows = [(course_id, 1, lesson)]

    db = FakeSession(execute_queue=[courses_rows, lessons_rows])

    result = service.build_instructor_dashboard(db, instructor_id)

    item = result["courses"][0]
    assert item["progress_state"] == "ready"
    assert item["stats"]["ready_lessons"] == 1
    assert item["primary_action"]["type"] == "publish_course"
    assert item["primary_action"]["lesson_id"] is None


def test_course_ready_published_action_none() -> None:
    instructor_id = uuid.uuid4()
    course_id = uuid.uuid4()
    course = _course(course_id, is_published=True)
    section_id = uuid.uuid4()
    lesson = _video_lesson(section_id, 1, ready=True)

    courses_rows = [(course,)]
    lessons_rows = [(course_id, 1, lesson)]

    db = FakeSession(execute_queue=[courses_rows, lessons_rows])

    result = service.build_instructor_dashboard(db, instructor_id)

    item = result["courses"][0]
    assert item["progress_state"] == "ready"
    assert item["primary_action"]["type"] == "none"
    assert item["primary_action"]["lesson_id"] is None
