"""Instructor video upload routes."""

from fastapi import APIRouter, HTTPException, Query, status

from app.domains.instructor_videos import service
from app.domains.instructor_videos.schemas import UploadUrlRead, UploadUrlRequest, VideoStatusRead

router = APIRouter(prefix="/instructor", tags=["instructor-videos"])


@router.post(
    "/videos/upload-url",
    response_model=UploadUrlRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create Cloudflare Stream upload URL",
)
def create_upload_url(payload: UploadUrlRequest) -> UploadUrlRead:
    """Create a direct upload URL for Cloudflare Stream."""
    try:
        result = service.create_upload_url(payload)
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
) -> VideoStatusRead:
    """Return minimal Cloudflare Stream status."""
    try:
        result = service.get_video_status(stream_id, provider)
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
