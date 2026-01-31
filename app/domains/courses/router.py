"""Course API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.courses import service
from app.domains.courses.schemas import CourseCreate, CourseRead

router = APIRouter(prefix="/courses", tags=["courses"])


@router.post(
    "",
    response_model=CourseRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a course",
)
def create_course(course_in: CourseCreate, db: Session = Depends(get_db)) -> CourseRead:
    """Create a new course."""
    try:
        course = service.create_course(db, course_in)
    except service.CourseAlreadyExistsError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Course already exists",
        )
    return CourseRead.model_validate(course)


@router.get(
    "/{course_id}",
    response_model=CourseRead,
    status_code=status.HTTP_200_OK,
    summary="Get a course by ID",
)
def get_course(course_id: uuid.UUID, db: Session = Depends(get_db)) -> CourseRead:
    """Retrieve a course by its ID."""
    course = service.get_course(db, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    return CourseRead.model_validate(course)


@router.get(
    "",
    response_model=list[CourseRead],
    status_code=status.HTTP_200_OK,
    summary="List courses",
)
def list_courses(db: Session = Depends(get_db)) -> list[CourseRead]:
    """List all courses."""
    courses = service.list_courses(db)
    return [CourseRead.model_validate(course) for course in courses]
