"""Internal admin course instructor assignment service."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import Role
from app.domains.course_instructors.models import CourseInstructor
from app.domains.courses.models import Course
from app.domains.users.models import User


class AdminCourseInstructorAlreadyAssignedError(Exception):
    """Raised when an instructor is already assigned to a course."""


class AdminCourseInstructorCourseNotFoundError(Exception):
    """Raised when the referenced course does not exist."""


class AdminCourseInstructorNotFoundError(Exception):
    """Raised when the referenced instructor does not exist."""


class AdminCourseInstructorInvalidRoleError(Exception):
    """Raised when the referenced user is not an instructor."""


class AdminCourseInstructorPersistenceError(Exception):
    """Raised when create/delete fails at DB level."""


def _constraint_name_from_integrity_error(exc: IntegrityError) -> str | None:
    orig = getattr(exc, "orig", None)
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
    if "uq_course_instructors_course_id_instructor_id" in message:
        return "uq_course_instructors_course_id_instructor_id"
    return None


def list_course_instructors(db: Session, course_id: uuid.UUID) -> list[dict[str, object]]:
    """List instructors assigned to a course."""
    if db.scalars(select(Course.id).where(Course.id == course_id)).first() is None:
        raise AdminCourseInstructorCourseNotFoundError

    stmt = (
        select(
            CourseInstructor.id,
            CourseInstructor.course_id,
            CourseInstructor.instructor_id,
            User.email,
            CourseInstructor.assigned_at,
            CourseInstructor.assigned_by,
        )
        .join(User, User.id == CourseInstructor.instructor_id)
        .where(CourseInstructor.course_id == course_id)
        .order_by(User.email.asc())
    )
    rows = db.execute(stmt).all()
    return [
        {
            "id": assignment_id,
            "course_id": course_id_value,
            "instructor_id": instructor_id,
            "instructor_email": instructor_email,
            "assigned_at": assigned_at,
            "assigned_by": assigned_by,
        }
        for (
            assignment_id,
            course_id_value,
            instructor_id,
            instructor_email,
            assigned_at,
            assigned_by,
        ) in rows
    ]


def assign_instructor(
    db: Session,
    *,
    course_id: uuid.UUID,
    instructor_id: uuid.UUID,
    assigned_by: uuid.UUID | None,
) -> CourseInstructor:
    """Assign an instructor to a course (idempotent by constraint)."""
    _assert_course_exists(db, course_id)
    _assert_instructor_exists(db, instructor_id)

    assignment = CourseInstructor(
        course_id=course_id,
        instructor_id=instructor_id,
        assigned_by=assigned_by,
    )
    db.add(assignment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if _constraint_name_from_integrity_error(exc) == "uq_course_instructors_course_id_instructor_id":
            raise AdminCourseInstructorAlreadyAssignedError from exc
        raise AdminCourseInstructorPersistenceError from exc
    db.refresh(assignment)
    return assignment


def remove_instructor(db: Session, *, course_id: uuid.UUID, instructor_id: uuid.UUID) -> bool:
    """Remove an instructor assignment from a course."""
    stmt = (
        select(CourseInstructor)
        .where(CourseInstructor.course_id == course_id)
        .where(CourseInstructor.instructor_id == instructor_id)
    )
    assignment = db.scalars(stmt).first()
    if assignment is None:
        return False

    db.delete(assignment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminCourseInstructorPersistenceError from exc
    return True


def _assert_course_exists(db: Session, course_id: uuid.UUID) -> None:
    if db.scalars(select(Course.id).where(Course.id == course_id)).first() is None:
        raise AdminCourseInstructorCourseNotFoundError


def _assert_instructor_exists(db: Session, instructor_id: uuid.UUID) -> None:
    stmt = select(User.id, User.role, User.is_active).where(User.id == instructor_id)
    row = db.execute(stmt).first()
    if row is None:
        raise AdminCourseInstructorNotFoundError

    _, role, is_active = row
    if not is_active:
        raise AdminCourseInstructorNotFoundError
    if role != Role.INSTRUCTOR.value:
        raise AdminCourseInstructorInvalidRoleError
