import uuid
from types import SimpleNamespace

import pytest

from app.domains.enrollments.models import Enrollment
from app.domains.lesson_player import service
from app.domains.lessons.models import Lesson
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


def _video_lesson(
    section_id: uuid.UUID,
    order_index: int,
    title: str,
    valid: bool = True,
    description_html: str | None = None,
    download_url: str | None = None,
    download_label: str | None = None,
) -> Lesson:
    content = {
        "provider": "cloudflare_stream",
        "stream_id": "stream-123" if valid else "",
        "thumbnail_url": "https://example.com/thumb.jpg",
        "duration_seconds": 120,
        "allow_resume": True,
    }
    if description_html is not None:
        content["description_html"] = description_html
    if download_url is not None:
        content["download_url"] = download_url
    if download_label is not None:
        content["download_label"] = download_label
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type="video",
        content=content,
        order_index=order_index,
        is_required=True,
    )


def _text_lesson(section_id: uuid.UUID, order_index: int, title: str) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type="text",
        content={"body": "Contenido"},
        order_index=order_index,
        is_required=True,
    )


def _quiz_lesson(section_id: uuid.UUID, order_index: int, title: str) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type="quiz",
        content={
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
        },
        order_index=order_index,
        is_required=True,
    )


def _player_row(
    lesson: Lesson,
    completed_flag: bool | None,
    target_lesson_id: uuid.UUID,
) -> SimpleNamespace:
    return SimpleNamespace(
        lesson_id=lesson.id,
        section_id=lesson.section_id,
        lesson_title=lesson.title,
        lesson_type=lesson.lesson_type,
        is_required=lesson.is_required,
        lesson_updated_at=lesson.updated_at,
        is_completed=completed_flag,
        target_content=lesson.content if lesson.id == target_lesson_id else None,
    )


def test_locked_lesson_returns_blocked_state() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    first = _video_lesson(section.id, 1, "Video 1")
    second = _text_lesson(section.id, 2, "Text 2")

    rows = [
        _player_row(first, False, second.id),
        _player_row(second, None, second.id),
    ]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, second.id)

    assert result["lesson_state"] == "locked"
    assert result["player_state"] == "blocked"
    assert result["contract_version"] == "v1"
    assert result["gating"]["reason"] == "previous_incomplete"
    assert result["allowed_actions"]["can_play"] is False
    assert result["allowed_actions"]["can_retry"] is False


def test_unlocked_video_ready() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(section.id, 1, "Video 1")

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["lesson_state"] == "unlocked"
    assert result["player_state"] == "ready"
    assert result["completion_state"] == "in_progress"
    assert result["allowed_actions"]["can_play"] is True
    assert result["allowed_actions"]["can_resume"] is True
    assert result["allowed_actions"]["can_seek"] is True
    assert result["allowed_actions"]["can_retry"] is False


def test_video_payload_ignores_optional_description_for_playback_contract() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(
        section.id,
        1,
        "Video with description",
        description_html="<p>Breve descripcion del video.</p>",
    )

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert "description_html" not in result["video"]


def test_video_payload_includes_optional_download_fields() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(
        section.id,
        1,
        "Video with resource",
        download_url="https://drive.google.com/file/d/abc/view",
        download_label="Download manual",
    )

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["video"]["download_url"] == "https://drive.google.com/file/d/abc/view"
    assert result["video"]["download_label"] == "Download manual"


def test_video_payload_ignores_invalid_optional_download_fields() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(section.id, 1, "Video with invalid optional fields")
    lesson.content["download_url"] = 42  # type: ignore[assignment]
    lesson.content["download_label"] = {"label": "bad"}  # type: ignore[assignment]

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["player_state"] == "ready"
    assert result["video"]["download_url"] is None
    assert result["video"]["download_label"] is None


def test_completed_lesson_completed_state() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(section.id, 1, "Video 1")

    rows = [_player_row(lesson, True, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["lesson_state"] == "completed"
    assert result["player_state"] == "completed"
    assert result["completion_state"] == "completed"
    assert result["allowed_actions"]["can_play"] is True
    assert result["allowed_actions"]["can_mark_complete"] is False


def test_quiz_failed_ready_not_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _quiz_lesson(section.id, 1, "Quiz 1")

    rows = [_player_row(lesson, False, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["lesson_state"] == "unlocked"
    assert result["player_state"] == "ready"
    assert result["completion_state"] == "in_progress"
    assert result["allowed_actions"]["can_submit_quiz"] is True


def test_invalid_video_returns_error_state() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    lesson = _video_lesson(section.id, 1, "Video 1", valid=False)

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["lesson_state"] == "unlocked"
    assert result["player_state"] == "error"
    assert result["error"]["code"] == "VIDEO_UNAVAILABLE"
    assert result["allowed_actions"]["can_play"] is False
    assert result["allowed_actions"]["can_retry"] is False


def test_enrollment_inactive_returns_blocked_state() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id, is_active=False)
    section = _section(course_id, 1)
    lesson = _video_lesson(section.id, 1, "Video 1")

    rows = [_player_row(lesson, None, lesson.id)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    result = service.get_lesson_player(db, enrollment.id, lesson.id)

    assert result["lesson_state"] == "locked"
    assert result["player_state"] == "blocked"
    assert result["gating"]["reason"] == "enrollment_inactive"
    assert result["allowed_actions"]["can_play"] is False


def test_lesson_not_in_course_raises() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id, 1)
    other = _video_lesson(section.id, 1, "Video 1")
    requested = uuid.uuid4()

    rows = [_player_row(other, None, requested)]
    db = FakeSession(scalar_queue=[[enrollment]], rows=rows)

    with pytest.raises(service.LessonNotInCourseError):
        service.get_lesson_player(db, enrollment.id, requested)
