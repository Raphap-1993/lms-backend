import uuid
from datetime import datetime, timezone

import pytest

from app.domains.integration_settings.models import IntegrationSetting
from app.domains.internal_admin_settings import service
from app.domains.internal_admin_settings.schemas import (
    AdminCloudflareSettingsUpdate,
    AdminIntegrationsSettingsUpdate,
)


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeSession:
    def __init__(self, scalar_queue=None):
        self._scalar_queue = list(scalar_queue or [])
        self.added = []
        self.commit_called = False
        self.rollback_called = False
        self.flush_called = False

    def scalars(self, stmt):
        return FakeScalarResult(self._scalar_queue.pop(0) if self._scalar_queue else [])

    def add(self, obj):
        self.added.append(obj)

    def flush(self):
        self.flush_called = True

    def commit(self):
        self.commit_called = True

    def rollback(self):
        self.rollback_called = True


def _cloudflare_record() -> IntegrationSetting:
    return IntegrationSetting(
        id=uuid.uuid4(),
        provider="cloudflare_stream",
        config={
            "account_id": "cf-account-id",
            "max_duration_seconds": 1200,
            "upload_ttl_seconds": 900,
        },
        secret_encrypted="encrypted-token",
        updated_by=uuid.uuid4(),
        created_at=datetime(2026, 2, 5, tzinfo=timezone.utc),
        updated_at=datetime(2026, 2, 5, tzinfo=timezone.utc),
    )


def test_get_integrations_settings_returns_masked_values(monkeypatch: pytest.MonkeyPatch) -> None:
    cloudflare_record = _cloudflare_record()
    db = FakeSession(scalar_queue=[[cloudflare_record]])

    monkeypatch.setattr(
        service,
        "decrypt_secret_payload",
        lambda token: {"stream_api_token": "cf-secret-token"} if token else {},
    )

    result = service.get_integrations_settings(db)

    assert result["contract_version"] == "internal-v1"
    assert result["cloudflare"]["account_id"] == "cf-account-id"
    assert result["cloudflare"]["token_configured"] is True
    assert isinstance(result["cloudflare"]["token_masked"], str)


def test_update_integrations_settings_updates_cloudflare_and_commits(monkeypatch: pytest.MonkeyPatch) -> None:
    cloudflare_record = _cloudflare_record()
    db = FakeSession(scalar_queue=[[cloudflare_record], [cloudflare_record], []])

    monkeypatch.setattr(service, "encrypt_secret_payload", lambda payload: "encrypted-updated-token")
    monkeypatch.setattr(
        service,
        "decrypt_secret_payload",
        lambda token: {"stream_api_token": "old-token"} if token else {},
    )

    result = service.update_integrations_settings(
        db,
        AdminIntegrationsSettingsUpdate(
            cloudflare=AdminCloudflareSettingsUpdate(
                account_id="new-account",
                stream_api_token="new-token",
                max_duration_seconds=1800,
                upload_ttl_seconds=1200,
            )
        ),
        updated_by=uuid.uuid4(),
    )

    assert db.commit_called is True
    assert cloudflare_record.config["account_id"] == "new-account"
    assert cloudflare_record.config["max_duration_seconds"] == 1800
    assert cloudflare_record.config["upload_ttl_seconds"] == 1200
    assert cloudflare_record.secret_encrypted == "encrypted-updated-token"
    assert result["cloudflare"]["account_id"] == "new-account"


def test_update_integrations_settings_rejects_noop_payload() -> None:
    db = FakeSession()

    with pytest.raises(service.AdminIntegrationsNoopUpdateError):
        service.update_integrations_settings(
            db,
            AdminIntegrationsSettingsUpdate(cloudflare=AdminCloudflareSettingsUpdate()),
            updated_by=None,
        )
