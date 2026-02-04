"""Internal admin user management routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_users import service
from app.domains.internal_admin_users.schemas import (
    AdminUserCreate,
    AdminUserRead,
    AdminUsersRead,
    AdminUserUpdate,
)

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
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminUserRead:
    """Create a user with admin-selected role and activation."""
    try:
        user = service.create_user(db, payload)
    except service.AdminUserAlreadyExistsError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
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
