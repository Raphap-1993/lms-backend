import uuid
from datetime import datetime, timezone

from app.domains.internal_admin_lessons.schemas import AdminLessonCreate, AdminLessonUpdate
from app.domains.internal_admin_quizzes import service
from app.domains.internal_admin_quizzes.schemas import AdminQuizCreate, AdminQuizUpdate
from app.domains.lessons.models import Lesson


class FakeSession:
    pass


def _quiz_content() -> dict:
    return {
        "questions": [
            {
                "id": str(uuid.uuid4()),
                "type": "multiple_choice",
                "question": "Sample question?",
                "options": ["Option A", "Option B"],
                "correct_answer": "Option A",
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
                "question": "Select all valid options",
                "options": ["A", "B", "C"],
                "allow_multiple": True,
                "correct_answer": ["A", "C"],
            }
        ],
        "passing_score": 70,
    }


def _quiz_lesson() -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=uuid.uuid4(),
        title="Quiz 1",
        lesson_type="quiz",
        content=_quiz_content(),
        order_index=1,
        is_required=True,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def test_list_quizzes_paginated_filters_by_quiz(monkeypatch) -> None:
    captured = {}
    quiz = _quiz_lesson()

    def fake_list_lessons_paginated(db, **kwargs):
        captured.update(kwargs)
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "intro",
            "section_id": quiz.section_id,
            "course_id": uuid.uuid4(),
            "lesson_type": "quiz",
            "lessons": [quiz],
        }

    monkeypatch.setattr(service.lesson_service, "list_lessons_paginated", fake_list_lessons_paginated)

    result = service.list_quizzes_paginated(
        FakeSession(),
        page=1,
        page_size=20,
        query="intro",
        section_id=quiz.section_id,
        course_id=None,
    )

    assert captured["lesson_type"] == "quiz"
    assert result["contract_version"] == "internal-v1"
    assert result["total_items"] == 1
    assert result["quizzes"] == [quiz]
    assert "lesson_type" not in result


def test_create_quiz_forces_quiz_type(monkeypatch) -> None:
    created_quiz = _quiz_lesson()
    captured = {}

    def fake_create_lesson(db, payload: AdminLessonCreate):
        captured["payload"] = payload
        return created_quiz

    monkeypatch.setattr(service.lesson_service, "create_lesson", fake_create_lesson)

    result = service.create_quiz(
        FakeSession(),
        AdminQuizCreate(
            section_id=created_quiz.section_id,
            title="  New quiz  ",
            content=_quiz_content(),
            order_index=2,
            is_required=False,
        ),
    )

    assert result is created_quiz
    payload = captured["payload"]
    assert isinstance(payload, AdminLessonCreate)
    assert payload.lesson_type == "quiz"
    assert payload.title == "  New quiz  "


def test_create_quiz_allows_missing_order_index(monkeypatch) -> None:
    created_quiz = _quiz_lesson()
    captured = {}

    def fake_create_lesson(db, payload: AdminLessonCreate):
        captured["payload"] = payload
        return created_quiz

    monkeypatch.setattr(service.lesson_service, "create_lesson", fake_create_lesson)

    result = service.create_quiz(
        FakeSession(),
        AdminQuizCreate(
            section_id=created_quiz.section_id,
            title="Quiz without explicit order",
            content=_quiz_content(),
            is_required=True,
        ),
    )

    assert result is created_quiz
    payload = captured["payload"]
    assert isinstance(payload, AdminLessonCreate)
    assert payload.lesson_type == "quiz"
    assert payload.order_index is None


def test_create_quiz_accepts_multiple_correct_answers(monkeypatch) -> None:
    created_quiz = _quiz_lesson()
    captured = {}

    def fake_create_lesson(db, payload: AdminLessonCreate):
        captured["payload"] = payload
        return created_quiz

    monkeypatch.setattr(service.lesson_service, "create_lesson", fake_create_lesson)

    result = service.create_quiz(
        FakeSession(),
        AdminQuizCreate(
            section_id=created_quiz.section_id,
            title="Quiz multi",
            content=_quiz_multi_answer_content(),
            is_required=True,
        ),
    )

    assert result is created_quiz
    payload = captured["payload"]
    assert payload.content["questions"][0]["correct_answer"] == ["A", "C"]


def test_update_quiz_returns_none_when_missing_or_not_quiz(monkeypatch) -> None:
    update_called = False

    def fake_update_lesson(db, quiz_id, payload: AdminLessonUpdate):
        nonlocal update_called
        update_called = True
        return None

    monkeypatch.setattr(service, "get_quiz", lambda db, quiz_id: None)
    monkeypatch.setattr(service.lesson_service, "update_lesson", fake_update_lesson)

    result = service.update_quiz(
        FakeSession(),
        uuid.uuid4(),
        AdminQuizUpdate(title="Changed"),
    )

    assert result is None
    assert update_called is False


def test_update_quiz_delegates_to_lesson_service(monkeypatch) -> None:
    quiz = _quiz_lesson()
    captured = {}

    def fake_update_lesson(db, quiz_id, payload: AdminLessonUpdate):
        captured["quiz_id"] = quiz_id
        captured["payload"] = payload
        return quiz

    monkeypatch.setattr(service, "get_quiz", lambda db, quiz_id: quiz)
    monkeypatch.setattr(service.lesson_service, "update_lesson", fake_update_lesson)

    result = service.update_quiz(
        FakeSession(),
        quiz.id,
        AdminQuizUpdate(
            title="Updated quiz",
            order_index=3,
            is_required=False,
            content=_quiz_content(),
        ),
    )

    assert result is quiz
    assert captured["quiz_id"] == quiz.id
    payload = captured["payload"]
    assert isinstance(payload, AdminLessonUpdate)
    assert payload.title == "Updated quiz"
    assert payload.order_index == 3
    assert payload.is_required is False


def test_delete_quiz_returns_false_when_missing_or_not_quiz(monkeypatch) -> None:
    delete_called = False

    def fake_delete_lesson(db, quiz_id):
        nonlocal delete_called
        delete_called = True
        return False

    monkeypatch.setattr(service, "get_quiz", lambda db, quiz_id: None)
    monkeypatch.setattr(service.lesson_service, "delete_lesson", fake_delete_lesson)

    result = service.delete_quiz(FakeSession(), uuid.uuid4())

    assert result is False
    assert delete_called is False


def test_delete_quiz_delegates_to_lesson_service(monkeypatch) -> None:
    quiz = _quiz_lesson()
    captured = {}

    def fake_delete_lesson(db, quiz_id):
        captured["quiz_id"] = quiz_id
        return True

    monkeypatch.setattr(service, "get_quiz", lambda db, quiz_id: quiz)
    monkeypatch.setattr(service.lesson_service, "delete_lesson", fake_delete_lesson)

    result = service.delete_quiz(FakeSession(), quiz.id)

    assert result is True
    assert captured["quiz_id"] == quiz.id
