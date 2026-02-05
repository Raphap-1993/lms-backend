"""Progress API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.progress import service
from app.domains.progress.schemas import (
    CourseProgressRead,
    LessonCompleteRequest,
    LessonProgressRead,
    ProgressCreate,
    ProgressRead,
)

router = APIRouter(tags=["progress"])


@router.post(
    "/progress",
    response_model=ProgressRead,
    status_code=status.HTTP_201_CREATED,
    summary="Mark lesson progress",
)
def mark_progress(progress_in: ProgressCreate, db: Session = Depends(get_db)) -> ProgressRead:
    """Create progress for a lesson."""
    try:
        progress = service.mark_lesson_completed(db, progress_in)
    except service.ProgressAlreadyExistsError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Progress already exists for this lesson",
        )
    except service.EnrollmentNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found",
        )
    except service.LessonNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    except service.LessonNotInCourseError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Lesson does not belong to the enrollment course",
        )
    except service.InvalidScoreError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid score for quiz lesson",
        )
    except service.InvalidQuizContentError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz lesson content is invalid",
        )
    except service.InvalidQuizAnswersError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz answers payload is invalid",
        )
    return ProgressRead.model_validate(progress)


@router.post(
    "/progress/complete",
    response_model=LessonProgressRead,
    status_code=status.HTTP_200_OK,
    summary="Complete a lesson",
)
def complete_lesson(
    payload: LessonCompleteRequest,
    db: Session = Depends(get_db),
) -> LessonProgressRead:
    """Complete a lesson for an enrollment."""
    try:
        result = service.complete_lesson(
            db,
            enrollment_id=payload.enrollment_id,
            lesson_id=payload.lesson_id,
            score=payload.score,
            quiz_answers=payload.quiz_answers,
            manual_review=payload.manual_review,
        )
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
    except service.LessonNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    except service.LessonNotInCourseError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Lesson does not belong to the enrollment course",
        )
    except service.InvalidScoreError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid score for quiz lesson",
        )
    except service.InvalidQuizContentError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz lesson content is invalid",
        )
    except service.InvalidQuizAnswersError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz answers payload is invalid",
        )
    return LessonProgressRead.model_validate(result)


@router.get(
    "/enrollments/{enrollment_id}/progress",
    response_model=list[ProgressRead],
    status_code=status.HTTP_200_OK,
    summary="List progress for an enrollment",
)
def list_progress(
    enrollment_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[ProgressRead]:
    """List progress entries for an enrollment."""
    try:
        progress_entries = service.get_progress_for_enrollment(db, enrollment_id)
    except service.EnrollmentNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found",
        )
    return [ProgressRead.model_validate(entry) for entry in progress_entries]


@router.get(
    "/enrollments/{enrollment_id}/progress/percentage",
    response_model=CourseProgressRead,
    status_code=status.HTTP_200_OK,
    summary="Get course progress percentage",
)
def get_course_progress(
    enrollment_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> CourseProgressRead:
    """Calculate course progress percentage for an enrollment."""
    try:
        summary = service.calculate_course_progress(db, enrollment_id)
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
    return CourseProgressRead.model_validate(summary)
