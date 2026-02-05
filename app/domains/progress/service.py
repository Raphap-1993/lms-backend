"""Progress domain services."""

import uuid
from datetime import datetime, timezone
from typing import Any

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.observability import get_correlation_id, log_structured
from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.progress.models import Progress
from app.domains.progress.schemas import ProgressCreate
from app.domains.sections.models import Section


class ProgressAlreadyExistsError(Exception):
    """Raised when progress already exists for an enrollment/lesson pair."""


class EnrollmentNotFoundError(Exception):
    """Raised when the enrollment does not exist."""


class EnrollmentNotActiveError(Exception):
    """Raised when the enrollment is inactive."""


class CourseNotFoundError(Exception):
    """Raised when the course does not exist."""


class LessonNotFoundError(Exception):
    """Raised when the lesson does not exist."""


class LessonNotInCourseError(Exception):
    """Raised when the lesson does not belong to the enrollment's course."""


class InvalidScoreError(Exception):
    """Raised when a quiz score is missing or invalid."""


class InvalidQuizContentError(Exception):
    """Raised when quiz content is missing passing_score."""


class InvalidQuizAnswersError(Exception):
    """Raised when submitted quiz answers are malformed."""


def _constraint_name_from_integrity_error(exc: IntegrityError) -> str | None:
    orig: Any = getattr(exc, "orig", None)
    if orig is None:
        return None
    diag = getattr(orig, "diag", None)
    if diag is not None:
        constraint_name = getattr(diag, "constraint_name", None)
        if constraint_name:
            return constraint_name
    constraint_name = getattr(orig, "constraint_name", None)
    if constraint_name:
        return constraint_name
    message = str(orig)
    if "uq_progress_enrollment_id_lesson_id" in message:
        return "uq_progress_enrollment_id_lesson_id"
    if "fk_progress_enrollment_id_enrollments" in message:
        return "fk_progress_enrollment_id_enrollments"
    if "fk_progress_lesson_id_lessons" in message:
        return "fk_progress_lesson_id_lessons"
    return None


def _get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    stmt = select(Enrollment).where(Enrollment.id == enrollment_id)
    return db.scalars(stmt).first()


def _get_lesson(db: Session, lesson_id: uuid.UUID) -> Lesson | None:
    stmt = select(Lesson).where(Lesson.id == lesson_id)
    return db.scalars(stmt).first()


def _get_course(db: Session, course_id: uuid.UUID) -> Course | None:
    stmt = select(Course).where(Course.id == course_id)
    return db.scalars(stmt).first()


def _get_section(db: Session, section_id: uuid.UUID) -> Section | None:
    stmt = select(Section).where(Section.id == section_id)
    return db.scalars(stmt).first()


def _get_progress(
    db: Session,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
) -> Progress | None:
    stmt = (
        select(Progress)
        .where(Progress.enrollment_id == enrollment_id)
        .where(Progress.lesson_id == lesson_id)
    )
    return db.scalars(stmt).first()


def _validate_quiz_score(score: int | None, passing_score: int | None) -> tuple[bool, int]:
    if score is None or not isinstance(score, int):
        raise InvalidScoreError
    if score < 0 or score > 100:
        raise InvalidScoreError
    if passing_score is None or not isinstance(passing_score, int):
        raise InvalidQuizContentError
    return score >= passing_score, score


def _parse_question_id(raw_id: object) -> uuid.UUID:
    if isinstance(raw_id, uuid.UUID):
        return raw_id
    try:
        return uuid.UUID(str(raw_id))
    except (ValueError, TypeError) as exc:
        raise InvalidQuizContentError from exc


def _normalize_option_list(raw_options: object) -> list[str]:
    if not isinstance(raw_options, list) or not raw_options:
        raise InvalidQuizContentError

    normalized_options: list[str] = []
    for option in raw_options:
        if not isinstance(option, str) or not option.strip():
            raise InvalidQuizContentError
        normalized_options.append(option)
    return normalized_options


def _normalize_correct_answers(raw_correct_answer: object) -> set[str]:
    if isinstance(raw_correct_answer, str):
        if not raw_correct_answer.strip():
            raise InvalidQuizContentError
        return {raw_correct_answer}
    if isinstance(raw_correct_answer, list) and raw_correct_answer:
        normalized: set[str] = set()
        for answer in raw_correct_answer:
            if not isinstance(answer, str) or not answer.strip():
                raise InvalidQuizContentError
            normalized.add(answer)
        return normalized
    raise InvalidQuizContentError


def _normalize_submitted_answers(
    raw_answers: dict[uuid.UUID, list[str]] | None,
) -> dict[uuid.UUID, set[str]]:
    if raw_answers is None:
        raise InvalidQuizAnswersError

    normalized_answers: dict[uuid.UUID, set[str]] = {}
    for question_id, values in raw_answers.items():
        if not isinstance(question_id, uuid.UUID):
            raise InvalidQuizAnswersError
        if not isinstance(values, list):
            raise InvalidQuizAnswersError

        normalized_values: set[str] = set()
        for value in values:
            if not isinstance(value, str) or not value.strip():
                raise InvalidQuizAnswersError
            normalized_values.add(value)
        normalized_answers[question_id] = normalized_values
    return normalized_answers


def _score_quiz_with_answers(
    lesson_content: dict[str, Any] | None,
    submitted_answers: dict[uuid.UUID, list[str]] | None,
) -> tuple[bool, int]:
    if not isinstance(lesson_content, dict):
        raise InvalidQuizContentError

    passing_score = lesson_content.get("passing_score")
    questions = lesson_content.get("questions")
    if not isinstance(passing_score, int) or passing_score < 0 or passing_score > 100:
        raise InvalidQuizContentError
    if not isinstance(questions, list) or not questions:
        raise InvalidQuizContentError

    normalized_answers = _normalize_submitted_answers(submitted_answers)

    total_questions = 0
    correct_questions = 0
    for question in questions:
        if not isinstance(question, dict):
            raise InvalidQuizContentError
        if question.get("type") != "multiple_choice":
            raise InvalidQuizContentError

        question_id = _parse_question_id(question.get("id"))
        options = _normalize_option_list(question.get("options"))
        options_set = set(options)

        correct_answers = _normalize_correct_answers(question.get("correct_answer"))
        if not correct_answers.issubset(options_set):
            raise InvalidQuizContentError

        allow_multiple_raw = question.get("allow_multiple")
        if allow_multiple_raw is not None and not isinstance(allow_multiple_raw, bool):
            raise InvalidQuizContentError
        allow_multiple = bool(allow_multiple_raw) or len(correct_answers) > 1

        selected_answers = normalized_answers.get(question_id, set())
        if not selected_answers.issubset(options_set):
            raise InvalidQuizAnswersError
        if not allow_multiple and len(selected_answers) > 1:
            raise InvalidQuizAnswersError

        if selected_answers == correct_answers:
            correct_questions += 1
        total_questions += 1

    score = int(round((correct_questions / total_questions) * 100))
    return score >= passing_score, score


def mark_lesson_completed(db: Session, progress_in: ProgressCreate) -> Progress:
    """Mark lesson progress for an enrollment."""
    enrollment = _get_enrollment(db, progress_in.enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError

    lesson = _get_lesson(db, progress_in.lesson_id)
    if lesson is None:
        raise LessonNotFoundError

    section = _get_section(db, lesson.section_id)
    if section is None or section.course_id != enrollment.course_id:
        raise LessonNotInCourseError

    is_completed = True
    completed_at: datetime | None = datetime.now(timezone.utc)
    score: int | None = None

    if lesson.lesson_type == "quiz":
        if progress_in.manual_review:
            is_completed = True
            completed_at = datetime.now(timezone.utc)
            score = None
        elif progress_in.quiz_answers is not None:
            passed, score = _score_quiz_with_answers(lesson.content, progress_in.quiz_answers)
            if not passed:
                is_completed = False
                completed_at = None
        else:
            passing_score = None
            if isinstance(lesson.content, dict):
                passing_score = lesson.content.get("passing_score")
            passed, score = _validate_quiz_score(progress_in.score, passing_score)
            if not passed:
                is_completed = False
                completed_at = None
    else:
        is_completed = True
        completed_at = datetime.now(timezone.utc)

    progress = Progress(
        enrollment_id=progress_in.enrollment_id,
        lesson_id=progress_in.lesson_id,
        is_completed=is_completed,
        score=score,
        completed_at=completed_at,
    )
    db.add(progress)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = _constraint_name_from_integrity_error(exc)
        if constraint_name == "uq_progress_enrollment_id_lesson_id":
            raise ProgressAlreadyExistsError from exc
        if constraint_name == "fk_progress_enrollment_id_enrollments":
            raise EnrollmentNotFoundError from exc
        if constraint_name == "fk_progress_lesson_id_lessons":
            raise LessonNotFoundError from exc
        raise
    db.refresh(progress)
    return progress


def _build_completion_payload(
    enrollment_id: uuid.UUID,
    lesson: Lesson,
    progress: Progress,
) -> dict[str, uuid.UUID | str | bool | int | datetime | None]:
    return {
        "enrollment_id": enrollment_id,
        "lesson_id": lesson.id,
        "lesson_type": lesson.lesson_type,
        "is_completed": progress.is_completed,
        "score": progress.score,
        "completed_at": progress.completed_at,
    }


def complete_lesson(
    db: Session,
    enrollment_id: uuid.UUID,
    lesson_id: uuid.UUID,
    score: int | None = None,
    quiz_answers: dict[uuid.UUID, list[str]] | None = None,
    manual_review: bool | None = None,
) -> dict[str, uuid.UUID | str | bool | int | datetime | None]:
    """Complete a lesson for an enrollment (idempotent)."""
    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError
    if not enrollment.is_active:
        raise EnrollmentNotActiveError

    lesson = _get_lesson(db, lesson_id)
    if lesson is None:
        raise LessonNotFoundError

    section = _get_section(db, lesson.section_id)
    if section is None or section.course_id != enrollment.course_id:
        raise LessonNotInCourseError

    existing = _get_progress(db, enrollment_id, lesson_id)
    if existing is not None:
        if lesson.lesson_type == "quiz" and manual_review and not existing.is_completed:
            existing.is_completed = True
            existing.completed_at = datetime.now(timezone.utc)
            existing.score = None
            db.add(existing)
            db.commit()
            db.refresh(existing)
            payload = _build_completion_payload(enrollment_id, lesson, existing)
            log_structured(
                "info",
                "progress_completed",
                correlation_id=get_correlation_id(),
                enrollment_id=str(enrollment_id),
                lesson_id=str(lesson_id),
                is_completed=payload["is_completed"],
                score=payload["score"],
            )
            return payload
        payload = _build_completion_payload(enrollment_id, lesson, existing)
        log_structured(
            "info",
            "progress_completed",
            correlation_id=get_correlation_id(),
            enrollment_id=str(enrollment_id),
            lesson_id=str(lesson_id),
            is_completed=payload["is_completed"],
            score=payload["score"],
        )
        return payload

    is_completed = True
    completed_at: datetime | None = datetime.now(timezone.utc)
    final_score: int | None = None

    if lesson.lesson_type == "quiz":
        if manual_review:
            is_completed = True
            completed_at = datetime.now(timezone.utc)
            final_score = None
        elif quiz_answers is not None:
            passed, final_score = _score_quiz_with_answers(lesson.content, quiz_answers)
            if not passed:
                is_completed = False
                completed_at = None
        else:
            passing_score = None
            if isinstance(lesson.content, dict):
                passing_score = lesson.content.get("passing_score")
            passed, final_score = _validate_quiz_score(score, passing_score)
            if not passed:
                is_completed = False
                completed_at = None
    else:
        is_completed = True
        completed_at = datetime.now(timezone.utc)

    progress = Progress(
        enrollment_id=enrollment_id,
        lesson_id=lesson_id,
        is_completed=is_completed,
        score=final_score,
        completed_at=completed_at,
    )
    db.add(progress)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = _constraint_name_from_integrity_error(exc)
        if constraint_name == "uq_progress_enrollment_id_lesson_id":
            existing = _get_progress(db, enrollment_id, lesson_id)
            if existing is not None:
                return _build_completion_payload(enrollment_id, lesson, existing)
            raise ProgressAlreadyExistsError from exc
        if constraint_name == "fk_progress_enrollment_id_enrollments":
            raise EnrollmentNotFoundError from exc
        if constraint_name == "fk_progress_lesson_id_lessons":
            raise LessonNotFoundError from exc
        raise
    db.refresh(progress)
    payload = _build_completion_payload(enrollment_id, lesson, progress)
    log_structured(
        "info",
        "progress_completed",
        correlation_id=get_correlation_id(),
        enrollment_id=str(enrollment_id),
        lesson_id=str(lesson_id),
        is_completed=payload["is_completed"],
        score=payload["score"],
    )
    return payload


def get_progress_for_enrollment(db: Session, enrollment_id: uuid.UUID) -> list[Progress]:
    """List progress entries for a given enrollment."""
    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError

    stmt = select(Progress).where(Progress.enrollment_id == enrollment_id)
    return list(db.scalars(stmt).all())


def get_progress_for_course(
    db: Session,
    user_id: uuid.UUID,
    course_id: uuid.UUID,
) -> list[Progress]:
    """List progress entries for a user in a specific course."""
    stmt = (
        select(Enrollment)
        .where(Enrollment.user_id == user_id)
        .where(Enrollment.course_id == course_id)
    )
    enrollment = db.scalars(stmt).first()
    if enrollment is None:
        raise EnrollmentNotFoundError

    return get_progress_for_enrollment(db, enrollment.id)


def calculate_course_progress(db: Session, enrollment_id: uuid.UUID) -> dict[str, int | uuid.UUID]:
    """Calculate course progress percentage for an enrollment."""
    enrollment = _get_enrollment(db, enrollment_id)
    if enrollment is None:
        raise EnrollmentNotFoundError
    if not enrollment.is_active:
        raise EnrollmentNotActiveError

    course = _get_course(db, enrollment.course_id)
    if course is None:
        raise CourseNotFoundError

    total_required_case = sa.case((Lesson.is_required.is_(True), 1))
    completed_required_case = sa.case(
        (sa.and_(Lesson.is_required.is_(True), Progress.is_completed.is_(True)), 1)
    )

    stmt = (
        select(
            sa.func.count(total_required_case).label("total_required"),
            sa.func.count(completed_required_case).label("completed_required"),
        )
        .select_from(Enrollment)
        .join(Course, Course.id == Enrollment.course_id)
        .join(Section, Section.course_id == Course.id)
        .join(Lesson, Lesson.section_id == Section.id)
        .outerjoin(
            Progress,
            sa.and_(
                Progress.enrollment_id == Enrollment.id,
                Progress.lesson_id == Lesson.id,
            ),
        )
        .where(Enrollment.id == enrollment_id)
    )

    row = db.execute(stmt).one()
    total_required = int(row.total_required or 0)
    completed_required = int(row.completed_required or 0)

    if total_required == 0:
        progress_percent = 0
    else:
        progress_percent = int((completed_required / total_required) * 100)

    return {
        "enrollment_id": enrollment_id,
        "course_id": enrollment.course_id,
        "total_required_lessons": total_required,
        "completed_required_lessons": completed_required,
        "progress_percent": progress_percent,
    }
