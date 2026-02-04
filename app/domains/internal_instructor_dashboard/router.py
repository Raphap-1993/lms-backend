"""Internal instructor dashboard routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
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
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
) -> InstructorDashboardRead:
    """Return internal instructor dashboard data."""
    _enforce_instructor_scope(auth_context, instructor_id)
    result = service.build_instructor_dashboard(db, instructor_id)
    return InstructorDashboardRead.model_validate(result)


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
