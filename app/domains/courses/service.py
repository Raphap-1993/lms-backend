"""Course domain services."""

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.courses.schemas import CourseCreate


class CourseAlreadyExistsError(Exception):
    """Raised when a course with the same unique field already exists."""


def create_course(db: Session, course_in: CourseCreate) -> Course:
    """Create and persist a new course."""
    course = Course(
        title=course_in.title,
        description=course_in.description,
        is_published=course_in.is_published,
    )
    db.add(course)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise CourseAlreadyExistsError from exc
    db.refresh(course)
    return course


def get_course(db: Session, course_id: uuid.UUID) -> Course | None:
    """Fetch a course by ID."""
    stmt = select(Course).where(Course.id == course_id)
    return db.scalars(stmt).first()


def list_courses(db: Session) -> list[Course]:
    """List all courses."""
    stmt = select(Course)
    return list(db.scalars(stmt).all())
