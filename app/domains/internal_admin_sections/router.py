"""Internal admin section management routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_sections import service
from app.domains.internal_admin_sections.schemas import (
    AdminSectionCreate,
    AdminSectionRead,
    AdminSectionsRead,
    AdminSectionUpdate,
)

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/sections",
    response_model=AdminSectionsRead,
    status_code=status.HTTP_200_OK,
    summary="List sections for admin management",
)
def list_sections(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=255),
    course_id: uuid.UUID | None = Query(default=None),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminSectionsRead:
    """Return sections for internal admin CRUD surfaces."""
    result = service.list_sections_paginated(
        db,
        page=page,
        page_size=page_size,
        query=q,
        course_id=course_id,
    )
    return AdminSectionsRead.model_validate(result)


@router.post(
    "/sections",
    response_model=AdminSectionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a section as admin",
)
def create_section(
    payload: AdminSectionCreate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminSectionRead:
    """Create a section with optional explicit order index inside a course."""
    if not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title is required")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        section = service.create_section(db, payload)
    except service.AdminSectionOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this course",
        )
    except service.AdminSectionCourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    except service.AdminSectionPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Section could not be persisted")

    return AdminSectionRead.model_validate(section)


@router.patch(
    "/sections/{section_id}",
    response_model=AdminSectionRead,
    status_code=status.HTTP_200_OK,
    summary="Update a section as admin",
)
def update_section(
    section_id: uuid.UUID,
    payload: AdminSectionUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminSectionRead:
    """Update title or order index for a section."""
    if payload.title is None and payload.order_index is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")
    if payload.title is not None and not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title cannot be blank")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        section = service.update_section(db, section_id, payload)
    except service.AdminSectionOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this course",
        )
    except service.AdminSectionPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Section could not be persisted")

    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")

    return AdminSectionRead.model_validate(section)


@router.delete(
    "/sections/{section_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a section as admin",
)
def delete_section(
    section_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete a section and related lessons as admin."""
    try:
        deleted = service.delete_section(db, section_id)
    except service.AdminSectionPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Section could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
