"""Instructor dashboard read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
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
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
) -> InstructorDashboardRead:
    """Return instructor dashboard data."""
    _enforce_instructor_scope(auth_context, instructor_id)
    try:
        dashboard = service.build_instructor_dashboard(db, instructor_id)
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return InstructorDashboardRead.model_validate(dashboard)


def _enforce_instructor_scope(auth_context: AuthContext, instructor_id: uuid.UUID) -> None:
    if auth_context.role != Role.INSTRUCTOR:
        return
    if auth_context.subject is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    try:
        subject_id = uuid.UUID(auth_context.subject)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    if subject_id != instructor_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
