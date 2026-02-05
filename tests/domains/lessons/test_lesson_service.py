import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.lessons import service
from app.domains.lessons.models import Lesson
from app.domains.lessons.schemas import LessonCreate


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_items=None, commit_side_effect=None):
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_items = scalar_items or []
        self._commit_side_effect = commit_side_effect

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        self.commit_called = True
        if self._commit_side_effect:
            raise self._commit_side_effect

    def rollback(self):
        self.rollback_called = True

    def refresh(self, obj):
        self.refresh_called = True

    def scalars(self, stmt):
        return FakeScalarResult(self._scalar_items)


class _FakeDiag:
    def __init__(self, constraint_name: str):
        self.constraint_name = constraint_name


class _FakeOrig:
    def __init__(self, constraint_name: str):
        self.diag = _FakeDiag(constraint_name)


def _integrity_error(constraint_name: str) -> IntegrityError:
    return IntegrityError("stmt", {}, _FakeOrig(constraint_name))


def _video_content() -> dict:
    return {"embed_url": "https://player.example.com/lesson/1"}


def _cloudflare_video_content() -> dict:
    return {
        "provider": "cloudflare_stream",
        "stream_id": "stream-abc123",
        "thumbnail_url": "https://customer.example.com/thumb.jpg",
        "duration_seconds": 1200,
        "allow_resume": True,
        "description_html": "<p>Lesson intro and key checkpoints.</p>",
    }


def _quiz_content() -> dict:
    return {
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


def _quiz_multi_answer_content() -> dict:
    return {
        "questions": [
            {
                "id": str(uuid.uuid4()),
                "type": "multiple_choice",
                "question": "Selecciona las opciones correctas",
                "options": ["A", "B", "C"],
                "allow_multiple": True,
                "correct_answer": ["A", "C"],
            }
        ],
        "passing_score": 70,
    }


def test_create_lesson_video() -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    lesson_in = LessonCreate(
        section_id=section_id,
        title="Intro Video",
        lesson_type="video",
        content=_video_content(),
        order_index=1,
    )

    lesson = service.create_lesson(db, lesson_in)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert db.added == [lesson]
    assert lesson.section_id == section_id
    assert lesson.lesson_type == "video"
    assert lesson.content == lesson_in.content


def test_create_lesson_quiz() -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    lesson_in = LessonCreate(
        section_id=section_id,
        title="Quiz 1",
        lesson_type="quiz",
        content=_quiz_content(),
        order_index=2,
    )

    lesson = service.create_lesson(db, lesson_in)

    assert lesson.lesson_type == "quiz"
    assert lesson.content == lesson_in.content


def test_create_lesson_video_with_cloudflare_payload() -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    lesson_in = LessonCreate(
        section_id=section_id,
        title="Cloudflare video",
        lesson_type="video",
        content=_cloudflare_video_content(),
        order_index=3,
    )

    lesson = service.create_lesson(db, lesson_in)

    assert lesson.lesson_type == "video"
    assert lesson.content["provider"] == "cloudflare_stream"
    assert lesson.content["description_html"] == "<p>Lesson intro and key checkpoints.</p>"


def test_create_lesson_quiz_with_multiple_answers() -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    lesson_in = LessonCreate(
        section_id=section_id,
        title="Quiz multi answer",
        lesson_type="quiz",
        content=_quiz_multi_answer_content(),
        order_index=4,
    )

    lesson = service.create_lesson(db, lesson_in)

    assert lesson.lesson_type == "quiz"
    assert lesson.content["questions"][0]["correct_answer"] == ["A", "C"]


def test_list_lessons_by_section_orders_by_index() -> None:
    section_id = uuid.uuid4()
    lessons = [
        Lesson(
            id=uuid.uuid4(),
            section_id=section_id,
            title="Second",
            lesson_type="video",
            content=_video_content(),
            order_index=2,
            is_required=True,
        ),
        Lesson(
            id=uuid.uuid4(),
            section_id=section_id,
            title="First",
            lesson_type="text",
            content={"body": "Hola"},
            order_index=1,
            is_required=True,
        ),
    ]
    db = FakeSession(scalar_items=lessons)

    result = service.list_lessons_by_section(db, section_id)

    assert [lesson.order_index for lesson in result] == [1, 2]


def test_create_lesson_invalid_section_id() -> None:
    db = FakeSession(commit_side_effect=_integrity_error("fk_lessons_section_id_sections"))
    lesson_in = LessonCreate(
        section_id=uuid.uuid4(),
        title="Intro",
        lesson_type="video",
        content=_video_content(),
        order_index=1,
    )

    with pytest.raises(service.SectionNotFoundError):
        service.create_lesson(db, lesson_in)

    assert db.rollback_called is True
