"""Internal admin course instructor assignment routes (role-protected)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.db.session import get_db
from app.domains.internal_admin_course_instructors import service
from app.domains.internal_admin_course_instructors.schemas import (
    AdminCourseInstructorAssign,
    AdminCourseInstructorRead,
    AdminCourseInstructorsRead,
)
from app.domains.users.models import User

router = APIRouter(prefix="/internal/admin/courses", tags=["internal-admin"], include_in_schema=False)


@router.get(
    "/{course_id}/instructors",
    response_model=AdminCourseInstructorsRead,
    status_code=status.HTTP_200_OK,
    summary="List instructors assigned to a course",
)
def list_course_instructors(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> AdminCourseInstructorsRead:
    """Return instructor assignments for a course."""
    try:
        instructors = service.list_course_instructors(db, course_id)
    except service.AdminCourseInstructorCourseNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    return AdminCourseInstructorsRead.model_validate({"course_id": course_id, "instructors": instructors})


@router.post(
    "/{course_id}/instructors",
    response_model=AdminCourseInstructorRead,
    status_code=status.HTTP_201_CREATED,
    summary="Assign an instructor to a course",
)
def assign_course_instructor(
    course_id: uuid.UUID,
    payload: AdminCourseInstructorAssign,
    auth_context: AuthContext = Depends(require_roles(Role.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminCourseInstructorRead:
    """Assign an instructor to a course."""
    assigned_by = None
    if auth_context.subject is not None:
        try:
            assigned_by = uuid.UUID(auth_context.subject)
        except ValueError:
            assigned_by = None

    try:
        assignment = service.assign_instructor(
            db,
            course_id=course_id,
            instructor_id=payload.instructor_id,
            assigned_by=assigned_by,
        )
    except service.AdminCourseInstructorCourseNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
    except service.AdminCourseInstructorNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Instructor not found")
    except service.AdminCourseInstructorInvalidRoleError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="User is not an instructor")
    except service.AdminCourseInstructorAlreadyAssignedError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Instructor already assigned")
    except service.AdminCourseInstructorPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Instructor assignment could not be persisted")

    payload_out = {
        "id": assignment.id,
        "course_id": assignment.course_id,
        "instructor_id": assignment.instructor_id,
        "instructor_email": "",
        "assigned_at": assignment.assigned_at,
        "assigned_by": assignment.assigned_by,
    }
    email = db.execute(select(User.email).where(User.id == assignment.instructor_id)).scalar_one_or_none()
    payload_out["instructor_email"] = email or ""

    return AdminCourseInstructorRead.model_validate(payload_out)


@router.delete(
    "/{course_id}/instructors/{instructor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove an instructor from a course",
)
def remove_course_instructor(
    course_id: uuid.UUID,
    instructor_id: uuid.UUID,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> Response:
    """Remove instructor assignment for a course."""
    try:
        removed = service.remove_instructor(db, course_id=course_id, instructor_id=instructor_id)
    except service.AdminCourseInstructorPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Instructor assignment could not be removed")

    if not removed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Instructor assignment not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
