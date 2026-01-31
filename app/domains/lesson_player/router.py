"""Lesson player read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.lesson_player import service
from app.domains.lesson_player.schemas import LessonPlayerRead

router = APIRouter(tags=["lesson-player"])


@router.get(
    "/lessons/{lesson_id}/player",
    response_model=LessonPlayerRead,
    status_code=status.HTTP_200_OK,
    summary="Get lesson player",
)
def get_lesson_player(
    lesson_id: uuid.UUID,
    enrollment_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
) -> LessonPlayerRead:
    """Return lesson player data for an enrollment."""
    try:
        payload = service.get_lesson_player(db, enrollment_id, lesson_id)
    except service.EnrollmentNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found",
        )
    except service.LessonNotInCourseError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Lesson does not belong to the enrollment course",
        )
    return LessonPlayerRead.model_validate(payload)
