"""Instructor lesson workflow routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.instructor_lessons import service
from app.domains.instructor_lessons.schemas import InstructorLessonRead, LessonReadyRead

router = APIRouter(prefix="/instructor", tags=["instructor-lessons"])


@router.get(
    "/courses/{course_id}/lessons",
    response_model=list[InstructorLessonRead],
    status_code=status.HTTP_200_OK,
    summary="List lessons with instructor readiness",
)
def list_lessons(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[InstructorLessonRead]:
    """List lessons for a course with readiness status."""
    try:
        lessons = service.get_instructor_lessons(db, course_id)
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return lessons


@router.post(
    "/lessons/{lesson_id}/mark-ready",
    response_model=LessonReadyRead,
    status_code=status.HTTP_200_OK,
    summary="Mark lesson as ready",
)
def mark_ready(
    lesson_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> LessonReadyRead:
    """Validate and mark a lesson as ready."""
    try:
        result = service.mark_lesson_ready(db, lesson_id)
    except service.LessonNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    except service.LessonNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"missing_requirements": exc.missing},
        )
    return result
