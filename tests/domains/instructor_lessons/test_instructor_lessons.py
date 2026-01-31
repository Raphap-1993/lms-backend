import uuid

import pytest

from app.domains.courses.models import Course
from app.domains.instructor_lessons import service
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_queue=None):
        self._scalar_queue = list(scalar_queue or [])

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=True,
    )


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=1,
    )


def _video_lesson(section_id: uuid.UUID, content: dict) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Video",
        lesson_type="video",
        content=content,
        order_index=1,
        is_required=True,
    )


def _quiz_lesson(section_id: uuid.UUID, content: dict) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Quiz",
        lesson_type="quiz",
        content=content,
        order_index=1,
        is_required=True,
    )


def _text_lesson(section_id: uuid.UUID, content: dict) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Text",
        lesson_type="text",
        content=content,
        order_index=1,
        is_required=True,
    )


def test_lesson_incomplete_not_ready() -> None:
    course_id = uuid.uuid4()
    section = _section(course_id)
    lesson = _text_lesson(section.id, {"body": ""})
    db = FakeSession(scalar_queue=[[ _course(course_id) ], [lesson]])

    result = service.get_instructor_lessons(db, course_id)

    assert result[0].is_ready is False
    assert result[0].status == "draft"
    assert "body" in result[0].missing_requirements


def test_video_missing_stream_error() -> None:
    lesson = _video_lesson(
        uuid.uuid4(),
        {"provider": "cloudflare_stream", "thumbnail_url": "https://example.com"},
    )
    db = FakeSession(scalar_queue=[[lesson]])

    with pytest.raises(service.LessonNotReadyError):
        service.mark_lesson_ready(db, lesson.id)


def test_quiz_without_questions_error() -> None:
    lesson = _quiz_lesson(uuid.uuid4(), {"passing_score": 70})
    db = FakeSession(scalar_queue=[[lesson]])

    with pytest.raises(service.LessonNotReadyError):
        service.mark_lesson_ready(db, lesson.id)


def test_lesson_complete_ready() -> None:
    lesson = _video_lesson(
        uuid.uuid4(),
        {
            "provider": "cloudflare_stream",
            "stream_id": "stream-123",
            "thumbnail_url": "https://example.com",
            "duration_seconds": 120,
        },
    )
    db = FakeSession(scalar_queue=[[lesson]])

    result = service.mark_lesson_ready(db, lesson.id)

    assert result.is_ready is True
    assert result.status == "ready"
