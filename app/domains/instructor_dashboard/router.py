"""Instructor dashboard read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.instructor_dashboard import service
from app.domains.instructor_dashboard.schemas import InstructorDashboardRead

router = APIRouter(prefix="/instructor", tags=["instructor-dashboard"])


@router.get(
    "/dashboard/{instructor_id}",
    response_model=InstructorDashboardRead,
    status_code=status.HTTP_200_OK,
    summary="Get instructor dashboard",
)
def get_instructor_dashboard(
    instructor_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> InstructorDashboardRead:
    """Return instructor dashboard data."""
    try:
        dashboard = service.build_instructor_dashboard(db, instructor_id)
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return InstructorDashboardRead.model_validate(dashboard)
