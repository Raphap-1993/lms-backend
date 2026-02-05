import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.core.observability import (
    get_audit_logs,
    reset_audit_logs,
    reset_correlation_id,
    set_correlation_id,
)
from app.domains.enrollments.models import Enrollment
from app.domains.learning_effects import service as effects_service
from app.domains.learning_events import service
from app.domains.learning_events.models import LearningEvent
from app.domains.learning_events.schemas import LearningEventCreate
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section
from app.domains.users.models import User


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


def _extract_event_hash(stmt) -> str | None:
    criteria = list(getattr(stmt, "_where_criteria", []))
    for clause in criteria:
        left = getattr(clause, "left", None)
        if getattr(left, "name", None) == "event_hash":
            right = getattr(clause, "right", None)
            return getattr(right, "value", None)
    return None


class FakeSession:
    def __init__(self, scalar_queue=None, event_store=None):
        self._scalar_queue = list(scalar_queue or [])
        self._event_store = event_store if event_store is not None else {}
        self._pending = []

    def scalars(self, stmt):
        if self._scalar_queue:
            items = self._scalar_queue.pop(0)
            return FakeScalarResult(items)
        event_hash = _extract_event_hash(stmt)
        if event_hash is not None and event_hash in self._event_store:
            return FakeScalarResult([self._event_store[event_hash]])
        return FakeScalarResult([])

    def add(self, instance):
        self._pending.append(instance)

    def commit(self):
        for instance in self._pending:
            if isinstance(instance, LearningEvent):
                if instance.id is None:
                    instance.id = uuid.uuid4()
                if instance.event_hash in self._event_store:
                    raise IntegrityError("duplicate", params=None, orig=Exception("duplicate"))
                self._event_store[instance.event_hash] = instance
        self._pending = []

    def rollback(self):
        self._pending = []

    def refresh(self, instance):
        return None


def _user(user_id: uuid.UUID) -> User:
    return User(
        id=user_id,
        email="user@example.com",
        hashed_password="hashed",
        is_active=True,
    )


def _enrollment(enrollment_id: uuid.UUID, user_id: uuid.UUID, course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=enrollment_id,
        user_id=user_id,
        course_id=course_id,
        is_active=True,
    )


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=1,
    )


def _lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Lesson",
        lesson_type="video",
        content={"embed_url": "https://player.example.com"},
        order_index=1,
        is_required=True,
    )


def _event_payload(
    event_type: str,
    user_id: uuid.UUID,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
):
    return LearningEventCreate(
        event_type=event_type,
        user_id=user_id,
        enrollment_id=enrollment_id,
        lesson_id=lesson_id,
        payload=None,
        occurred_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )


def test_valid_event_persisted() -> None:
    reset_audit_logs()
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    db = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson.id)

    result = service.capture_event(db, event_in)

    assert result["accepted"] is True
    assert isinstance(result["event_id"], uuid.UUID)
    assert len(event_store) == 1
    stored = next(iter(event_store.values()))
    assert stored.user_id == user_id
    assert stored.enrollment_id == enrollment_id
    assert stored.course_id == course_id
    assert stored.lesson_id == lesson.id


def test_quiz_submitted_with_answers_payload_valid(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("disable_learning_events_effects", "true")
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    db = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    event_in = LearningEventCreate(
        event_type="quiz_submitted",
        user_id=user_id,
        enrollment_id=enrollment_id,
        lesson_id=lesson.id,
        payload={"answers": {"q1": ["Option A"]}},
        occurred_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )

    result = service.capture_event(db, event_in)

    assert result["accepted"] is True
    assert len(event_store) == 1


def test_effects_applied_once_for_duplicate_event(monkeypatch: pytest.MonkeyPatch) -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    calls = []

    def _apply(db, event):
        calls.append(event.id)
        return {"applied": True}

    monkeypatch.setattr(effects_service, "apply_learning_event", _apply)

    event_in = _event_payload("lesson_completed", user_id, enrollment_id, lesson.id)

    db_first = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    first = service.capture_event(db_first, event_in)

    db_second = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    second = service.capture_event(db_second, event_in)

    assert first["event_id"] == second["event_id"]
    assert len(event_store) == 1
    assert len(calls) == 1


def test_restart_simulation_reuses_event_id() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson.id)

    db_first = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    first = service.capture_event(db_first, event_in)

    db_second = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    second = service.capture_event(db_second, event_in)

    assert first["event_id"] == second["event_id"]
    assert len(event_store) == 1


def test_audit_log_emitted_with_correlation_id() -> None:
    reset_audit_logs()
    correlation_id = "cid-123"
    token = set_correlation_id(correlation_id)

    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    db = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson.id)

    result = service.capture_event(db, event_in)

    logs = get_audit_logs()
    assert len(logs) == 1
    assert logs[0]["event_type"] == "lesson_viewed"
    assert logs[0]["entity_id"] == str(result["event_id"])
    assert logs[0]["correlation_id"] == correlation_id

    reset_correlation_id(token)


def test_correlation_id_persisted() -> None:
    correlation_id = "cid-789"
    token = set_correlation_id(correlation_id)

    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    db = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson.id)

    service.capture_event(db, event_in)

    stored = next(iter(event_store.values()))
    assert stored.correlation_id == correlation_id

    reset_correlation_id(token)


def test_invalid_event_type() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    event_in = LearningEventCreate.model_construct(
        event_type="invalid_event",
        user_id=user_id,
        enrollment_id=enrollment_id,
        lesson_id=lesson_id,
        payload=None,
        occurred_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )

    db = FakeSession(scalar_queue=[])

    with pytest.raises(service.InvalidEventTypeError):
        service.capture_event(db, event_in)


def test_enrollment_not_found() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()
    user = _user(user_id)

    db = FakeSession(scalar_queue=[[user], []])
    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson_id)

    with pytest.raises(service.EnrollmentNotFoundError):
        service.capture_event(db, event_in)


def test_lesson_outside_course() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    other_course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(other_course_id)
    lesson = _lesson(section.id)

    db = FakeSession(scalar_queue=[[user], [enrollment], [lesson], [section]])
    event_in = _event_payload("lesson_viewed", user_id, enrollment_id, lesson.id)

    with pytest.raises(service.LessonNotInCourseError):
        service.capture_event(db, event_in)


def test_payload_optional() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)

    db = FakeSession(scalar_queue=[[user], [enrollment], [lesson], [section]])
    event_in = _event_payload("lesson_resumed", user_id, enrollment_id, lesson.id)

    result = service.capture_event(db, event_in)

    assert result["accepted"] is True


def test_payload_required_for_video_progress() -> None:
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    event_in = LearningEventCreate(
        event_type="video_progress",
        user_id=user_id,
        enrollment_id=enrollment_id,
        lesson_id=lesson_id,
        payload=None,
        occurred_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )

    db = FakeSession(scalar_queue=[])

    with pytest.raises(service.InvalidPayloadError):
        service.capture_event(db, event_in)


def test_disable_learning_events_effects(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("disable_learning_events_effects", "true")
    user_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user = _user(user_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    lesson = _lesson(section.id)
    event_store: dict[str, LearningEvent] = {}

    calls = []

    def _apply(db, event):
        calls.append(event.id)
        return {"applied": True}

    monkeypatch.setattr(effects_service, "apply_learning_event", _apply)

    db = FakeSession(
        scalar_queue=[[user], [enrollment], [lesson], [section]],
        event_store=event_store,
    )
    event_in = _event_payload("lesson_completed", user_id, enrollment_id, lesson.id)

    result = service.capture_event(db, event_in)

    assert result["accepted"] is True
    assert calls == []
