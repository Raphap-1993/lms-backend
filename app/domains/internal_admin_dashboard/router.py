"""Internal admin dashboard routes (role-protected)."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_dashboard import service
from app.domains.internal_admin_dashboard.schemas import AdminDashboardRead

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/dashboard",
    response_model=AdminDashboardRead,
    status_code=status.HTTP_200_OK,
    summary="Get internal admin dashboard",
)
def get_admin_dashboard(
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminDashboardRead:
    """Return internal admin dashboard data."""
    result = service.build_admin_dashboard(db)
    return AdminDashboardRead.model_validate(result)
