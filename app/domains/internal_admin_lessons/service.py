"""Internal admin lesson management service."""

from __future__ import annotations

import math
import uuid
from typing import Any

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.internal_admin_lessons.schemas import AdminLessonCreate, AdminLessonUpdate
from app.domains.lessons.models import Lesson
from app.domains.lessons.schemas import LessonCreate, LessonType
from app.domains.sections.models import Section


class AdminLessonPersistenceError(Exception):
    """Raised when a create/update operation fails at DB level."""


class AdminLessonOrderConflictError(Exception):
    """Raised when order_index is already used in the same section."""


class AdminLessonSectionNotFoundError(Exception):
    """Raised when the referenced section does not exist."""


class AdminLessonValidationError(Exception):
    """Raised when lesson content is invalid for the lesson type."""


def get_lesson(db: Session, lesson_id: uuid.UUID) -> Lesson | None:
    """Fetch a lesson by ID for admin management."""
    stmt = select(Lesson).where(Lesson.id == lesson_id)
    return db.scalars(stmt).first()


def list_lessons_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
    section_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    lesson_type: LessonType | None = None,
) -> dict[str, object]:
    """List lessons with DB-level filtering and pagination."""
    clean_query = (query or "").strip()
    base_stmt = select(Lesson).join(Section, Section.id == Lesson.section_id)

    if section_id is not None:
        base_stmt = base_stmt.where(Lesson.section_id == section_id)
    if course_id is not None:
        base_stmt = base_stmt.where(Section.course_id == course_id)
    if lesson_type is not None:
        base_stmt = base_stmt.where(Lesson.lesson_type == lesson_type)
    if clean_query:
        pattern = f"%{clean_query.lower()}%"
        base_stmt = base_stmt.where(func.lower(Lesson.title).like(pattern))

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_items = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total_items / page_size)) if total_items else 1
    current_page = min(max(page, 1), total_pages)
    offset = (current_page - 1) * page_size

    lessons_stmt = (
        base_stmt.order_by(Section.order_index.asc(), Lesson.order_index.asc(), Lesson.created_at.asc())
        .offset(offset)
        .limit(page_size)
    )
    lessons = list(db.scalars(lessons_stmt).all())

    return {
        "contract_version": "internal-v1",
        "page": current_page,
        "page_size": page_size,
        "total_items": total_items,
        "total_pages": total_pages,
        "query": clean_query or None,
        "section_id": section_id,
        "course_id": course_id,
        "lesson_type": lesson_type,
        "lessons": lessons,
    }


def create_lesson(db: Session, lesson_in: AdminLessonCreate) -> Lesson:
    """Create a lesson with admin-controlled ordering and content payload."""
    next_order_index = lesson_in.order_index
    if next_order_index is None:
        next_order_index = _next_order_index_for_section(db, lesson_in.section_id)

    title = normalize_title(lesson_in.title)
    _validate_lesson_payload(
        section_id=lesson_in.section_id,
        title=title,
        lesson_type=lesson_in.lesson_type,
        content=lesson_in.content,
        order_index=next_order_index,
        is_required=lesson_in.is_required,
    )

    lesson = Lesson(
        section_id=lesson_in.section_id,
        title=title,
        lesson_type=lesson_in.lesson_type,
        content=lesson_in.content,
        order_index=next_order_index,
        is_required=lesson_in.is_required,
    )

    db.add(lesson)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(lesson)
    return lesson


def update_lesson(db: Session, lesson_id: uuid.UUID, lesson_in: AdminLessonUpdate) -> Lesson | None:
    """Update admin-managed lesson fields."""
    lesson = get_lesson(db, lesson_id)
    if lesson is None:
        return None

    next_title = normalize_title(lesson_in.title) if lesson_in.title is not None else lesson.title
    next_content = lesson_in.content if lesson_in.content is not None else lesson.content
    next_order_index = lesson_in.order_index if lesson_in.order_index is not None else lesson.order_index
    next_is_required = lesson_in.is_required if lesson_in.is_required is not None else lesson.is_required

    _validate_lesson_payload(
        section_id=lesson.section_id,
        title=next_title,
        lesson_type=lesson.lesson_type,
        content=next_content,
        order_index=next_order_index,
        is_required=next_is_required,
    )

    lesson.title = next_title
    lesson.content = next_content
    lesson.order_index = next_order_index
    lesson.is_required = next_is_required

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(lesson)
    return lesson


def delete_lesson(db: Session, lesson_id: uuid.UUID) -> bool:
    """Delete a lesson by ID for admin management."""
    lesson = get_lesson(db, lesson_id)
    if lesson is None:
        return False

    db.delete(lesson)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    return True


def normalize_title(value: str) -> str:
    """Normalize lesson titles before persistence."""
    return value.strip()


def _next_order_index_for_section(db: Session, section_id: uuid.UUID) -> int:
    current_max_order = db.execute(
        select(func.coalesce(func.max(Lesson.order_index), 0)).where(Lesson.section_id == section_id)
    ).scalar_one()
    return int(current_max_order) + 1


def _validate_lesson_payload(
    *,
    section_id: uuid.UUID,
    title: str,
    lesson_type: LessonType,
    content: dict[str, Any],
    order_index: int,
    is_required: bool,
) -> None:
    try:
        LessonCreate.model_validate(
            {
                "section_id": section_id,
                "title": title,
                "lesson_type": lesson_type,
                "content": content,
                "order_index": order_index,
                "is_required": is_required,
            }
        )
    except ValidationError as exc:
        raise AdminLessonValidationError(str(exc)) from exc


def _map_integrity_error(exc: IntegrityError) -> None:
    constraint_name = _constraint_name_from_integrity_error(exc)
    if constraint_name == "uq_lessons_section_id_order_index":
        raise AdminLessonOrderConflictError from exc
    if constraint_name == "fk_lessons_section_id_sections":
        raise AdminLessonSectionNotFoundError from exc
    raise AdminLessonPersistenceError from exc


def _constraint_name_from_integrity_error(exc: IntegrityError) -> str | None:
    orig: Any = getattr(exc, "orig", None)
    if orig is None:
        return None

    diag = getattr(orig, "diag", None)
    if diag is not None:
        constraint_name = getattr(diag, "constraint_name", None)
        if constraint_name:
            return str(constraint_name)

    constraint_name = getattr(orig, "constraint_name", None)
    if constraint_name:
        return str(constraint_name)

    message = str(orig)
    if "uq_lessons_section_id_order_index" in message:
        return "uq_lessons_section_id_order_index"
    if "fk_lessons_section_id_sections" in message:
        return "fk_lessons_section_id_sections"
    return None
