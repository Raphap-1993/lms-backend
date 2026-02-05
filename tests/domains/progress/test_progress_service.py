import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.core.observability import reset_correlation_id, set_correlation_id
from app.domains.progress import service
from app.domains.progress.schemas import ProgressCreate
from app.domains.sections.models import Section


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)


class FakeSession:
    def __init__(self, scalar_queue=None, commit_side_effect=None):
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_queue = list(scalar_queue or [])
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
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)


class _FakeDiag:
    def __init__(self, constraint_name: str):
        self.constraint_name = constraint_name


class _FakeOrig:
    def __init__(self, constraint_name: str):
        self.diag = _FakeDiag(constraint_name)


def _integrity_error(constraint_name: str) -> IntegrityError:
    return IntegrityError("stmt", {}, _FakeOrig(constraint_name))


def _enrollment(course_id: uuid.UUID | None = None) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id or uuid.uuid4(),
        is_active=True,
    )


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=1,
    )


def _video_lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Video",
        lesson_type="video",
        content={"embed_url": "https://player.example.com/lesson/1"},
        order_index=1,
        is_required=True,
    )


def _quiz_lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Quiz",
        lesson_type="quiz",
        content={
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
        },
        order_index=2,
        is_required=True,
    )


def test_complete_video_lesson() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _video_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
    )

    progress = service.mark_lesson_completed(db, progress_in)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert progress.is_completed is True
    assert progress.completed_at is not None
    assert progress.score is None


def test_complete_quiz_when_passed() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        score=85,
    )

    progress = service.mark_lesson_completed(db, progress_in)

    assert progress.is_completed is True
    assert progress.completed_at is not None
    assert progress.score == 85


def test_complete_quiz_with_answers() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])

    question_id = uuid.UUID(lesson.content["questions"][0]["id"])
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        quiz_answers={question_id: ["B"]},
    )

    progress = service.mark_lesson_completed(db, progress_in)

    assert progress.is_completed is True
    assert progress.score == 100


def test_quiz_invalid_answers_raise() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])

    question_id = uuid.UUID(lesson.content["questions"][0]["id"])
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        quiz_answers={question_id: ["Z"]},
    )

    with pytest.raises(service.InvalidQuizAnswersError):
        service.mark_lesson_completed(db, progress_in)


def test_quiz_manual_review_marks_completed() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])

    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        manual_review=True,
    )

    progress = service.mark_lesson_completed(db, progress_in)

    assert progress.is_completed is True
    assert progress.completed_at is not None
    assert progress.score is None


def test_quiz_not_passed_is_not_completed() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        score=50,
    )

    progress = service.mark_lesson_completed(db, progress_in)

    assert progress.is_completed is False
    assert progress.completed_at is None
    assert progress.score == 50


def test_prevent_duplicate_progress() -> None:
    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _video_lesson(section.id)
    db = FakeSession(
        scalar_queue=[[enrollment], [lesson], [section]],
        commit_side_effect=_integrity_error("uq_progress_enrollment_id_lesson_id"),
    )
    progress_in = ProgressCreate(
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
    )

    with pytest.raises(service.ProgressAlreadyExistsError):
        service.mark_lesson_completed(db, progress_in)

    assert db.rollback_called is True


def test_invalid_enrollment_id_raises() -> None:
    lesson = _video_lesson(uuid.uuid4())
    section = _section(uuid.uuid4())
    db = FakeSession(scalar_queue=[[], [lesson], [section]])
    progress_in = ProgressCreate(
        enrollment_id=uuid.uuid4(),
        lesson_id=lesson.id,
    )

    with pytest.raises(service.EnrollmentNotFoundError):
        service.mark_lesson_completed(db, progress_in)


def test_complete_lesson_logs_correlation_id(monkeypatch: pytest.MonkeyPatch) -> None:
    captured = {}

    def _fake_log(level, message, **fields):
        if message == "progress_completed":
            captured.update(fields)

    monkeypatch.setattr("app.domains.progress.service.log_structured", _fake_log)

    enrollment = _enrollment()
    section = _section(enrollment.course_id)
    lesson = _video_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    token = set_correlation_id("cid-progress")

    service.complete_lesson(db, enrollment.id, lesson.id)

    reset_correlation_id(token)

    assert captured["correlation_id"] == "cid-progress"
