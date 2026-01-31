"""Enrollment domain services."""

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.enrollments.schemas import EnrollmentCreate
from app.domains.users.models import User


class EnrollmentAlreadyExistsError(Exception):
    """Raised when a user is already enrolled in a course."""


class UserNotFoundError(Exception):
    """Raised when a user does not exist."""


class CourseNotFoundError(Exception):
    """Raised when a course does not exist."""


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
    if "uq_enrollments_user_id_course_id" in message:
        return "uq_enrollments_user_id_course_id"
    if "fk_enrollments_user_id_users" in message:
        return "fk_enrollments_user_id_users"
    if "fk_enrollments_course_id_courses" in message:
        return "fk_enrollments_course_id_courses"
    return None


def enroll_user_in_course(db: Session, enrollment_in: EnrollmentCreate) -> Enrollment:
    """Enroll a user in a course."""
    user_stmt = select(User).where(User.id == enrollment_in.user_id)
    user = db.scalars(user_stmt).first()
    if user is None:
        raise UserNotFoundError

    course_stmt = select(Course).where(Course.id == enrollment_in.course_id)
    course = db.scalars(course_stmt).first()
    if course is None:
        raise CourseNotFoundError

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
        constraint_name = _constraint_name_from_integrity_error(exc)
        if constraint_name == "uq_enrollments_user_id_course_id":
            raise EnrollmentAlreadyExistsError from exc
        if constraint_name == "fk_enrollments_user_id_users":
            raise UserNotFoundError from exc
        if constraint_name == "fk_enrollments_course_id_courses":
            raise CourseNotFoundError from exc
        raise
    db.refresh(enrollment)
    return enrollment


def list_courses_for_user(db: Session, user_id: uuid.UUID) -> list[Course]:
    """List all courses a user is enrolled in."""
    user_stmt = select(User).where(User.id == user_id)
    user = db.scalars(user_stmt).first()
    if user is None:
        raise UserNotFoundError

    stmt = (
        select(Course)
        .join(Enrollment, Enrollment.course_id == Course.id)
        .where(Enrollment.user_id == user_id)
        .order_by(Enrollment.enrolled_at)
    )
    return list(db.scalars(stmt).all())


def list_users_for_course(db: Session, course_id: uuid.UUID) -> list[User]:
    """List all users enrolled in a course."""
    course_stmt = select(Course).where(Course.id == course_id)
    course = db.scalars(course_stmt).first()
    if course is None:
        raise CourseNotFoundError

    stmt = (
        select(User)
        .join(Enrollment, Enrollment.user_id == User.id)
        .where(Enrollment.course_id == course_id)
        .order_by(Enrollment.enrolled_at)
    )
    return list(db.scalars(stmt).all())
