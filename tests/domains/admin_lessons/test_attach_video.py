import uuid

import pytest

from app.domains.admin_lessons import service
from app.domains.admin_lessons.schemas import LessonVideoAttachRequest
from app.domains.lessons.models import Lesson


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeSession:
    def __init__(self, lesson: Lesson | None):
        self._lesson = lesson
        self.added = []
        self.commit_called = False
        self.refresh_called = False

    def scalars(self, stmt):
        items = [self._lesson] if self._lesson is not None else []
        return FakeScalarResult(items)

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        self.commit_called = True

    def refresh(self, obj):
        self.refresh_called = True


def _video_lesson() -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=uuid.uuid4(),
        title="Video",
        lesson_type="video",
        content={"provider": "cloudflare_stream", "stream_id": "old"},
        order_index=1,
        is_required=True,
    )


def _text_lesson() -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=uuid.uuid4(),
        title="Text",
        lesson_type="text",
        content={"body": "Contenido"},
        order_index=1,
        is_required=True,
    )


def test_attach_video_success() -> None:
    lesson = _video_lesson()
    db = FakeSession(lesson)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="stream-123",
        thumbnail_url="https://example.com/thumb.jpg",
        duration_seconds=360,
        allow_resume=True,
    )

    updated = service.attach_video_to_lesson(db, lesson.id, payload)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert updated.content["stream_id"] == "stream-123"
    assert updated.content["duration_seconds"] == 360
    assert updated.content["allow_resume"] is True


def test_attach_video_invalid_lesson_type() -> None:
    lesson = _text_lesson()
    db = FakeSession(lesson)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="stream-123",
        thumbnail_url="https://example.com/thumb.jpg",
        duration_seconds=360,
        allow_resume=True,
    )

    with pytest.raises(service.LessonNotVideoError):
        service.attach_video_to_lesson(db, lesson.id, payload)


def test_attach_video_missing_stream_id() -> None:
    lesson = _video_lesson()
    db = FakeSession(lesson)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="",
        thumbnail_url="https://example.com/thumb.jpg",
        duration_seconds=360,
        allow_resume=True,
    )

    with pytest.raises(service.InvalidVideoDataError):
        service.attach_video_to_lesson(db, lesson.id, payload)


def test_attach_video_overwrite_allowed() -> None:
    lesson = _video_lesson()
    db = FakeSession(lesson)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="stream-new",
        thumbnail_url="https://example.com/thumb-new.jpg",
        duration_seconds=420,
        allow_resume=False,
    )

    updated = service.attach_video_to_lesson(db, lesson.id, payload)

    assert updated.content["stream_id"] == "stream-new"
    assert updated.content["thumbnail_url"] == "https://example.com/thumb-new.jpg"
    assert updated.content["duration_seconds"] == 420
    assert updated.content["allow_resume"] is False


def test_attach_video_preserves_description_and_replaces_embed_url() -> None:
    lesson = _video_lesson()
    lesson.content = {
        "embed_url": "cloudflare://pending-upload",
        "description_html": "<p>Video intro details.</p>",
    }
    db = FakeSession(lesson)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="stream-final",
        thumbnail_url="https://example.com/thumb-final.jpg",
        duration_seconds=600,
        allow_resume=True,
    )

    updated = service.attach_video_to_lesson(db, lesson.id, payload)

    assert "embed_url" not in updated.content
    assert updated.content["description_html"] == "<p>Video intro details.</p>"
    assert updated.content["stream_id"] == "stream-final"


def test_attach_video_lesson_not_found() -> None:
    db = FakeSession(None)
    payload = LessonVideoAttachRequest(
        provider="cloudflare_stream",
        stream_id="stream-123",
        thumbnail_url="https://example.com/thumb.jpg",
        duration_seconds=360,
        allow_resume=True,
    )

    with pytest.raises(service.LessonNotFoundError):
        service.attach_video_to_lesson(db, uuid.uuid4(), payload)
