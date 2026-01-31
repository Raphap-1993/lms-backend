"""Enrollment API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.courses.schemas import CourseRead
from app.domains.enrollments import service
from app.domains.enrollments.schemas import EnrollmentCreate, EnrollmentRead
from app.domains.users.schemas import UserRead

router = APIRouter(tags=["enrollments"])


@router.post(
    "/enrollments",
    response_model=EnrollmentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Enroll a user in a course",
)
def enroll_user(enrollment_in: EnrollmentCreate, db: Session = Depends(get_db)) -> EnrollmentRead:
    """Enroll a user in a course."""
    try:
        enrollment = service.enroll_user_in_course(db, enrollment_in)
    except service.EnrollmentAlreadyExistsError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User already enrolled in this course",
        )
    except service.UserNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return EnrollmentRead.model_validate(enrollment)


@router.get(
    "/users/{user_id}/courses",
    response_model=list[CourseRead],
    status_code=status.HTTP_200_OK,
    summary="List courses for a user",
)
def list_courses_for_user(user_id: uuid.UUID, db: Session = Depends(get_db)) -> list[CourseRead]:
    """List courses a user is enrolled in."""
    try:
        courses = service.list_courses_for_user(db, user_id)
    except service.UserNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return [CourseRead.model_validate(course) for course in courses]


@router.get(
    "/courses/{course_id}/users",
    response_model=list[UserRead],
    status_code=status.HTTP_200_OK,
    summary="List users for a course",
)
def list_users_for_course(course_id: uuid.UUID, db: Session = Depends(get_db)) -> list[UserRead]:
    """List users enrolled in a course."""
    try:
        users = service.list_users_for_course(db, course_id)
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return [UserRead.model_validate(user) for user in users]
