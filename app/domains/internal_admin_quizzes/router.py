"""Internal admin quiz management routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_quizzes import service
from app.domains.internal_admin_quizzes.schemas import (
    AdminQuizCreate,
    AdminQuizRead,
    AdminQuizzesRead,
    AdminQuizUpdate,
)

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/quizzes",
    response_model=AdminQuizzesRead,
    status_code=status.HTTP_200_OK,
    summary="List quizzes for admin management",
)
def list_quizzes(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=255),
    section_id: uuid.UUID | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminQuizzesRead:
    """Return quizzes for internal admin CRUD surfaces."""
    result = service.list_quizzes_paginated(
        db,
        page=page,
        page_size=page_size,
        query=q,
        section_id=section_id,
        course_id=course_id,
    )
    return AdminQuizzesRead.model_validate(result)


@router.post(
    "/quizzes",
    response_model=AdminQuizRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a quiz as admin",
)
def create_quiz(
    payload: AdminQuizCreate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminQuizRead:
    """Create a quiz lesson inside a section with optional explicit order index."""
    if not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title is required")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        quiz = service.create_quiz(db, payload)
    except service.AdminQuizSectionNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found")
    except service.AdminQuizOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this section",
        )
    except service.AdminQuizValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminQuizPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Quiz could not be persisted")

    return AdminQuizRead.model_validate(quiz)


@router.patch(
    "/quizzes/{quiz_id}",
    response_model=AdminQuizRead,
    status_code=status.HTTP_200_OK,
    summary="Update a quiz as admin",
)
def update_quiz(
    quiz_id: uuid.UUID,
    payload: AdminQuizUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminQuizRead:
    """Update title, content, order index, or required flag for a quiz."""
    if payload.title is None and payload.content is None and payload.order_index is None and payload.is_required is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")
    if payload.title is not None and not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title cannot be blank")
    if payload.order_index is not None and payload.order_index <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Order index must be positive")

    try:
        quiz = service.update_quiz(db, quiz_id, payload)
    except service.AdminQuizOrderConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this section",
        )
    except service.AdminQuizValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminQuizPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Quiz could not be persisted")

    if quiz is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    return AdminQuizRead.model_validate(quiz)


@router.delete(
    "/quizzes/{quiz_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a quiz as admin",
)
def delete_quiz(
    quiz_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete a quiz as admin."""
    try:
        deleted = service.delete_quiz(db, quiz_id)
    except service.AdminQuizPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Quiz could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
