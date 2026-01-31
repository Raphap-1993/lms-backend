"""Lesson API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.lessons import service
from app.domains.lessons.schemas import LessonCreate, LessonRead, LessonWithGatingRead

router = APIRouter(tags=["lessons"])


@router.post(
    "/lessons",
    response_model=LessonRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a lesson",
)
def create_lesson(lesson_in: LessonCreate, db: Session = Depends(get_db)) -> LessonRead:
    """Create a new lesson."""
    try:
        lesson = service.create_lesson(db, lesson_in)
    except service.LessonOrderIndexConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this section",
        )
    except service.SectionNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found",
        )
    return LessonRead.model_validate(lesson)


@router.get(
    "/lessons/{lesson_id}",
    response_model=LessonRead,
    status_code=status.HTTP_200_OK,
    summary="Get a lesson by ID",
)
def get_lesson(lesson_id: uuid.UUID, db: Session = Depends(get_db)) -> LessonRead:
    """Retrieve a lesson by its ID."""
    lesson = service.get_lesson_by_id(db, lesson_id)
    if lesson is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    return LessonRead.model_validate(lesson)


@router.get(
    "/sections/{section_id}/lessons",
    response_model=list[LessonRead],
    status_code=status.HTTP_200_OK,
    summary="List lessons by section",
)
def list_lessons_by_section(
    section_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[LessonRead]:
    """List lessons for a section."""
    lessons = service.list_lessons_by_section(db, section_id)
    return [LessonRead.model_validate(lesson) for lesson in lessons]


@router.get(
    "/enrollments/{enrollment_id}/lessons",
    response_model=list[LessonWithGatingRead],
    status_code=status.HTTP_200_OK,
    summary="List lessons with gating for an enrollment",
)
def list_lessons_with_gating(
    enrollment_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[LessonWithGatingRead]:
    """List lessons with gating information for an enrollment."""
    try:
        lessons = service.list_lessons_with_gating(db, enrollment_id)
    except service.EnrollmentNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found",
        )
    except service.EnrollmentNotActiveError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Enrollment is inactive",
        )
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return [LessonWithGatingRead.model_validate(lesson) for lesson in lessons]
