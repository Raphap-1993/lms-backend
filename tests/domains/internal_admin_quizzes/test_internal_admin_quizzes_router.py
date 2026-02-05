import uuid
from datetime import datetime, timezone

from app.domains.internal_admin_quizzes import router
from app.domains.internal_admin_quizzes.schemas import AdminQuizCreate
from app.domains.lessons.models import Lesson


class FakeSession:
    pass


def _quiz(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Quiz 1",
        lesson_type="quiz",
        content={
            "questions": [
                {
                    "id": str(uuid.uuid4()),
                    "type": "multiple_choice",
                    "question": "Ready?",
                    "options": ["Yes", "No"],
                    "correct_answer": "Yes",
                }
            ],
            "passing_score": 70,
        },
        order_index=1,
        is_required=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def test_quizzes_cord_flow_auto_order_create_read_delete(monkeypatch) -> None:
    db = FakeSession()
    section_id = uuid.uuid4()
    course_id = uuid.uuid4()
    created_quiz = _quiz(section_id)

    captured_create_payload: AdminQuizCreate | None = None

    def fake_create_quiz(_db, payload: AdminQuizCreate):
        nonlocal captured_create_payload
        captured_create_payload = payload
        return created_quiz

    def fake_list_quizzes_paginated(_db, **kwargs):
        assert kwargs["page"] == 1
        assert kwargs["page_size"] == 20
        assert kwargs["query"] == "quiz"
        assert kwargs["section_id"] == section_id
        assert kwargs["course_id"] == course_id
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "quiz",
            "section_id": section_id,
            "course_id": course_id,
            "quizzes": [created_quiz],
        }

    def fake_delete_quiz(_db, quiz_id: uuid.UUID):
        assert quiz_id == created_quiz.id
        return True

    monkeypatch.setattr(router.service, "create_quiz", fake_create_quiz)
    monkeypatch.setattr(router.service, "list_quizzes_paginated", fake_list_quizzes_paginated)
    monkeypatch.setattr(router.service, "delete_quiz", fake_delete_quiz)

    created = router.create_quiz(
        payload=AdminQuizCreate(
            section_id=section_id,
            title="  Quiz 1  ",
            content=created_quiz.content,
            is_required=True,
        ),
        db=db,
        _auth=object(),
    )
    assert captured_create_payload is not None
    assert captured_create_payload.order_index is None
    assert str(created.id) == str(created_quiz.id)

    listed = router.list_quizzes(
        page=1,
        page_size=20,
        q="quiz",
        section_id=section_id,
        course_id=course_id,
        db=db,
        _auth=object(),
    )
    assert listed.total_items == 1
    assert listed.quizzes[0].id == created_quiz.id

    deleted = router.delete_quiz(quiz_id=created_quiz.id, db=db, _auth=object())
    assert deleted.status_code == 204
