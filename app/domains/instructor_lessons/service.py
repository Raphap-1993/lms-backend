"""Instructor lesson workflow services."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.instructor_lessons.schemas import InstructorLessonRead, LessonReadyRead
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section


class CourseNotFoundError(Exception):
    """Raised when the course does not exist."""


class LessonNotFoundError(Exception):
    """Raised when the lesson does not exist."""


class LessonNotReadyError(Exception):
    """Raised when a lesson does not meet readiness requirements."""

    def __init__(self, missing: list[str]):
        super().__init__("Lesson is not ready")
        self.missing = missing


def _validate_video(lesson: Lesson) -> list[str]:
    missing: list[str] = []
    content = lesson.content if isinstance(lesson.content, dict) else {}

    provider = content.get("provider")
    if provider != "cloudflare_stream":
        missing.append("provider")

    stream_id = content.get("stream_id")
    if not isinstance(stream_id, str) or not stream_id.strip():
        missing.append("stream_id")

    duration_seconds = content.get("duration_seconds")
    if not isinstance(duration_seconds, int) or duration_seconds <= 0:
        missing.append("duration_seconds")

    return missing


def _validate_text(lesson: Lesson) -> list[str]:
    content = lesson.content if isinstance(lesson.content, dict) else {}
    body = content.get("body")
    if not isinstance(body, str) or not body.strip():
        return ["body"]
    return []


def _validate_quiz(lesson: Lesson) -> list[str]:
    missing: list[str] = []
    content = lesson.content if isinstance(lesson.content, dict) else {}

    questions = content.get("questions")
    if not isinstance(questions, list) or len(questions) == 0:
        missing.append("questions")

    passing_score = content.get("passing_score")
    if not isinstance(passing_score, int):
        missing.append("passing_score")

    return missing


def _missing_requirements(lesson: Lesson) -> list[str]:
    if lesson.lesson_type == "video":
        return _validate_video(lesson)
    if lesson.lesson_type == "text":
        return _validate_text(lesson)
    if lesson.lesson_type == "quiz":
        return _validate_quiz(lesson)
    return ["lesson_type"]


def _has_video(lesson: Lesson) -> bool:
    if lesson.lesson_type != "video":
        return False
    content = lesson.content if isinstance(lesson.content, dict) else {}
    provider = content.get("provider")
    stream_id = content.get("stream_id")
    return provider == "cloudflare_stream" and isinstance(stream_id, str) and bool(stream_id)


def get_instructor_lessons(db: Session, course_id: uuid.UUID) -> list[InstructorLessonRead]:
    """List lessons for a course with instructor readiness status."""
    course = db.scalars(select(Course).where(Course.id == course_id)).first()
    if course is None:
        raise CourseNotFoundError

    stmt = (
        select(Lesson)
        .join(Section, Section.id == Lesson.section_id)
        .where(Section.course_id == course_id)
        .order_by(Section.order_index, Lesson.order_index)
    )
    lessons = list(db.scalars(stmt).all())

    result: list[InstructorLessonRead] = []
    for lesson in lessons:
        missing = _missing_requirements(lesson)
        is_ready = len(missing) == 0
        status = "ready" if is_ready else "draft"
        result.append(
            InstructorLessonRead(
                lesson_id=lesson.id,
                title=lesson.title,
                lesson_type=lesson.lesson_type,
                has_video=_has_video(lesson),
                is_ready=is_ready,
                missing_requirements=missing,
                status=status,
            )
        )

    return result


def mark_lesson_ready(db: Session, lesson_id: uuid.UUID) -> LessonReadyRead:
    """Validate lesson content and mark it ready (no persistence)."""
    lesson = db.scalars(select(Lesson).where(Lesson.id == lesson_id)).first()
    if lesson is None:
        raise LessonNotFoundError

    missing = _missing_requirements(lesson)
    if missing:
        raise LessonNotReadyError(missing)

    return LessonReadyRead(
        lesson_id=lesson.id,
        status="ready",
        is_ready=True,
        missing_requirements=[],
    )
