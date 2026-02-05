"""Instructor video upload services using Cloudflare Stream."""

import json
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.domains.internal_admin_settings import service as admin_settings_service
from app.domains.instructor_videos.schemas import UploadUrlRequest


class CloudflareConfigError(Exception):
    """Raised when Cloudflare configuration is missing."""


class InvalidProviderError(Exception):
    """Raised when the provider is not supported."""


class CloudflareAPIError(Exception):
    """Raised when the Cloudflare API returns an error."""

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


def _get_cf_config() -> tuple[str, str, int, int]:
    account_id = settings.cloudflare_account_id
    api_token = settings.cloudflare_stream_api_token
    max_duration = settings.cloudflare_stream_max_duration_seconds
    upload_ttl = settings.cloudflare_stream_upload_ttl_seconds

    if not account_id or not api_token:
        raise CloudflareConfigError("Missing Cloudflare credentials")

    return account_id, api_token, max_duration, upload_ttl


def _get_cf_config_from_db(db: Session) -> tuple[str, str, int, int]:
    try:
        return admin_settings_service.resolve_cloudflare_runtime_config(db)
    except admin_settings_service.AdminIntegrationsSecretError as exc:
        raise CloudflareConfigError("Missing Cloudflare credentials") from exc


def _call_cloudflare(
    method: str,
    url: str,
    headers: dict[str, str],
    payload: dict | None = None,
) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    request = urllib.request.Request(url, data=data, headers=headers, method=method)

    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            body = response.read().decode("utf-8")
            return json.loads(body)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8") if exc.fp else ""
        raise CloudflareAPIError(body or "Cloudflare API error", exc.code) from exc
    except urllib.error.URLError as exc:
        raise CloudflareAPIError("Cloudflare API unreachable") from exc


def create_upload_url(payload: UploadUrlRequest, db: Session | None = None) -> dict[str, object]:
    """Create a direct upload URL in Cloudflare Stream."""
    if payload.provider != "cloudflare_stream":
        raise InvalidProviderError

    if db is None:
        account_id, api_token, max_duration, upload_ttl = _get_cf_config()
    else:
        account_id, api_token, max_duration, upload_ttl = _get_cf_config_from_db(db)

    expiry = datetime.now(timezone.utc) + timedelta(seconds=upload_ttl)
    expiry_str = expiry.isoformat().replace("+00:00", "Z")

    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/stream/direct_upload"
    headers = {
        "Authorization": f"Bearer {api_token}",
        "Content-Type": "application/json",
    }
    body = {
        "maxDurationSeconds": max_duration,
        "expiry": expiry_str,
    }

    response = _call_cloudflare("POST", url, headers, body)
    if not response.get("success"):
        raise CloudflareAPIError("Cloudflare API returned an error")

    result = response.get("result") or {}
    upload_url = result.get("uploadURL") or result.get("upload_url")
    stream_id = result.get("uid") or result.get("stream_id")

    if not upload_url or not stream_id:
        raise CloudflareAPIError("Cloudflare API response missing upload URL")

    return {
        "provider": "cloudflare_stream",
        "stream_id": stream_id,
        "upload_url": upload_url,
        "expires_at": expiry,
    }


def get_video_status(stream_id: str, provider: str, db: Session | None = None) -> dict[str, object]:
    """Fetch minimal status info for a Stream video."""
    if provider != "cloudflare_stream":
        raise InvalidProviderError
    if not stream_id:
        raise CloudflareAPIError("stream_id is required")

    if db is None:
        account_id, api_token, _max_duration, _upload_ttl = _get_cf_config()
    else:
        account_id, api_token, _max_duration, _upload_ttl = _get_cf_config_from_db(db)
    url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/stream/{stream_id}"
    headers = {
        "Authorization": f"Bearer {api_token}",
        "Content-Type": "application/json",
    }

    response = _call_cloudflare("GET", url, headers, None)
    if not response.get("success"):
        raise CloudflareAPIError("Cloudflare API returned an error")

    result = response.get("result") or {}
    status = result.get("status") or {}

    return {
        "provider": "cloudflare_stream",
        "stream_id": stream_id,
        "ready_to_stream": result.get("readyToStream"),
        "state": status.get("state"),
        "percent_complete": status.get("pctComplete"),
    }
