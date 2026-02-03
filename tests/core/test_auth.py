import base64
import json
import time

import pytest

from app.core.auth import (
    AuthContext,
    AuthError,
    Role,
    build_auth_context,
    decode_jwt,
    require_roles,
    resolve_role,
    reset_auth_context,
    set_auth_context,
)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("utf-8")


def _sign(message: bytes, secret: str) -> str:
    import hashlib
    import hmac

    digest = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).digest()
    return _b64url_encode(digest)


def _encode_token(payload: dict, secret: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    header_segment = _b64url_encode(json.dumps(header).encode("utf-8"))
    payload_segment = _b64url_encode(json.dumps(payload).encode("utf-8"))
    signature = _sign(f"{header_segment}.{payload_segment}".encode("utf-8"), secret)
    return f"{header_segment}.{payload_segment}.{signature}"


def test_decode_jwt_valid():
    secret = "test-secret"
    payload = {"sub": "user-1", "role": "student", "exp": int(time.time()) + 60}
    token = _encode_token(payload, secret)

    claims = decode_jwt(token, secret)

    assert claims["sub"] == "user-1"
    assert claims["role"] == "student"


def test_decode_jwt_invalid_signature():
    secret = "test-secret"
    payload = {"sub": "user-1", "exp": int(time.time()) + 60}
    token = _encode_token(payload, "wrong-secret")

    with pytest.raises(AuthError):
        decode_jwt(token, secret)


def test_decode_jwt_expired():
    secret = "test-secret"
    payload = {"sub": "user-1", "exp": int(time.time()) - 10}
    token = _encode_token(payload, secret)

    with pytest.raises(AuthError):
        decode_jwt(token, secret)


def test_role_resolution_and_context():
    claims = {"sub": "user-1", "role": "admin"}
    role = resolve_role(claims)
    assert role == Role.ADMIN

    context = build_auth_context(claims)
    assert context.subject == "user-1"
    assert context.role == Role.ADMIN


def test_require_roles_allows_matching_role():
    token = set_auth_context(AuthContext(subject="user-1", role=Role.ADMIN, claims={}))
    try:
        dependency = require_roles(Role.ADMIN)
        context = dependency()
        assert context.role == Role.ADMIN
    finally:
        reset_auth_context(token)


def test_require_roles_denies_mismatch():
    token = set_auth_context(AuthContext(subject="user-1", role=Role.STUDENT, claims={}))
    try:
        with pytest.raises(Exception):
            dependency = require_roles(Role.ADMIN)
            dependency()
    finally:
        reset_auth_context(token)
