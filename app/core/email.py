"""Email delivery helpers (SMTP)."""

from __future__ import annotations

import os
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import settings
from app.core.observability import log_structured


class EmailConfigurationError(Exception):
    """Raised when email settings are missing or invalid."""


class EmailDeliveryError(Exception):
    """Raised when email could not be delivered."""


def _resolve_email_mode() -> str:
    return (os.getenv("EMAIL_MODE", "").strip() or settings.email_mode or "disabled").lower()


def _compact_fields(fields: dict[str, object]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in fields.items():
        if value is None:
            continue
        if isinstance(value, str) and not value.strip():
            continue
        result[key] = value
    return result


def send_email(
    *,
    to_email: str,
    subject: str,
    text: str,
    html: str,
    event_type: str | None = None,
    entity_id: str | None = None,
    correlation_id: str | None = None,
) -> None:
    """Send an email using the configured provider (SMTP)."""
    mode = _resolve_email_mode()
    log_fields = _compact_fields(
        {
            "to_email": to_email,
            "subject": subject,
            "event_type": event_type,
            "entity_id": entity_id,
            "correlation_id": correlation_id,
        }
    )
    if mode == "disabled":
        log_structured("info", "email_disabled_skip", status="skipped", **log_fields)
        return

    if mode != "smtp":
        raise EmailConfigurationError(f"Unsupported EMAIL_MODE: {mode}")

    sender = (os.getenv("EMAIL_FROM", "").strip() or (settings.email_from or "").strip())
    if not sender:
        raise EmailConfigurationError("Missing EMAIL_FROM")

    host = (os.getenv("SMTP_HOST", "").strip() or (settings.smtp_host or "").strip())
    if not host:
        raise EmailConfigurationError("Missing SMTP_HOST")

    port_env = os.getenv("SMTP_PORT", "").strip()
    port = int(port_env) if port_env else int(settings.smtp_port or 587)

    username = os.getenv("SMTP_USERNAME", "").strip() or (settings.smtp_username or "").strip() or None
    password = os.getenv("SMTP_PASSWORD", "").strip() or (settings.smtp_password or "").strip() or None

    use_ssl_env = os.getenv("SMTP_USE_SSL", "").strip()
    use_ssl = (use_ssl_env.lower() in {"1", "true", "yes"}) if use_ssl_env else bool(settings.smtp_use_ssl)

    use_tls_env = os.getenv("SMTP_USE_TLS", "").strip()
    use_tls = (use_tls_env.lower() in {"1", "true", "yes"}) if use_tls_env else bool(settings.smtp_use_tls)

    message = EmailMessage()
    message["From"] = sender
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(text)
    message.add_alternative(html, subtype="html")

    context = ssl.create_default_context()

    try:
        log_structured("info", "email_send_attempt", provider="smtp", status="attempt", **log_fields)
        if use_ssl:
            client: smtplib.SMTP = smtplib.SMTP_SSL(host=host, port=port, timeout=10, context=context)
        else:
            client = smtplib.SMTP(host=host, port=port, timeout=10)

        with client:
            client.ehlo()
            if use_tls and not use_ssl:
                client.starttls(context=context)
                client.ehlo()
            if username and password:
                client.login(username, password)
            refused = client.send_message(message)
            if refused:
                raise EmailDeliveryError("SMTP refused recipient(s)")
        log_structured("info", "email_send_success", provider="smtp", status="sent", **log_fields)
    except (OSError, smtplib.SMTPException) as exc:
        raise EmailDeliveryError(str(exc)) from exc


def send_email_safe(
    *,
    to_email: str,
    subject: str,
    text: str,
    html: str,
    event_type: str | None = None,
    entity_id: str | None = None,
    correlation_id: str | None = None,
) -> None:
    """Best-effort email send (logs failures instead of raising)."""
    log_fields = _compact_fields(
        {
            "to_email": to_email,
            "subject": subject,
            "event_type": event_type,
            "entity_id": entity_id,
            "correlation_id": correlation_id,
        }
    )
    try:
        send_email(
            to_email=to_email,
            subject=subject,
            text=text,
            html=html,
            event_type=event_type,
            entity_id=entity_id,
            correlation_id=correlation_id,
        )
    except EmailConfigurationError as exc:
        log_structured("warning", "email_misconfigured", status="failed", reason=str(exc), **log_fields)
    except EmailDeliveryError as exc:
        log_structured("warning", "email_delivery_failed", status="failed", reason=str(exc), **log_fields)
