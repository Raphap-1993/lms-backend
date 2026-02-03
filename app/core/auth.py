"""Minimal JWT auth + role resolution (read-only, optional enforcement)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from contextvars import ContextVar
from dataclasses import dataclass
from enum import Enum
from typing import Any, Callable

from fastapi import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings
from app.core.observability import log_structured


class AuthError(Exception):
    """Raised when a token cannot be verified."""


class Role(str, Enum):
    STUDENT = "student"
    INSTRUCTOR = "instructor"
    ADMIN = "admin"


@dataclass(frozen=True)
class AuthContext:
    subject: str | None
    role: Role | None
    claims: dict[str, Any]


_AUTH_CONTEXT: ContextVar[AuthContext | None] = ContextVar("auth_context", default=None)


def set_auth_context(context: AuthContext | None) -> object:
    return _AUTH_CONTEXT.set(context)


def reset_auth_context(token: object) -> None:
    _AUTH_CONTEXT.reset(token)


def get_auth_context() -> AuthContext | None:
    return _AUTH_CONTEXT.get()


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("utf-8")


def _b64url_decode(raw: str) -> bytes:
    padding = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + padding)


def _sign(message: bytes, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).digest()
    return _b64url_encode(digest)


def _parse_segment(segment: str) -> dict[str, Any]:
    decoded = _b64url_decode(segment).decode("utf-8")
    return json.loads(decoded)


def decode_jwt(token: str, secret: str, allowed_algs: set[str] | None = None) -> dict[str, Any]:
    if allowed_algs is None:
        allowed_algs = {"HS256"}

    parts = token.split(".")
    if len(parts) != 3:
        raise AuthError("Invalid token format")

    header = _parse_segment(parts[0])
    alg = header.get("alg")
    if alg not in allowed_algs:
        raise AuthError("Unsupported algorithm")

    signature = _sign(f"{parts[0]}.{parts[1]}".encode("utf-8"), secret)
    if not hmac.compare_digest(signature, parts[2]):
        raise AuthError("Invalid signature")

    payload = _parse_segment(parts[1])
    exp = payload.get("exp")
    if exp is not None:
        try:
            if int(time.time()) >= int(exp):
                raise AuthError("Token expired")
        except ValueError as exc:
            raise AuthError("Invalid exp claim") from exc

    return payload


def encode_jwt(claims: dict[str, Any], secret: str, algorithm: str = "HS256") -> str:
    if algorithm != "HS256":
        raise AuthError("Unsupported algorithm")

    header = {"alg": algorithm, "typ": "JWT"}
    header_segment = _b64url_encode(json.dumps(header).encode("utf-8"))
    payload_segment = _b64url_encode(json.dumps(claims).encode("utf-8"))
    signature = _sign(f"{header_segment}.{payload_segment}".encode("utf-8"), secret)
    return f"{header_segment}.{payload_segment}.{signature}"


def resolve_role(claims: dict[str, Any]) -> Role | None:
    raw = claims.get("role")
    try:
        return Role(raw)
    except Exception:
        return None


def build_auth_context(claims: dict[str, Any]) -> AuthContext:
    subject = claims.get("sub") or claims.get("user_id")
    role = resolve_role(claims)
    return AuthContext(subject=str(subject) if subject is not None else None, role=role, claims=claims)


def _get_auth_mode() -> str:
    return (os.getenv("AUTH_MODE", "").strip() or settings.auth_mode or "optional").lower()


def _get_jwt_secret() -> str | None:
    value = os.getenv("JWT_SECRET", "").strip() or (settings.jwt_secret or "").strip()
    return value or None


def _extract_bearer_token(header: str | None) -> str | None:
    if not header:
        return None
    prefix = "bearer "
    if header.lower().startswith(prefix):
        return header[len(prefix) :].strip()
    return None


def require_auth() -> AuthContext:
    context = get_auth_context()
    if context is None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return context


def require_roles(*roles: Role) -> Callable[[], AuthContext]:
    def dependency() -> AuthContext:
        context = require_auth()
        if context.role not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return context

    return dependency


class AuthMiddleware(BaseHTTPMiddleware):
    """Optional JWT auth parsing. Enforce only when AUTH_MODE=required."""

    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path
        if path.startswith("/auth") or path == "/health":
            return await call_next(request)

        token = _extract_bearer_token(request.headers.get("Authorization"))
        secret = _get_jwt_secret()
        mode = _get_auth_mode()
        if mode == "disabled":
            return await call_next(request)
        required = mode == "required"

        if required and not secret:
            raise RuntimeError("JWT_SECRET is required when AUTH_MODE=required")

        context_token = None
        try:
            if token and secret:
                try:
                    claims = decode_jwt(token, secret)
                    context_token = set_auth_context(build_auth_context(claims))
                except AuthError as exc:
                    log_structured("warning", "auth_invalid_token", reason=str(exc))
                    if required:
                        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
            elif token and not secret:
                log_structured("warning", "auth_missing_secret")
                if required:
                    return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
            elif required and not token:
                return JSONResponse(status_code=401, content={"detail": "Unauthorized"})

            response = await call_next(request)
            return response
        finally:
            if context_token is not None:
                reset_auth_context(context_token)
