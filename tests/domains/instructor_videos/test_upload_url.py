from datetime import datetime, timezone

import pytest

from app.domains.instructor_videos import service
from app.domains.instructor_videos.schemas import UploadUrlRequest


def test_generate_upload_url(monkeypatch: pytest.MonkeyPatch) -> None:
    payload = UploadUrlRequest(provider="cloudflare_stream")

    def _fake_config():
        return "acct", "token", 3600, 3600

    def _fake_call(method, url, headers, body):
        return {
            "success": True,
            "result": {"uploadURL": "https://upload", "uid": "stream-123"},
        }

    monkeypatch.setattr(service, "_get_cf_config", _fake_config)
    monkeypatch.setattr(service, "_call_cloudflare", _fake_call)

    result = service.create_upload_url(payload)

    assert result["stream_id"] == "stream-123"
    assert result["upload_url"] == "https://upload"
    assert isinstance(result["expires_at"], datetime)
    assert result["expires_at"].tzinfo == timezone.utc


def test_invalid_provider_error() -> None:
    payload = UploadUrlRequest(provider="invalid")

    with pytest.raises(service.InvalidProviderError):
        service.create_upload_url(payload)


def test_response_structure() -> None:
    payload = UploadUrlRequest(provider="cloudflare_stream")

    def _fake_config():
        return "acct", "token", 3600, 3600

    def _fake_call(method, url, headers, body):
        return {
            "success": True,
            "result": {"uploadURL": "https://upload", "uid": "stream-456"},
        }

    monkeypatch = pytest.MonkeyPatch()
    monkeypatch.setattr(service, "_get_cf_config", _fake_config)
    monkeypatch.setattr(service, "_call_cloudflare", _fake_call)

    result = service.create_upload_url(payload)

    assert set(result.keys()) == {"provider", "stream_id", "upload_url", "expires_at"}
    monkeypatch.undo()
