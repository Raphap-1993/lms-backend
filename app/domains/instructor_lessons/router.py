"""Instructor lesson workflow routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.db.session import get_db
from app.domains.instructor_lessons import service
from app.domains.instructor_lessons.schemas import InstructorLessonRead, LessonReadyRead

router = APIRouter(prefix="/instructor", tags=["instructor-lessons"])


@router.get(
    "/courses/{course_id}/lessons",
    response_model=list[InstructorLessonRead],
    status_code=status.HTTP_200_OK,
    summary="List lessons with instructor readiness",
)
def list_lessons(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
) -> list[InstructorLessonRead]:
    """List lessons for a course with readiness status."""
    actor_id = _resolve_instructor_subject(auth_context)
    try:
        lessons = service.get_instructor_lessons(
            db,
            course_id,
            actor_role=auth_context.role,
            actor_id=actor_id,
        )
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    except service.CourseAccessForbiddenError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden",
        )
    except service.InstructorIdentityRequiredError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )
    return lessons


@router.post(
    "/lessons/{lesson_id}/mark-ready",
    response_model=LessonReadyRead,
    status_code=status.HTTP_200_OK,
    summary="Mark lesson as ready",
)
def mark_ready(
    lesson_id: uuid.UUID,
    db: Session = Depends(get_db),
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
) -> LessonReadyRead:
    """Validate and mark a lesson as ready."""
    actor_id = _resolve_instructor_subject(auth_context)
    try:
        result = service.mark_lesson_ready(
            db,
            lesson_id,
            actor_role=auth_context.role,
            actor_id=actor_id,
        )
    except service.LessonNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    except service.LessonNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"missing_requirements": exc.missing},
        )
    except service.LessonAccessForbiddenError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden",
        )
    except service.InstructorIdentityRequiredError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
        )
    return result


def _resolve_instructor_subject(auth_context: AuthContext) -> uuid.UUID | None:
    if auth_context.role != Role.INSTRUCTOR:
        return None
    if auth_context.subject is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    try:
        return uuid.UUID(auth_context.subject)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
