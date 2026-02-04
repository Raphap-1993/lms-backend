"""Admin lesson video attachment routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import Role, require_roles
from app.db.session import get_db
from app.domains.admin_lessons import service
from app.domains.admin_lessons.schemas import LessonVideoAttachRequest, LessonVideoRead

router = APIRouter(prefix="/admin", tags=["admin-lessons"])


@router.put(
    "/lessons/{lesson_id}/video",
    response_model=LessonVideoRead,
    status_code=status.HTTP_200_OK,
    summary="Attach a Cloudflare Stream video to a lesson",
)
def attach_video(
    lesson_id: uuid.UUID,
    payload: LessonVideoAttachRequest,
    db: Session = Depends(get_db),
    _auth=Depends(require_roles(Role.ADMIN)),
) -> LessonVideoRead:
    """Attach a Cloudflare Stream video to a lesson."""
    try:
        lesson = service.attach_video_to_lesson(db, lesson_id, payload)
    except service.LessonNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lesson not found",
        )
    except service.LessonNotVideoError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Lesson is not a video",
        )
    except service.InvalidVideoDataError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid video payload",
        )

    return LessonVideoRead.model_validate(
        {
            "lesson_id": lesson.id,
            "content": lesson.content,
        }
    )
