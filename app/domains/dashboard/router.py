"""Dashboard read model routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.dashboard import service
from app.domains.dashboard.schemas import DashboardRead

router = APIRouter(tags=["dashboard"])


@router.get(
    "/dashboard/{user_id}",
    response_model=DashboardRead,
    status_code=status.HTTP_200_OK,
    summary="Get user dashboard",
)
def get_dashboard(user_id: uuid.UUID, db: Session = Depends(get_db)) -> DashboardRead:
    """Return dashboard data for a user."""
    try:
        dashboard = service.build_dashboard(db, user_id)
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return DashboardRead.model_validate(dashboard)
