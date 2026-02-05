import uuid

from fastapi import HTTPException
import pytest

from app.domains.internal_admin_settings import router
from app.domains.internal_admin_settings.schemas import AdminIntegrationsSettingsUpdate


class FakeSession:
    pass


def _response_payload() -> dict[str, object]:
    return {
        "contract_version": "internal-v1",
        "cloudflare": {
            "account_id": "cf-account",
            "max_duration_seconds": 3600,
            "upload_ttl_seconds": 3600,
            "token_configured": True,
            "token_masked": "****token",
            "updated_at": None,
            "updated_by": None,
        },
    }


def test_get_integrations_settings_returns_payload(monkeypatch) -> None:
    monkeypatch.setattr(router.service, "get_integrations_settings", lambda _db: _response_payload())

    result = router.get_integrations_settings(db=FakeSession(), _auth=object())

    assert result.contract_version == "internal-v1"
    assert result.cloudflare.account_id == "cf-account"


def test_patch_integrations_settings_requires_payload_sections() -> None:
    with pytest.raises(HTTPException) as exc:
        router.patch_integrations_settings(
            payload=AdminIntegrationsSettingsUpdate(),
            db=FakeSession(),
            auth_context=type("Auth", (), {"subject": str(uuid.uuid4())})(),
        )

    assert exc.value.status_code == 422


def test_patch_integrations_settings_maps_persistence_error(monkeypatch) -> None:
    def _raise(_db, _payload, updated_by=None):
        raise router.service.AdminIntegrationsPersistenceError

    monkeypatch.setattr(router.service, "update_integrations_settings", _raise)

    with pytest.raises(HTTPException) as exc:
        router.patch_integrations_settings(
            payload=AdminIntegrationsSettingsUpdate(
                cloudflare={"account_id": "new-account"}  # type: ignore[arg-type]
            ),
            db=FakeSession(),
            auth_context=type("Auth", (), {"subject": str(uuid.uuid4())})(),
        )

    assert exc.value.status_code == 409
    assert exc.value.detail == "Integration settings could not be saved"
