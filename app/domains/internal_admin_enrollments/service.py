"""Internal admin enrollment management service."""

from __future__ import annotations

import math
import uuid
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.internal_admin_enrollments.schemas import AdminEnrollmentCreate, AdminEnrollmentUpdate
from app.domains.users.models import User


class AdminEnrollmentAlreadyExistsError(Exception):
    """Raised when a user is already enrolled in a course."""


class AdminEnrollmentPersistenceError(Exception):
    """Raised when create/update/delete fails at DB level."""


class AdminEnrollmentUserNotFoundError(Exception):
    """Raised when the referenced user does not exist."""


class AdminEnrollmentCourseNotFoundError(Exception):
    """Raised when the referenced course does not exist."""


def get_enrollment(db: Session, enrollment_id: uuid.UUID) -> Enrollment | None:
    """Fetch an enrollment by ID for admin management."""
    stmt = select(Enrollment).where(Enrollment.id == enrollment_id)
    return db.scalars(stmt).first()


def list_enrollments_paginated(
    db: Session,
    *,
    page: int,
    page_size: int,
    query: str | None = None,
    user_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    is_active: bool | None = None,
) -> dict[str, object]:
    """List enrollments with DB-level filters and pagination."""
    clean_query = (query or "").strip()
    base_stmt = (
        select(
            Enrollment.id,
            Enrollment.user_id,
            Enrollment.course_id,
            Enrollment.enrolled_at,
            Enrollment.is_active,
            User.email,
            Course.title,
        )
        .join(User, User.id == Enrollment.user_id)
        .join(Course, Course.id == Enrollment.course_id)
    )

    if user_id is not None:
        base_stmt = base_stmt.where(Enrollment.user_id == user_id)
    if course_id is not None:
        base_stmt = base_stmt.where(Enrollment.course_id == course_id)
    if is_active is not None:
        base_stmt = base_stmt.where(Enrollment.is_active == is_active)
    if clean_query:
        pattern = f"%{clean_query.lower()}%"
        base_stmt = base_stmt.where(
            or_(
                func.lower(User.email).like(pattern),
                func.lower(Course.title).like(pattern),
            )
        )

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total_items = int(db.execute(count_stmt).scalar_one())
    total_pages = max(1, math.ceil(total_items / page_size)) if total_items else 1
    current_page = min(max(page, 1), total_pages)
    offset = (current_page - 1) * page_size

    rows_stmt = (
        base_stmt.order_by(Enrollment.enrolled_at.desc(), Enrollment.id.desc())
        .offset(offset)
        .limit(page_size)
    )
    rows = db.execute(rows_stmt).all()

    enrollments = [
        {
            "id": enrollment_id,
            "user_id": row_user_id,
            "course_id": row_course_id,
            "enrolled_at": enrolled_at,
            "is_active": row_is_active,
            "user_email": user_email,
            "course_title": course_title,
        }
        for (
            enrollment_id,
            row_user_id,
            row_course_id,
            enrolled_at,
            row_is_active,
            user_email,
            course_title,
        ) in rows
    ]

    return {
        "contract_version": "internal-v1",
        "page": current_page,
        "page_size": page_size,
        "total_items": total_items,
        "total_pages": total_pages,
        "query": clean_query or None,
        "user_id": user_id,
        "course_id": course_id,
        "is_active": is_active,
        "enrollments": enrollments,
    }


def create_enrollment(db: Session, enrollment_in: AdminEnrollmentCreate) -> Enrollment:
    """Create an enrollment with explicit admin-controlled activation state."""
    _assert_user_exists(db, enrollment_in.user_id)
    _assert_course_exists(db, enrollment_in.course_id)

    enrollment = Enrollment(
        user_id=enrollment_in.user_id,
        course_id=enrollment_in.course_id,
        is_active=enrollment_in.is_active,
    )
    db.add(enrollment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(enrollment)
    return enrollment


def update_enrollment(
    db: Session, enrollment_id: uuid.UUID, enrollment_in: AdminEnrollmentUpdate
) -> Enrollment | None:
    """Update admin-managed enrollment fields."""
    enrollment = get_enrollment(db, enrollment_id)
    if enrollment is None:
        return None

    if enrollment_in.is_active is not None:
        enrollment.is_active = enrollment_in.is_active

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    db.refresh(enrollment)
    return enrollment


def delete_enrollment(db: Session, enrollment_id: uuid.UUID) -> bool:
    """Delete an enrollment by ID for admin management."""
    enrollment = get_enrollment(db, enrollment_id)
    if enrollment is None:
        return False

    db.delete(enrollment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        _map_integrity_error(exc)
    return True


def _assert_user_exists(db: Session, user_id: uuid.UUID) -> None:
    stmt = select(User).where(User.id == user_id)
    if db.scalars(stmt).first() is None:
        raise AdminEnrollmentUserNotFoundError


def _assert_course_exists(db: Session, course_id: uuid.UUID) -> None:
    stmt = select(Course).where(Course.id == course_id)
    if db.scalars(stmt).first() is None:
        raise AdminEnrollmentCourseNotFoundError


def _map_integrity_error(exc: IntegrityError) -> None:
    constraint_name = _constraint_name_from_integrity_error(exc)
    if constraint_name == "uq_enrollments_user_id_course_id":
        raise AdminEnrollmentAlreadyExistsError from exc
    if constraint_name == "fk_enrollments_user_id_users":
        raise AdminEnrollmentUserNotFoundError from exc
    if constraint_name == "fk_enrollments_course_id_courses":
        raise AdminEnrollmentCourseNotFoundError from exc
    raise AdminEnrollmentPersistenceError from exc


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
    if "uq_enrollments_user_id_course_id" in message:
        return "uq_enrollments_user_id_course_id"
    if "fk_enrollments_user_id_users" in message:
        return "fk_enrollments_user_id_users"
    if "fk_enrollments_course_id_courses" in message:
        return "fk_enrollments_course_id_courses"
    return None
