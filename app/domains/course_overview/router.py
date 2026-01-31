"""Course overview read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.course_overview import service
from app.domains.course_overview.schemas import CourseOverviewRead
from app.domains.progress import service as progress_service

router = APIRouter(tags=["course-overview"])


@router.get(
    "/courses/{course_id}/overview",
    response_model=CourseOverviewRead,
    status_code=status.HTTP_200_OK,
    summary="Get course overview",
)
def get_course_overview(
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
) -> CourseOverviewRead:
    """Return course overview data for an enrollment."""
    try:
        overview = service.get_course_overview(db, course_id, enrollment_id)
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
    return CourseOverviewRead.model_validate(overview)
