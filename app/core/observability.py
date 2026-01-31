"""Minimal observability helpers (correlation, error normalization, audit logs)."""

from __future__ import annotations

import json
import logging
import uuid
from contextvars import ContextVar
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.core.error_taxonomy import (
    CONTENT_NOT_FOUND,
    ENROLLMENT_INACTIVE,
    INTERNAL_ERROR,
    LESSON_LOCKED,
)

_CORRELATION_ID: ContextVar[str | None] = ContextVar("correlation_id", default=None)
_AUDIT_LOGS: list[dict[str, Any]] = []
_logger = logging.getLogger("observability")


def generate_correlation_id() -> str:
    return str(uuid.uuid4())


def set_correlation_id(value: str) -> object:
    return _CORRELATION_ID.set(value)


def reset_correlation_id(token: object) -> None:
    _CORRELATION_ID.reset(token)


def get_correlation_id() -> str | None:
    return _CORRELATION_ID.get()


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    """Attach a request-scoped correlation id to context and response headers."""

    async def dispatch(self, request: Request, call_next) -> Response:
        incoming = request.headers.get("X-Correlation-Id")
        correlation_id = incoming if incoming else generate_correlation_id()
        token = set_correlation_id(correlation_id)
        response = await call_next(request)
        response.headers["X-Correlation-Id"] = correlation_id
        reset_correlation_id(token)
        return response


def normalize_exception(exc: Exception) -> dict[str, str | None]:
    """Normalize an exception into a safe, structured error payload."""
    correlation_id = get_correlation_id()

    if isinstance(exc, HTTPException):
        error_type = "domain_error"
        safe_message = "Request could not be processed"
    elif isinstance(exc, SQLAlchemyError):
        error_type = "infrastructure_error"
        safe_message = "Service temporarily unavailable"
    else:
        error_type = "unexpected_error"
        safe_message = "Unexpected error"

    return {
        "error_type": error_type,
        "safe_message": safe_message,
        "correlation_id": correlation_id,
    }


def error_code_from_exception(exc: Exception) -> str:
    """Map an exception to a taxonomy error code for observability."""
    if isinstance(exc, HTTPException):
        detail = str(getattr(exc, "detail", "") or "").lower()
        if exc.status_code == 404:
            return CONTENT_NOT_FOUND
        if "inactive" in detail:
            return ENROLLMENT_INACTIVE
        if "locked" in detail:
            return LESSON_LOCKED
        if "not found" in detail:
            return CONTENT_NOT_FOUND
        return INTERNAL_ERROR
    if isinstance(exc, SQLAlchemyError):
        return INTERNAL_ERROR
    return INTERNAL_ERROR


def log_structured(level: str, message: str, **fields: Any) -> None:
    payload = {"message": message, **fields}
    try:
        serialized = json.dumps(payload, default=str)
    except TypeError:
        serialized = json.dumps({"message": message})
    getattr(_logger, level, _logger.info)(serialized)


def emit_audit_log(
    *,
    event_type: str,
    entity_id: uuid.UUID,
    correlation_id: str | None = None,
    error_code: str | None = None,
    **extra: Any,
) -> dict[str, Any]:
    """Emit a structured audit log entry (stdout + in-memory)."""
    cid = correlation_id or get_correlation_id()
    entry = {
        "event_type": event_type,
        "entity_id": str(entity_id),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "correlation_id": cid,
        **extra,
    }
    if error_code is not None:
        entry["error_code"] = error_code
    _AUDIT_LOGS.append(entry)
    log_structured("info", "audit_log", **entry)
    return entry


def log_exception(exc: Exception) -> dict[str, str | None]:
    """Log an exception with taxonomy (no response mutation)."""
    payload = normalize_exception(exc)
    error_code = error_code_from_exception(exc)
    log_structured("error", "unhandled_exception", error_code=error_code, **payload)
    emit_audit_log(
        event_type="error",
        entity_id=uuid.uuid4(),
        correlation_id=payload.get("correlation_id"),
        error_code=error_code,
    )
    return payload


def get_audit_logs() -> list[dict[str, Any]]:
    return list(_AUDIT_LOGS)


def reset_audit_logs() -> None:
    _AUDIT_LOGS.clear()
