"""Internal admin section management service."""

from __future__ import annotations

import math
import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.internal_admin_sections.schemas import AdminSectionCreate, AdminSectionUpdate
from app.domains.sections.models import Section


class AdminSectionPersistenceError(Exception):
    """Raised when a create/update operation fails at DB level."""


class AdminSectionOrderConflictError(Exception):
    """Raised when order_index is already used in the same course."""


class AdminSectionCourseNotFoundError(Exception):
    """Raised when the referenced course does not exist."""


def get_section(db: Session, section_id: uuid.UUID) -> Section | None:
    """Fetch a section by ID for admin management."""
    stmt = select(Section).where(Section.id == section_id)
    return db.scalars(stmt).first()


def list_sections_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
    course_id: uuid.UUID | None = None,
) -> dict[str, object]:
    """List sections with DB-level filtering and pagination."""
    clean_query = (query or "").strip()
    base_stmt = select(Section)

    if course_id is not None:
        base_stmt = base_stmt.where(Section.course_id == course_id)
    if clean_query:
        pattern = f"%{clean_query.lower()}%"
        base_stmt = base_stmt.where(func.lower(Section.title).like(pattern))

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_items = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total_items / page_size)) if total_items else 1
    current_page = min(max(page, 1), total_pages)
    offset = (current_page - 1) * page_size

    sections_stmt = (
        base_stmt.order_by(Section.order_index.asc(), Section.created_at.asc())
        .offset(offset)
        .limit(page_size)
    )
    sections = list(db.scalars(sections_stmt).all())

    return {
        "contract_version": "internal-v1",
        "page": current_page,
        "page_size": page_size,
        "total_items": total_items,
        "total_pages": total_pages,
        "query": clean_query or None,
        "course_id": course_id,
        "sections": sections,
    }


def create_section(db: Session, section_in: AdminSectionCreate) -> Section:
    """Create a section with admin-controlled order and course assignment."""
    next_order_index = section_in.order_index
    if next_order_index is None:
        next_order_index = _next_order_index_for_course(db, section_in.course_id)

    section = Section(
        course_id=section_in.course_id,
        title=normalize_title(section_in.title),
        order_index=next_order_index,
    )
    db.add(section)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(section)
    return section


def update_section(db: Session, section_id: uuid.UUID, section_in: AdminSectionUpdate) -> Section | None:
    """Update admin-managed section fields."""
    section = get_section(db, section_id)
    if section is None:
        return None

    if section_in.title is not None:
        section.title = normalize_title(section_in.title)
    if section_in.order_index is not None:
        section.order_index = section_in.order_index

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(section)
    return section


def delete_section(db: Session, section_id: uuid.UUID) -> bool:
    """Delete a section by ID for admin management."""
    section = get_section(db, section_id)
    if section is None:
        return False

    db.delete(section)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    return True


def normalize_title(value: str) -> str:
    """Normalize section titles before persistence."""
    return value.strip()


def _next_order_index_for_course(db: Session, course_id: uuid.UUID) -> int:
    current_max_order = db.execute(
        select(func.coalesce(func.max(Section.order_index), 0)).where(Section.course_id == course_id)
    ).scalar_one()
    return int(current_max_order) + 1


def _map_integrity_error(exc: IntegrityError) -> None:
    constraint_name = _constraint_name_from_integrity_error(exc)
    if constraint_name == "uq_sections_course_id_order_index":
        raise AdminSectionOrderConflictError from exc
    if constraint_name == "fk_sections_course_id_courses":
        raise AdminSectionCourseNotFoundError from exc
    raise AdminSectionPersistenceError from exc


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
    if "uq_sections_course_id_order_index" in message:
        return "uq_sections_course_id_order_index"
    if "fk_sections_course_id_courses" in message:
        return "fk_sections_course_id_courses"
    return None
