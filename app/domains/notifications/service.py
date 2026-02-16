"""Notification orchestration helpers for transactional emails."""

from __future__ import annotations

import uuid
from urllib.parse import quote

from fastapi import BackgroundTasks

from app.core.config import settings
from app.core.email import send_email_safe
from app.core.observability import get_correlation_id, log_structured
from app.domains.notifications.email_templates import EmailContent


def get_frontend_base_url() -> str | None:
    """Return normalized frontend base URL configured for transactional links."""
    value = (settings.frontend_base_url or "").strip()
    if not value:
        return None
    return value.rstrip("/")


def build_login_url(frontend_base_url: str) -> str:
    """Build frontend login URL."""
    return f"{frontend_base_url.rstrip('/')}/login"


def build_set_password_url(frontend_base_url: str, token: str) -> str:
    """Build frontend set-password URL with token query parameter."""
    return f"{frontend_base_url.rstrip('/')}/set-password?token={quote(token)}"


def build_course_url(
    frontend_base_url: str,
    *,
    course_id: uuid.UUID,
    enrollment_id: uuid.UUID | None = None,
) -> str:
    """Build frontend course URL for student navigation."""
    path = f"/courses/{course_id}"
    if enrollment_id is not None:
        path = f"{path}?enrollment_id={enrollment_id}"
    return f"{frontend_base_url.rstrip('/')}{path}"


def enqueue_email(
    *,
    background_tasks: BackgroundTasks,
    to_email: str,
    content: EmailContent,
    event_type: str,
    entity_id: str,
) -> None:
    """Queue transactional email send and emit structured queue log."""
    correlation_id = get_correlation_id()
    log_structured(
        "info",
        "email_enqueued",
        status="queued",
        event_type=event_type,
        entity_id=entity_id,
        correlation_id=correlation_id,
        to_email=to_email,
        subject=content.subject,
    )
    background_tasks.add_task(
        send_email_safe,
        to_email=to_email,
        subject=content.subject,
        text=content.text,
        html=content.html,
        event_type=event_type,
        entity_id=entity_id,
        correlation_id=correlation_id,
    )
