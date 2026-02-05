import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.internal_admin_lessons import service
from app.domains.internal_admin_lessons.schemas import AdminLessonCreate, AdminLessonUpdate
from app.domains.lessons.models import Lesson


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)

    def scalar_one(self):
        if not self._items:
            raise AssertionError("No rows available for scalar_one()")
        first_row = self._items[0]
        if isinstance(first_row, tuple):
            return first_row[0]
        return first_row


class FakeSession:
    def __init__(self, scalar_items=None, execute_queue=None, commit_side_effect=None):
        self.added = []
        self.deleted = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_items = scalar_items or []
        self._execute_queue = list(execute_queue or [])
        self._commit_side_effect = commit_side_effect

    def add(self, obj):
        self.added.append(obj)

    def delete(self, obj):
        self.deleted.append(obj)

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

    def execute(self, stmt):
        return FakeScalarResult(self._execute_queue.pop(0))


def _lesson(lesson_type: str = "text") -> Lesson:
    content = {"body": "Hello"} if lesson_type == "text" else {"embed_url": "https://video.example"}
    return Lesson(
        id=uuid.uuid4(),
        section_id=uuid.uuid4(),
        title="Lesson title",
        lesson_type=lesson_type,
        content=content,
        order_index=1,
        is_required=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
    )


def test_list_lessons_paginated_returns_expected_payload() -> None:
    first = _lesson("text")
    second = _lesson("video")
    db = FakeSession(
        scalar_items=[first, second],
        execute_queue=[[(2,)]],
    )

    result = service.list_lessons_paginated(
        db,
        page=1,
        page_size=20,
        query=None,
        section_id=None,
        course_id=None,
        lesson_type=None,
    )

    assert result["contract_version"] == "internal-v1"
    assert result["page"] == 1
    assert result["page_size"] == 20
    assert result["total_items"] == 2
    assert result["total_pages"] == 1
    assert result["query"] is None
    assert result["lessons"] == [first, second]


def test_list_lessons_paginated_clamps_page() -> None:
    lesson = _lesson("video")
    course_id = uuid.uuid4()
    db = FakeSession(
        scalar_items=[lesson],
        execute_queue=[[(3,)]],
    )

    result = service.list_lessons_paginated(
        db,
        page=99,
        page_size=2,
        query="intro",
        section_id=lesson.section_id,
        course_id=course_id,
        lesson_type="video",
    )

    assert result["page"] == 2
    assert result["total_pages"] == 2
    assert result["query"] == "intro"
    assert result["section_id"] == lesson.section_id
    assert result["course_id"] == course_id
    assert result["lesson_type"] == "video"


def test_create_lesson_normalizes_title_and_persists() -> None:
    db = FakeSession()
    section_id = uuid.uuid4()

    created = service.create_lesson(
        db,
        AdminLessonCreate(
            section_id=section_id,
            title="  Lesson Intro  ",
            lesson_type="text",
            content={"body": "Hello"},
            order_index=3,
            is_required=True,
        ),
    )

    assert created in db.added
    assert created.title == "Lesson Intro"
    assert created.section_id == section_id
    assert created.order_index == 3
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_lesson_assigns_next_order_when_missing() -> None:
    db = FakeSession(execute_queue=[[(2,)]])
    section_id = uuid.uuid4()

    created = service.create_lesson(
        db,
        AdminLessonCreate(
            section_id=section_id,
            title="  Auto lesson  ",
            lesson_type="text",
            content={"body": "Hello"},
            is_required=True,
        ),
    )

    assert created in db.added
    assert created.title == "Auto lesson"
    assert created.section_id == section_id
    assert created.order_index == 3
    assert db.commit_called is True
    assert db.refresh_called is True


def test_create_lesson_raises_validation_error_for_invalid_payload() -> None:
    db = FakeSession()
    invalid_payload = AdminLessonCreate.model_construct(
        section_id=uuid.uuid4(),
        title="Video lesson",
        lesson_type="video",
        content={"provider": "cloudflare_stream"},
        order_index=1,
        is_required=True,
    )

    with pytest.raises(service.AdminLessonValidationError):
        service.create_lesson(
            db,
            invalid_payload,
        )


def test_create_lesson_raises_order_conflict() -> None:
    db = FakeSession(
        commit_side_effect=IntegrityError("conflict", None, Exception("uq_lessons_section_id_order_index"))
    )

    with pytest.raises(service.AdminLessonOrderConflictError):
        service.create_lesson(
            db,
            AdminLessonCreate(
                section_id=uuid.uuid4(),
                title="Lesson",
                lesson_type="text",
                content={"body": "Hello"},
                order_index=1,
                is_required=True,
            ),
        )

    assert db.rollback_called is True


def test_update_lesson_updates_admin_fields() -> None:
    current = _lesson("text")
    db = FakeSession(scalar_items=[current])

    updated = service.update_lesson(
        db,
        current.id,
        AdminLessonUpdate(
            title=" Updated lesson ",
            content={"body": "Updated"},
            order_index=4,
            is_required=False,
        ),
    )

    assert updated is current
    assert current.title == "Updated lesson"
    assert current.content == {"body": "Updated"}
    assert current.order_index == 4
    assert current.is_required is False
    assert db.commit_called is True


def test_update_lesson_returns_none_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    result = service.update_lesson(
        db,
        uuid.uuid4(),
        AdminLessonUpdate(title="Any"),
    )

    assert result is None


def test_update_lesson_raises_validation_error() -> None:
    current = _lesson("video")
    db = FakeSession(scalar_items=[current])

    with pytest.raises(service.AdminLessonValidationError):
        service.update_lesson(
            db,
            current.id,
            AdminLessonUpdate(content={"provider": "cloudflare_stream"}),
        )


def test_update_video_lesson_accepts_cloudflare_payload_with_description() -> None:
    current = _lesson("video")
    db = FakeSession(scalar_items=[current])

    updated = service.update_lesson(
        db,
        current.id,
        AdminLessonUpdate(
            content={
                "provider": "cloudflare_stream",
                "stream_id": "stream-123",
                "thumbnail_url": "https://example.com/thumb.jpg",
                "duration_seconds": 321,
                "allow_resume": True,
                "description_html": "<p>Video guidance.</p>",
            }
        ),
    )

    assert updated is current
    assert current.content["provider"] == "cloudflare_stream"
    assert current.content["description_html"] == "<p>Video guidance.</p>"


def test_delete_lesson_removes_record() -> None:
    current = _lesson("text")
    db = FakeSession(scalar_items=[current])

    deleted = service.delete_lesson(db, current.id)

    assert deleted is True
    assert db.deleted == [current]
    assert db.commit_called is True


def test_delete_lesson_returns_false_when_missing() -> None:
    db = FakeSession(scalar_items=[])

    deleted = service.delete_lesson(db, uuid.uuid4())

    assert deleted is False
    assert db.deleted == []
    assert db.commit_called is False


def test_delete_lesson_rolls_back_on_integrity_error() -> None:
    current = _lesson("text")
    db = FakeSession(
        scalar_items=[current],
        commit_side_effect=IntegrityError("delete-failed", None, None),
    )

    with pytest.raises(service.AdminLessonPersistenceError):
        service.delete_lesson(db, current.id)

    assert db.rollback_called is True
