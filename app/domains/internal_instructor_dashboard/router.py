"""Internal instructor dashboard routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_instructor_dashboard import service
from app.domains.internal_instructor_dashboard.schemas import InstructorDashboardRead

router = APIRouter(
    prefix="/internal/instructor",
    tags=["internal-instructor"],
    include_in_schema=False,
)


@router.get(
    "/dashboard/{instructor_id}",
    response_model=InstructorDashboardRead,
    status_code=status.HTTP_200_OK,
    summary="Get internal instructor dashboard",
)
def get_instructor_dashboard(
    instructor_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
) -> InstructorDashboardRead:
    """Return internal instructor dashboard data."""
    result = service.build_instructor_dashboard(db, instructor_id)
    return InstructorDashboardRead.model_validate(result)
