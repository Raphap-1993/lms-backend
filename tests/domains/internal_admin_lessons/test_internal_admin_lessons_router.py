import uuid
from datetime import datetime, timezone

from app.domains.internal_admin_lessons import router
from app.domains.internal_admin_lessons.schemas import AdminLessonCreate
from app.domains.lessons.models import Lesson


class FakeSession:
    pass


def _lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Welcome",
        lesson_type="text",
        content={"body": "Welcome content"},
        order_index=1,
        is_required=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def test_lessons_cord_flow_auto_order_create_read_delete(monkeypatch) -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    course_id = uuid.uuid4()
    created_lesson = _lesson(section_id)

    captured_create_payload: AdminLessonCreate | None = None

    def fake_create_lesson(_db, payload: AdminLessonCreate):
        nonlocal captured_create_payload
        captured_create_payload = payload
        return created_lesson

    def fake_list_lessons_paginated(_db, **kwargs):
        assert kwargs["page"] == 1
        assert kwargs["page_size"] == 20
        assert kwargs["query"] == "welcome"
        assert kwargs["section_id"] == section_id
        assert kwargs["course_id"] == course_id
        assert kwargs["lesson_type"] == "text"
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "welcome",
            "section_id": section_id,
            "course_id": course_id,
            "lesson_type": "text",
            "lessons": [created_lesson],
        }

    def fake_delete_lesson(_db, lesson_id: uuid.UUID):
        assert lesson_id == created_lesson.id
        return True

    monkeypatch.setattr(router.service, "create_lesson", fake_create_lesson)
    monkeypatch.setattr(router.service, "list_lessons_paginated", fake_list_lessons_paginated)
    monkeypatch.setattr(router.service, "delete_lesson", fake_delete_lesson)

    created = router.create_lesson(
        payload=AdminLessonCreate(
            section_id=section_id,
            title="  Welcome  ",
            lesson_type="text",
            content={"body": "Welcome content"},
            is_required=True,
        ),
        db=db,
        _auth=object(),
    )
    assert captured_create_payload is not None
    assert captured_create_payload.order_index is None
    assert str(created.id) == str(created_lesson.id)

    listed = router.list_lessons(
        page=1,
        page_size=20,
        q="welcome",
        section_id=section_id,
        course_id=course_id,
        lesson_type="text",
        db=db,
        _auth=object(),
    )
    assert listed.total_items == 1
    assert listed.lessons[0].id == created_lesson.id

    deleted = router.delete_lesson(lesson_id=created_lesson.id, db=db, _auth=object())
    assert deleted.status_code == 204
