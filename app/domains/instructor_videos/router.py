"""Instructor video upload routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, Role, require_roles
from app.db.session import get_db
from app.domains.instructor_videos import service
from app.domains.instructor_videos.schemas import UploadUrlRead, UploadUrlRequest, VideoStatusRead

router = APIRouter(prefix="/instructor", tags=["instructor-videos"])


@router.post(
    "/videos/upload-url",
    response_model=UploadUrlRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create Cloudflare Stream upload URL",
)
def create_upload_url(
    payload: UploadUrlRequest,
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
    db: Session = Depends(get_db),
) -> UploadUrlRead:
    """Create a direct upload URL for Cloudflare Stream."""
    _require_instructor_subject(auth_context)
    try:
        result = service.create_upload_url(payload, db=db)
    except service.InvalidProviderError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid provider",
        )
    except service.CloudflareConfigError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Cloudflare configuration missing",
        )
    except service.CloudflareAPIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
    return UploadUrlRead.model_validate(result)


@router.get(
    "/videos/{stream_id}/status",
    response_model=VideoStatusRead,
    status_code=status.HTTP_200_OK,
    summary="Get Cloudflare Stream upload status",
)
def get_status(
    stream_id: str,
    provider: str = Query("cloudflare_stream"),
    auth_context: AuthContext = Depends(require_roles(Role.INSTRUCTOR, Role.ADMIN)),
    db: Session = Depends(get_db),
) -> VideoStatusRead:
    """Return minimal Cloudflare Stream status."""
    _require_instructor_subject(auth_context)
    try:
        result = service.get_video_status(stream_id, provider, db=db)
    except service.InvalidProviderError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid provider",
        )
    except service.CloudflareConfigError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Cloudflare configuration missing",
        )
    except service.CloudflareAPIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        )
    return VideoStatusRead.model_validate(result)


def _require_instructor_subject(auth_context: AuthContext) -> None:
    if auth_context.role != Role.INSTRUCTOR:
        return
    if auth_context.subject is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
