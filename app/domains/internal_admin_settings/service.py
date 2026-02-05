"""Internal admin integration settings service."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.secrets import (
    SecretDecryptionError,
    SecretEncryptionKeyError,
    decrypt_secret_payload,
    encrypt_secret_payload,
    mask_secret,
)
from app.domains.integration_settings.models import IntegrationSetting
from app.domains.internal_admin_settings.schemas import (
    AdminCloudflareSettingsUpdate,
    AdminIntegrationsSettingsUpdate,
)

PROVIDER_CLOUDFLARE = "cloudflare_stream"


class AdminIntegrationsPersistenceError(Exception):
    """Raised when integration settings persistence fails at DB level."""


class AdminIntegrationsSecretError(Exception):
    """Raised when integration secrets cannot be encrypted/decrypted."""


class AdminIntegrationsNoopUpdateError(Exception):
    """Raised when update payload contains no writable fields."""


def get_integrations_settings(db: Session) -> dict[str, object]:
    """Return current integration settings with safe masked secret fields."""
    cloudflare_record = _get_provider_record(db, PROVIDER_CLOUDFLARE)

    try:
        cloudflare_secrets = decrypt_secret_payload(
            cloudflare_record.secret_encrypted if cloudflare_record else None
        )
    except (SecretDecryptionError, SecretEncryptionKeyError) as exc:
        raise AdminIntegrationsSecretError from exc

    cloudflare_config = _normalize_dict(cloudflare_record.config if cloudflare_record else None)

    cloudflare_token = _first_non_empty(
        cloudflare_secrets.get("stream_api_token"),
        settings.cloudflare_stream_api_token,
    )

    return {
        "contract_version": "internal-v1",
        "cloudflare": {
            "account_id": _first_non_empty(cloudflare_config.get("account_id"), settings.cloudflare_account_id),
            "max_duration_seconds": _resolve_positive_int(
                cloudflare_config.get("max_duration_seconds"),
                settings.cloudflare_stream_max_duration_seconds,
                default=3600,
            ),
            "upload_ttl_seconds": _resolve_positive_int(
                cloudflare_config.get("upload_ttl_seconds"),
                settings.cloudflare_stream_upload_ttl_seconds,
                default=3600,
            ),
            "token_configured": bool(cloudflare_token),
            "token_masked": mask_secret(cloudflare_token),
            "updated_at": cloudflare_record.updated_at if cloudflare_record else None,
            "updated_by": cloudflare_record.updated_by if cloudflare_record else None,
        },
    }


def update_integrations_settings(
    db: Session,
    payload: AdminIntegrationsSettingsUpdate,
    *,
    updated_by: uuid.UUID | None,
) -> dict[str, object]:
    """Update one or more integration settings sections."""
    changed = False

    if payload.cloudflare is not None:
        cloudflare_record = _get_or_create_provider_record(db, PROVIDER_CLOUDFLARE)
        changed = _apply_cloudflare_update(cloudflare_record, payload.cloudflare) or changed
        if changed:
            cloudflare_record.updated_by = updated_by
            db.add(cloudflare_record)

    if not changed:
        raise AdminIntegrationsNoopUpdateError

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AdminIntegrationsPersistenceError from exc

    return get_integrations_settings(db)


def resolve_cloudflare_runtime_config(db: Session) -> tuple[str, str, int, int]:
    """Resolve cloudflare runtime config from DB settings with env fallbacks."""
    record = _get_provider_record(db, PROVIDER_CLOUDFLARE)
    config = _normalize_dict(record.config if record else None)

    try:
        secrets = decrypt_secret_payload(record.secret_encrypted if record else None)
    except (SecretDecryptionError, SecretEncryptionKeyError) as exc:
        raise AdminIntegrationsSecretError from exc

    account_id = _first_non_empty(config.get("account_id"), settings.cloudflare_account_id)
    token = _first_non_empty(secrets.get("stream_api_token"), settings.cloudflare_stream_api_token)
    max_duration = _resolve_positive_int(
        config.get("max_duration_seconds"),
        settings.cloudflare_stream_max_duration_seconds,
        default=3600,
    )
    upload_ttl = _resolve_positive_int(
        config.get("upload_ttl_seconds"),
        settings.cloudflare_stream_upload_ttl_seconds,
        default=3600,
    )

    if not account_id or not token:
        raise AdminIntegrationsSecretError("Missing cloudflare credentials")

    return account_id, token, max_duration, upload_ttl


def _apply_cloudflare_update(record: IntegrationSetting, update: AdminCloudflareSettingsUpdate) -> bool:
    fields = update.model_fields_set
    if not fields:
        return False

    config = _normalize_dict(record.config)
    secrets_changed = False
    secrets = None

    if "account_id" in fields:
        config["account_id"] = _clean_optional(update.account_id)
    if "max_duration_seconds" in fields:
        config["max_duration_seconds"] = update.max_duration_seconds
    if "upload_ttl_seconds" in fields:
        config["upload_ttl_seconds"] = update.upload_ttl_seconds
    if "stream_api_token" in fields:
        secrets = _read_provider_secrets(record)
        token = _clean_optional(update.stream_api_token)
        if token:
            secrets["stream_api_token"] = token
        else:
            secrets.pop("stream_api_token", None)
        secrets_changed = True

    record.config = {key: value for key, value in config.items() if value is not None}
    if secrets_changed:
        if secrets:
            try:
                record.secret_encrypted = encrypt_secret_payload(secrets)
            except SecretEncryptionKeyError as exc:
                raise AdminIntegrationsSecretError from exc
        else:
            record.secret_encrypted = None
    return True


def _read_provider_secrets(record: IntegrationSetting) -> dict[str, str]:
    try:
        return decrypt_secret_payload(record.secret_encrypted)
    except (SecretDecryptionError, SecretEncryptionKeyError) as exc:
        raise AdminIntegrationsSecretError from exc


def _get_provider_record(db: Session, provider: str) -> IntegrationSetting | None:
    stmt = select(IntegrationSetting).where(IntegrationSetting.provider == provider)
    return db.scalars(stmt).first()


def _get_or_create_provider_record(db: Session, provider: str) -> IntegrationSetting:
    record = _get_provider_record(db, provider)
    if record is not None:
        return record

    record = IntegrationSetting(provider=provider, config={})
    db.add(record)
    db.flush()
    return record


def _normalize_dict(value: object) -> dict[str, object]:
    if isinstance(value, dict):
        return dict(value)
    return {}


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


def _first_non_empty(*values: object) -> str | None:
    for value in values:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped:
                return stripped
    return None


def _resolve_positive_int(value: object, fallback: object, *, default: int) -> int:
    for candidate in (value, fallback):
        if isinstance(candidate, int) and candidate > 0:
            return candidate
    return default
