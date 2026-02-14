"""Internal admin enrollment management routes (role-protected)."""

import uuid
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.core.config import settings
from app.core.email import send_email_safe
from app.core.observability import get_correlation_id, log_structured
from app.db.session import get_db
from app.domains.courses.models import Course
from app.domains.internal_admin_enrollments import service
from app.domains.internal_admin_enrollments.schemas import (
    AdminEnrollmentCreate,
    AdminEnrollmentRead,
    AdminEnrollmentsRead,
    AdminEnrollmentUpdate,
)
from app.domains.notifications.email_templates import build_enrollment_email
from app.domains.password_reset_tokens import service as password_reset_service
from app.domains.users.models import User

router = APIRouter(prefix="/internal/admin", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/enrollments",
    response_model=AdminEnrollmentsRead,
    status_code=status.HTTP_200_OK,
    summary="List enrollments for admin management",
)
def list_enrollments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: str | None = Query(default=None, max_length=320),
    user_id: uuid.UUID | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminEnrollmentsRead:
    """Return enrollments for internal admin CORD surfaces."""
    result = service.list_enrollments_paginated(
        db,
        page=page,
        page_size=page_size,
        query=q,
        user_id=user_id,
        course_id=course_id,
        is_active=is_active,
    )
    return AdminEnrollmentsRead.model_validate(result)


@router.post(
    "/enrollments",
    response_model=AdminEnrollmentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create an enrollment as admin",
)
def create_enrollment(
    payload: AdminEnrollmentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    auth_context: AuthContext = Depends(require_roles(Role.ADMIN)),
) -> AdminEnrollmentRead:
    """Create an enrollment with admin-selected activation state."""
    try:
        enrollment = service.create_enrollment(db, payload)
    except service.AdminEnrollmentAlreadyExistsError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User already enrolled in this course")
    except service.AdminEnrollmentUserNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    except service.AdminEnrollmentCourseNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    except service.AdminEnrollmentPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Enrollment could not be persisted")

    frontend_base_url = (settings.frontend_base_url or "").strip()
    if not frontend_base_url:
        log_structured(
            "warning",
            "enrollment_email_skipped_missing_frontend_base_url",
            enrollment_id=str(enrollment.id),
        )
        return AdminEnrollmentRead.model_validate(enrollment)

    created_by: uuid.UUID | None = None
    if auth_context.subject:
        try:
            created_by = uuid.UUID(auth_context.subject)
        except ValueError:
            created_by = None

    try:
        row = (
            db.execute(
                select(User.email, Course.title)
                .where(User.id == enrollment.user_id)
                .where(Course.id == enrollment.course_id)
            )
            .first()
        )
        if not row:
            return AdminEnrollmentRead.model_validate(enrollment)

        user_email, course_title = row
        token = password_reset_service.issue_token(
            db,
            user_id=enrollment.user_id,
            purpose="password_reset",
            created_by=created_by,
        )
        set_password_url = f"{frontend_base_url.rstrip('/')}/set-password?token={quote(token)}"
        login_url = f"{frontend_base_url.rstrip('/')}/login"
        content = build_enrollment_email(
            recipient_email=user_email,
            course_title=course_title,
            set_password_url=set_password_url,
            login_url=login_url,
        )
        correlation_id = get_correlation_id()
        log_structured(
            "info",
            "email_enqueued",
            status="queued",
            event_type="enrollment_confirmation",
            entity_id=str(enrollment.id),
            correlation_id=correlation_id,
            to_email=str(user_email),
            subject=content.subject,
        )
        background_tasks.add_task(
            send_email_safe,
            to_email=user_email,
            subject=content.subject,
            text=content.text,
            html=content.html,
            event_type="enrollment_confirmation",
            entity_id=str(enrollment.id),
            correlation_id=correlation_id,
        )
    except Exception as exc:
        log_structured(
            "warning",
            "enrollment_email_enqueue_failed",
            enrollment_id=str(enrollment.id),
            reason=str(exc),
        )

    return AdminEnrollmentRead.model_validate(enrollment)


@router.patch(
    "/enrollments/{enrollment_id}",
    response_model=AdminEnrollmentRead,
    status_code=status.HTTP_200_OK,
    summary="Update an enrollment as admin",
)
def update_enrollment(
    enrollment_id: uuid.UUID,
    payload: AdminEnrollmentUpdate,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminEnrollmentRead:
    """Update activation status for an enrollment."""
    if payload.is_active is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No fields to update")

    try:
        enrollment = service.update_enrollment(db, enrollment_id, payload)
    except service.AdminEnrollmentPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Enrollment could not be persisted")

    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")
    return AdminEnrollmentRead.model_validate(enrollment)


@router.delete(
    "/enrollments/{enrollment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an enrollment as admin",
)
def delete_enrollment(
    enrollment_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Delete an enrollment as admin."""
    try:
        deleted = service.delete_enrollment(db, enrollment_id)
    except service.AdminEnrollmentPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Enrollment could not be deleted")

    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
