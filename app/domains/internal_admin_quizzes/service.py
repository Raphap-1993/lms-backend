"""Internal admin quiz management service."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.domains.internal_admin_lessons import service as lesson_service
from app.domains.internal_admin_lessons.schemas import AdminLessonCreate, AdminLessonUpdate
from app.domains.internal_admin_quizzes.schemas import AdminQuizCreate, AdminQuizUpdate
from app.domains.lessons.models import Lesson

AdminQuizPersistenceError = lesson_service.AdminLessonPersistenceError
AdminQuizOrderConflictError = lesson_service.AdminLessonOrderConflictError
AdminQuizSectionNotFoundError = lesson_service.AdminLessonSectionNotFoundError
AdminQuizValidationError = lesson_service.AdminLessonValidationError


def get_quiz(db: Session, quiz_id: uuid.UUID) -> Lesson | None:
    """Fetch a quiz by ID for admin management."""
    lesson = lesson_service.get_lesson(db, quiz_id)
    if lesson is None or lesson.lesson_type != "quiz":
        return None
    return lesson


def list_quizzes_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
    section_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
) -> dict[str, object]:
    """List quizzes with DB-level filtering and pagination."""
    result = lesson_service.list_lessons_paginated(
        db,
        page=page,
        page_size=page_size,
        query=query,
        section_id=section_id,
        course_id=course_id,
        lesson_type="quiz",
    )
    return {
        "contract_version": result["contract_version"],
        "page": result["page"],
        "page_size": result["page_size"],
        "total_items": result["total_items"],
        "total_pages": result["total_pages"],
        "query": result["query"],
        "section_id": result["section_id"],
        "course_id": result["course_id"],
        "quizzes": result["lessons"],
    }


def create_quiz(db: Session, quiz_in: AdminQuizCreate) -> Lesson:
    """Create a quiz lesson with admin-controlled ordering and payload."""
    payload = AdminLessonCreate(
        section_id=quiz_in.section_id,
        title=quiz_in.title,
        lesson_type="quiz",
        content=quiz_in.content,
        order_index=quiz_in.order_index,
        is_required=quiz_in.is_required,
    )
    return lesson_service.create_lesson(db, payload)


def update_quiz(db: Session, quiz_id: uuid.UUID, quiz_in: AdminQuizUpdate) -> Lesson | None:
    """Update admin-managed quiz fields."""
    if get_quiz(db, quiz_id) is None:
        return None

    payload = AdminLessonUpdate(
        title=quiz_in.title,
        content=quiz_in.content,
        order_index=quiz_in.order_index,
        is_required=quiz_in.is_required,
    )
    return lesson_service.update_lesson(db, quiz_id, payload)


def delete_quiz(db: Session, quiz_id: uuid.UUID) -> bool:
    """Delete a quiz by ID for admin management."""
    if get_quiz(db, quiz_id) is None:
        return False
    return lesson_service.delete_lesson(db, quiz_id)
