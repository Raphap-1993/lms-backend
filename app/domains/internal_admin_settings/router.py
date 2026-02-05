"""Internal admin integration settings routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_settings import service
from app.domains.internal_admin_settings.schemas import (
    AdminIntegrationsSettingsRead,
    AdminIntegrationsSettingsUpdate,
)

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/settings/integrations",
    response_model=AdminIntegrationsSettingsRead,
    status_code=status.HTTP_200_OK,
    summary="Read integration settings for admin operations",
)
def get_integrations_settings(
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminIntegrationsSettingsRead:
    """Return integration settings with masked secrets for admin UI."""
    try:
        result = service.get_integrations_settings(db)
    except service.AdminIntegrationsSecretError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Integration secrets configuration error",
        )
    return AdminIntegrationsSettingsRead.model_validate(result)


@router.patch(
    "/settings/integrations",
    response_model=AdminIntegrationsSettingsRead,
    status_code=status.HTTP_200_OK,
    summary="Update integration settings for admin operations",
)
def patch_integrations_settings(
    payload: AdminIntegrationsSettingsUpdate,
    db: Session = Depends(get_db),
    auth_context=Depends(require_roles(Role.ADMIN)),
) -> AdminIntegrationsSettingsRead:
    """Update Cloudflare integration settings."""
    if payload.cloudflare is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No settings to update")

    actor_id = _parse_subject_uuid(auth_context.subject)

    try:
        result = service.update_integrations_settings(db, payload, updated_by=actor_id)
    except service.AdminIntegrationsNoopUpdateError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No settings to update")
    except service.AdminIntegrationsSecretError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Integration secrets configuration error",
        )
    except service.AdminIntegrationsPersistenceError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Integration settings could not be saved",
        )

    return AdminIntegrationsSettingsRead.model_validate(result)


def _parse_subject_uuid(subject: str | None) -> uuid.UUID | None:
    if not subject:
        return None
    try:
        return uuid.UUID(subject)
    except (ValueError, TypeError):
        return None
