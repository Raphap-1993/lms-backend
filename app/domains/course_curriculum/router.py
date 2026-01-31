"""Course curriculum read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.course_curriculum import service
from app.domains.course_curriculum.schemas import CourseCurriculumRead
from app.domains.progress import service as progress_service

router = APIRouter(tags=["course-curriculum"])


@router.get(
    "/courses/{course_id}/curriculum",
    response_model=CourseCurriculumRead,
    status_code=status.HTTP_200_OK,
    summary="Get course curriculum",
)
def get_course_curriculum(
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
) -> CourseCurriculumRead:
    """Return course curriculum data for an enrollment."""
    try:
        curriculum = service.get_course_curriculum(db, course_id, enrollment_id)
    except progress_service.EnrollmentNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enrollment not found",
        )
    except progress_service.EnrollmentNotActiveError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Enrollment is inactive",
        )
    except progress_service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    except service.EnrollmentCourseMismatchError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Enrollment does not belong to course",
        )
    return CourseCurriculumRead.model_validate(curriculum)
