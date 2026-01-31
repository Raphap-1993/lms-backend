"""Section domain services."""

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.sections.models import Section
from app.domains.sections.schemas import SectionCreate


class SectionOrderIndexConflictError(Exception):
    """Raised when a section uses an already taken order_index in the same course."""


class CourseNotFoundError(Exception):
    """Raised when a section references a course that does not exist."""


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
    if "uq_sections_course_id_order_index" in message:
        return "uq_sections_course_id_order_index"
    if "fk_sections_course_id_courses" in message:
        return "fk_sections_course_id_courses"
    return None


def create_section(db: Session, section_in: SectionCreate) -> Section:
    """Create and persist a new section."""
    section = Section(
        course_id=section_in.course_id,
        title=section_in.title,
        order_index=section_in.order_index,
    )
    db.add(section)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        constraint_name = _constraint_name_from_integrity_error(exc)
        if constraint_name == "uq_sections_course_id_order_index":
            raise SectionOrderIndexConflictError from exc
        if constraint_name == "fk_sections_course_id_courses":
            raise CourseNotFoundError from exc
        raise
    db.refresh(section)
    return section


def get_section_by_id(db: Session, section_id: uuid.UUID) -> Section | None:
    """Fetch a section by ID."""
    stmt = select(Section).where(Section.id == section_id)
    return db.scalars(stmt).first()


def list_sections_by_course(db: Session, course_id: uuid.UUID) -> list[Section]:
    """List all sections for a course ordered by order_index."""
    stmt = (
        select(Section)
        .where(Section.course_id == course_id)
        .order_by(Section.order_index)
    )
    sections = list(db.scalars(stmt).all())
    return sorted(sections, key=lambda section: section.order_index)
