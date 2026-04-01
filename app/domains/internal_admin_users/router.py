"""Internal admin user management routes (role-protected)."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.core.observability import log_structured
from app.core.security import PasswordPolicyError
from app.db.session import get_db
from app.domains.internal_admin_users import service
from app.domains.internal_admin_users.schemas import (
    AdminUserCreate,
    AdminUserRead,
    AdminUsersRead,
    AdminUserUpdate,
)
from app.domains.notifications import service as notifications_service
from app.domains.notifications.email_templates import build_account_access_email
from app.domains.password_reset_tokens import service as password_reset_service

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/users",
    response_model=AdminUsersRead,
    status_code=status.HTTP_200_OK,
    summary="List users for admin management",
)
def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=320),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminUsersRead:
    """Return users for internal admin CRUD surfaces."""
    result = service.list_users_paginated(db, page=page, page_size=page_size, query=q)
    return AdminUsersRead.model_validate(result)


@router.post(
    "/users",
    response_model=AdminUserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user as admin",
)
def create_user(
    payload: AdminUserCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    auth_context: AuthContext = Depends(require_roles(Role.ADMIN)),
) -> AdminUserRead:
    """Create a user with admin-selected role and activation."""
    try:
        user = service.create_user(db, payload)
    except PasswordPolicyError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminUserAlreadyExistsError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    frontend_base_url = notifications_service.get_frontend_base_url()
    if not frontend_base_url:
        log_structured("warning", "access_email_skipped_missing_frontend_base_url", user_id=str(user.id))
        return AdminUserRead.model_validate(user)

    created_by: uuid.UUID | None = None
    if auth_context.subject:
        try:
            created_by = uuid.UUID(auth_context.subject)
        except ValueError:
            created_by = None

    try:
        token = password_reset_service.issue_token(
            db,
            user_id=user.id,
            purpose="password_reset",
            created_by=created_by,
        )
        set_password_url = notifications_service.build_set_password_url(frontend_base_url, token)
        login_url = notifications_service.build_login_url(frontend_base_url)
        content = build_account_access_email(
            recipient_email=user.email,
            set_password_url=set_password_url,
            login_url=login_url,
        )
        notifications_service.enqueue_email(
            background_tasks=background_tasks,
            to_email=user.email,
            content=content,
            event_type="account_access",
            entity_id=str(user.id),
        )
    except Exception as exc:
        log_structured("warning", "access_email_enqueue_failed", user_id=str(user.id), reason=str(exc))

    return AdminUserRead.model_validate(user)


@router.patch(
    "/users/{user_id}",
    response_model=AdminUserRead,
    status_code=status.HTTP_200_OK,
    summary="Update a user as admin",
)
def update_user(
    user_id: uuid.UUID,
    payload: AdminUserUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminUserRead:
    """Update email, password, role, or activation as admin."""
    if payload.email is None and payload.password is None and payload.role is None and payload.is_active is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")

    try:
        user = service.update_user(db, user_id, payload)
    except PasswordPolicyError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminUserAlreadyExistsError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return AdminUserRead.model_validate(user)


@router.delete(
    "/users/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a user as admin",
)
def delete_user(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete a user and related records as admin."""
    try:
        deleted = service.delete_user(db, user_id)
    except service.AdminUserPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
