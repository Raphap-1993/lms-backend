import uuid
from datetime import datetime, timezone

import pytest

from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.progress import service
from app.domains.progress.models import Progress
from app.domains.sections.models import Section


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeSession:
    def __init__(self, scalar_queue=None):
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_queue = list(scalar_queue or [])

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        self.commit_called = True

    def rollback(self):
        self.rollback_called = True

    def refresh(self, obj):
        self.refresh_called = True

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)


def _enrollment(course_id: uuid.UUID, is_active: bool = True) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id,
        is_active=is_active,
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


def _text_lesson(section_id: uuid.UUID) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title="Texto",
        lesson_type="text",
        content={"body": "Contenido"},
        order_index=2,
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
        order_index=3,
        is_required=True,
    )


def test_complete_video_lesson() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _video_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    result = service.complete_lesson(db, enrollment.id, lesson.id)

    assert db.commit_called is True
    assert db.refresh_called is True
    assert result["lesson_type"] == "video"
    assert result["is_completed"] is True
    assert result["score"] is None
    assert result["completed_at"] is not None


def test_complete_text_lesson() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _text_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    result = service.complete_lesson(db, enrollment.id, lesson.id)

    assert result["lesson_type"] == "text"
    assert result["is_completed"] is True
    assert result["completed_at"] is not None


def test_complete_quiz_with_valid_score() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    result = service.complete_lesson(db, enrollment.id, lesson.id, score=85)

    assert result["lesson_type"] == "quiz"
    assert result["is_completed"] is True
    assert result["score"] == 85
    assert result["completed_at"] is not None


def test_complete_quiz_with_answers() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    question_id = uuid.UUID(lesson.content["questions"][0]["id"])
    result = service.complete_lesson(
        db,
        enrollment.id,
        lesson.id,
        quiz_answers={question_id: ["B"]},
    )

    assert result["lesson_type"] == "quiz"
    assert result["is_completed"] is True
    assert result["score"] == 100


def test_quiz_with_insufficient_score_is_not_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    result = service.complete_lesson(db, enrollment.id, lesson.id, score=50)

    assert result["is_completed"] is False
    assert result["score"] == 50
    assert result["completed_at"] is None


def test_quiz_with_invalid_answers_raises() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    question_id = uuid.UUID(lesson.content["questions"][0]["id"])

    with pytest.raises(service.InvalidQuizAnswersError):
        service.complete_lesson(
            db,
            enrollment.id,
            lesson.id,
            quiz_answers={question_id: ["Z"]},
        )


def test_quiz_manual_review_marks_completed() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], []])

    result = service.complete_lesson(
        db,
        enrollment.id,
        lesson.id,
        manual_review=True,
    )

    assert result["lesson_type"] == "quiz"
    assert result["is_completed"] is True
    assert result["score"] is None
    assert result["completed_at"] is not None


def test_lesson_not_in_course_raises() -> None:
    enrollment = _enrollment(uuid.uuid4())
    section = _section(uuid.uuid4())
    lesson = _video_lesson(section.id)
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section]])

    with pytest.raises(service.LessonNotInCourseError):
        service.complete_lesson(db, enrollment.id, lesson.id)


def test_completion_is_idempotent() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _video_lesson(section.id)
    completed_at = datetime.now(timezone.utc)
    progress = Progress(
        id=uuid.uuid4(),
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        is_completed=True,
        score=None,
        completed_at=completed_at,
    )
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], [progress]])

    result = service.complete_lesson(db, enrollment.id, lesson.id)

    assert db.commit_called is False
    assert result["is_completed"] is True
    assert result["completed_at"] == completed_at


def test_quiz_manual_review_updates_existing_progress() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    section = _section(course_id)
    lesson = _quiz_lesson(section.id)
    progress = Progress(
        id=uuid.uuid4(),
        enrollment_id=enrollment.id,
        lesson_id=lesson.id,
        is_completed=False,
        score=10,
        completed_at=None,
    )
    db = FakeSession(scalar_queue=[[enrollment], [lesson], [section], [progress]])

    result = service.complete_lesson(
        db,
        enrollment.id,
        lesson.id,
        manual_review=True,
    )

    assert result["is_completed"] is True
    assert result["score"] is None
    assert result["completed_at"] is not None
