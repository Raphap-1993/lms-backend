"""Internal admin course management service."""

from __future__ import annotations

import math
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section
from app.domains.internal_admin_courses.schemas import AdminCourseCreate, AdminCourseUpdate


class AdminCoursePersistenceError(Exception):
    """Raised when a create/update operation fails at DB level."""


class AdminCoursePublishValidationError(Exception):
    """Raised when a course cannot be published because readiness requirements are not met."""


def get_course(db: Session, course_id: uuid.UUID) -> Course | None:
    """Fetch a course by ID for admin management."""
    stmt = select(Course).where(Course.id == course_id)
    return db.scalars(stmt).first()


def get_course_readiness(db: Session, course_id: uuid.UUID) -> dict[str, int | bool]:
    """Return publication readiness counters for a course."""
    sections_count = int(
        db.execute(
            select(func.count()).select_from(Section).where(Section.course_id == course_id)
        ).scalar_one()
    )
    lessons_count = int(
        db.execute(
            select(func.count())
            .select_from(Lesson)
            .join(Section, Section.id == Lesson.section_id)
            .where(
                Section.course_id == course_id,
                Lesson.lesson_type != "quiz",
            )
        ).scalar_one()
    )
    quizzes_count = int(
        db.execute(
            select(func.count())
            .select_from(Lesson)
            .join(Section, Section.id == Lesson.section_id)
            .where(
                Section.course_id == course_id,
                Lesson.lesson_type == "quiz",
            )
        ).scalar_one()
    )

    return {
        "sections_count": sections_count,
        "lessons_count": lessons_count,
        "quizzes_count": quizzes_count,
        "is_publishable": sections_count > 0 and lessons_count > 0 and quizzes_count > 0,
    }


def list_courses_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
) -> dict[str, object]:
    """List courses with DB-level filtering and pagination."""
    clean_query = (query or "").strip()
    base_stmt = select(Course)

    if clean_query:
        pattern = f"%{clean_query.lower()}%"
        base_stmt = base_stmt.where(
            or_(
                func.lower(Course.title).like(pattern),
                func.lower(func.coalesce(Course.description, "")).like(pattern),
            )
        )

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_items = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total_items / page_size)) if total_items else 1
    current_page = min(max(page, 1), total_pages)
    offset = (current_page - 1) * page_size

    courses_stmt = (
        base_stmt.order_by(Course.updated_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    courses = list(db.scalars(courses_stmt).all())

    return {
        "contract_version": "internal-v1",
        "page": current_page,
        "page_size": page_size,
        "total_items": total_items,
        "total_pages": total_pages,
        "query": clean_query or None,
        "courses": courses,
    }


def create_course(db: Session, course_in: AdminCourseCreate, *, owner_id: uuid.UUID) -> Course:
    """Create a course with admin-controlled publish flag."""
    if course_in.is_published:
        raise AdminCoursePublishValidationError(
            "Course must include at least one section, lesson, and quiz before publishing"
        )

    course = Course(
        title=course_in.title.strip(),
        description=normalize_description(course_in.description),
        is_published=course_in.is_published,
        owner_id=owner_id,
    )
    db.add(course)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminCoursePersistenceError from exc
    db.refresh(course)
    return course


def update_course(db: Session, course_id: uuid.UUID, course_in: AdminCourseUpdate) -> Course | None:
    """Update admin-managed course fields."""
    course = get_course(db, course_id)
    if course is None:
        return None

    if course_in.title is not None:
        course.title = course_in.title.strip()
    if course_in.description is not None:
        course.description = normalize_description(course_in.description)
    if course_in.is_published is not None:
        if course_in.is_published:
            readiness = get_course_readiness(db, course_id)
            if not readiness["is_publishable"]:
                raise AdminCoursePublishValidationError(
                    "Course must include at least one section, lesson, and quiz before publishing"
                )
        course.is_published = course_in.is_published

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminCoursePersistenceError from exc
    db.refresh(course)
    return course


def delete_course(db: Session, course_id: uuid.UUID) -> bool:
    """Delete a course by ID for admin management."""
    course = get_course(db, course_id)
    if course is None:
        return False

    db.delete(course)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminCoursePersistenceError from exc
    return True


def normalize_description(value: str | None) -> str | None:
    """Normalize blank descriptions to None for cleaner persistence."""
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None
