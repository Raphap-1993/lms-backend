"""Internal admin course management routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_courses import service
from app.domains.internal_admin_courses.schemas import (
    AdminCourseCreate,
    AdminCourseRead,
    AdminCoursesRead,
    AdminCourseUpdate,
)

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/courses",
    response_model=AdminCoursesRead,
    status_code=status.HTTP_200_OK,
    summary="List courses for admin management",
)
def list_courses(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=320),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminCoursesRead:
    """Return courses for internal admin CRUD surfaces."""
    result = service.list_courses_paginated(db, page=page, page_size=page_size, query=q)
    return AdminCoursesRead.model_validate(result)


@router.get(
    "/courses/{course_id}",
    response_model=AdminCourseRead,
    status_code=status.HTTP_200_OK,
    summary="Get one course for admin management",
)
def get_course(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminCourseRead:
    """Return one course by ID for internal admin operations."""
    course = service.get_course(db, course_id)
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    return _build_admin_course_read(db, course)


@router.post(
    "/courses",
    response_model=AdminCourseRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a course as admin",
)
def create_course(
    payload: AdminCourseCreate,
    auth_context: AuthContext = Depends(require_roles(Role.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminCourseRead:
    """Create a course with title, description, and publication state."""
    if not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title is required")

    if auth_context.subject is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    try:
        owner_id = uuid.UUID(auth_context.subject)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    try:
        course = service.create_course(db, payload, owner_id=owner_id)
    except service.AdminCoursePublishValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminCoursePersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Course could not be persisted")
    return _build_admin_course_read(db, course)


@router.patch(
    "/courses/{course_id}",
    response_model=AdminCourseRead,
    status_code=status.HTTP_200_OK,
    summary="Update a course as admin",
)
def update_course(
    course_id: uuid.UUID,
    payload: AdminCourseUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminCourseRead:
    """Update title, description, or publication state as admin."""
    if payload.title is None and payload.description is None and payload.is_published is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")
    if payload.title is not None and not payload.title.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Title cannot be blank")

    try:
        course = service.update_course(db, course_id, payload)
    except service.AdminCoursePublishValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except service.AdminCoursePersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Course could not be persisted")

    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    return _build_admin_course_read(db, course)


@router.delete(
    "/courses/{course_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a course as admin",
)
def delete_course(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete a course and related records as admin."""
    try:
        deleted = service.delete_course(db, course_id)
    except service.AdminCoursePersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Course could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _build_admin_course_read(db: Session, course) -> AdminCourseRead:
    readiness = service.get_course_readiness(db, course.id)
    payload = {
        "id": course.id,
        "title": course.title,
        "description": course.description,
        "is_published": course.is_published,
        "sections_count": readiness["sections_count"],
        "lessons_count": readiness["lessons_count"],
        "quizzes_count": readiness["quizzes_count"],
        "is_publishable": readiness["is_publishable"],
        "created_at": course.created_at,
        "updated_at": course.updated_at,
    }
    return AdminCourseRead.model_validate(payload)
