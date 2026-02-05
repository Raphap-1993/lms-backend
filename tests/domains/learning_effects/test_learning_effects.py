import uuid
from datetime import datetime, timezone

import pytest

from app.core.observability import get_correlation_id, reset_correlation_id, set_correlation_id
from app.domains.learning_effects import service
from app.domains.learning_events.models import LearningEvent
from app.domains.progress import service as progress_service


class FakeSession:
    def __init__(self):
        self.called = []


def _event(
    event_type: str,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
    payload: dict | None = None,
) -> LearningEvent:
    return LearningEvent(
        id=uuid.uuid4(),
        event_type=event_type,
        user_id=uuid.uuid4(),
        enrollment_id=enrollment_id,
        course_id=uuid.uuid4(),
        lesson_id=lesson_id,
        payload=payload,
        occurred_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
        event_hash=f"hash-{uuid.uuid4()}",
        correlation_id=None,
    )


def test_video_progress_updates_progress(monkeypatch: pytest.MonkeyPatch) -> None:
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 50,
            "total_required_lessons": 2,
            "completed_required_lessons": 1,
        },
    )
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    event_in = _event(
        "video_progress",
        enrollment_id,
        lesson_id,
        payload={"position_seconds": 90, "duration_seconds": 100},
    )

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is True
    assert result["progress_summary"]["progress_percent"] == 50
    assert len(completed_calls) == 1


def test_video_completed_marks_complete_idempotent(monkeypatch: pytest.MonkeyPatch) -> None:
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 100,
            "total_required_lessons": 1,
            "completed_required_lessons": 1,
        },
    )
    calls = {"count": 0}

    def _progress_exists(db, enrollment_id, lesson_id):
        calls["count"] += 1
        return calls["count"] > 1

    monkeypatch.setattr(service, "_progress_exists", _progress_exists)

    event_in = _event("video_completed", enrollment_id, lesson_id)

    first = service.apply_learning_event(FakeSession(), event_in)
    second = service.apply_learning_event(FakeSession(), event_in)

    assert first["applied"] is True
    assert second["applied"] is False
    assert len(completed_calls) == 1


def test_quiz_submitted_marks_complete_with_score(monkeypatch: pytest.MonkeyPatch) -> None:
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": score is not None and score >= 70, "score": score}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 0,
            "total_required_lessons": 1,
            "completed_required_lessons": 0,
        },
    )
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    event_in = _event("quiz_submitted", enrollment_id, lesson_id, payload={"score": 85})

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is True
    assert completed_calls[0][2] == 85


def test_quiz_submitted_without_score_does_not_complete(monkeypatch: pytest.MonkeyPatch) -> None:
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 0,
            "total_required_lessons": 1,
            "completed_required_lessons": 0,
        },
    )
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    event_in = _event(
        "quiz_submitted",
        enrollment_id,
        lesson_id,
        payload={"answers": {"q1": ["Option A"]}},
    )

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is False
    assert completed_calls == []


def test_video_progress_without_threshold_no_completion(monkeypatch: pytest.MonkeyPatch) -> None:
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 0,
            "total_required_lessons": 1,
            "completed_required_lessons": 0,
        },
    )
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    event_in = _event(
        "video_progress",
        enrollment_id,
        lesson_id,
        payload={"position_seconds": 20, "duration_seconds": 100},
    )

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is False
    assert len(completed_calls) == 0


def test_correlation_id_propagates_to_progress(monkeypatch: pytest.MonkeyPatch) -> None:
    correlation_id = "cid-456"
    token = set_correlation_id(correlation_id)
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    def _complete(db, enrollment_id, lesson_id, score=None):
        assert get_correlation_id() == correlation_id
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 100,
            "total_required_lessons": 1,
            "completed_required_lessons": 1,
        },
    )
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    event_in = _event("lesson_completed", enrollment_id, lesson_id)

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is True
    reset_correlation_id(token)


def test_effects_engine_logs_correlation_id(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = {}

    def _fake_log(level, message, **fields):
        if message == "learning_effects":
            captured.update(fields)

    monkeypatch.setattr("app.domains.learning_effects.service.log_structured", _fake_log)
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)
    monkeypatch.setattr(
        progress_service,
        "complete_lesson",
        lambda db, enrollment_id, lesson_id, score=None: {"is_completed": True},
    )
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 100,
            "total_required_lessons": 1,
            "completed_required_lessons": 1,
        },
    )

    token = set_correlation_id("cid-eff")
    event_in = _event("lesson_completed", uuid.uuid4(), uuid.uuid4())
    service.apply_learning_event(FakeSession(), event_in)
    reset_correlation_id(token)

    assert captured["correlation_id"] == "cid-eff"


def test_disable_video_auto_completion(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("disable_video_auto_completion", "true")
    monkeypatch.setattr(service, "_progress_exists", lambda db, enrollment_id, lesson_id: False)

    completed_calls = []

    def _complete(db, enrollment_id, lesson_id, score=None):
        completed_calls.append((enrollment_id, lesson_id, score))
        return {"is_completed": True}

    monkeypatch.setattr(progress_service, "complete_lesson", _complete)
    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "enrollment_id": enrollment_id,
            "course_id": uuid.uuid4(),
            "progress_percent": 0,
            "total_required_lessons": 1,
            "completed_required_lessons": 0,
        },
    )

    event_in = _event(
        "video_progress",
        uuid.uuid4(),
        uuid.uuid4(),
        payload={"position_seconds": 90, "duration_seconds": 100},
    )

    result = service.apply_learning_event(FakeSession(), event_in)

    assert result["applied"] is False
    assert completed_calls == []
