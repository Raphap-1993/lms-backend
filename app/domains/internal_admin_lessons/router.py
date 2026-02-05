"""Internal admin lesson management routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_lessons import service
from app.domains.internal_admin_lessons.schemas import (
    AdminLessonCreate,
    AdminLessonRead,
    AdminLessonsRead,
    AdminLessonUpdate,
)
from app.domains.lessons.schemas import LessonType

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/lessons",
    response_model=AdminLessonsRead,
    status_code=status.HTTP_200_OK,
    summary="List lessons for admin management",
)
def list_lessons(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=255),
    section_id: uuid.UUID | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    lesson_type: LessonType | None = Query(default=None),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminLessonsRead:
    """Return lessons for internal admin CRUD surfaces."""
    result = service.list_lessons_paginated(
        db,
        page=page,
        page_size=page_size,
        query=q,
        section_id=section_id,
        course_id=course_id,
        lesson_type=lesson_type,
    )
    return AdminLessonsRead.model_validate(result)


@router.post(
    "/lessons",
    response_model=AdminLessonRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a lesson as admin",
)
def create_lesson(
    payload: AdminLessonCreate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminLessonRead:
    """Create a lesson inside a section with optional explicit order index."""
    if not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title is required")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        lesson = service.create_lesson(db, payload)
    except service.AdminLessonSectionNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")
    except service.AdminLessonOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this section",
        )
    except service.AdminLessonValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminLessonPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Lesson could not be persisted")

    return AdminLessonRead.model_validate(lesson)


@router.patch(
    "/lessons/{lesson_id}",
    response_model=AdminLessonRead,
    status_code=status.HTTP_200_OK,
    summary="Update a lesson as admin",
)
def update_lesson(
    lesson_id: uuid.UUID,
    payload: AdminLessonUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminLessonRead:
    """Update title, content, order index, or required flag for a lesson."""
    if payload.title is None and payload.content is None and payload.order_index is None and payload.is_required is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")
    if payload.title is not None and not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title cannot be blank")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        lesson = service.update_lesson(db, lesson_id, payload)
    except service.AdminLessonOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this section",
        )
    except service.AdminLessonValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminLessonPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Lesson could not be persisted")

    if lesson is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")

    return AdminLessonRead.model_validate(lesson)


@router.delete(
    "/lessons/{lesson_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a lesson as admin",
)
def delete_lesson(
    lesson_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete a lesson as admin."""
    try:
        deleted = service.delete_lesson(db, lesson_id)
    except service.AdminLessonPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Lesson could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
