import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.core.auth import AuthError, decode_jwt, encode_jwt
from app.core.security import hash_password
from app.domains.auth import service
from app.domains.auth.models import RefreshToken
from app.domains.users.models import User


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeSession:
    def __init__(self, scalar_queue=None, commit_side_effect=None):
        self._scalar_queue = list(scalar_queue or [])
        self.commit_side_effect = commit_side_effect
        self.added = []
        self.executed = []
        self.committed = False
        self.rolled_back = False
        self.refreshed = []

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)

    def add(self, item):
        self.added.append(item)

    def execute(self, stmt):
        self.executed.append(stmt)
        return None

    def commit(self):
        if self.commit_side_effect:
            raise self.commit_side_effect
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def refresh(self, item):
        self.refreshed.append(item)


def _user(email: str, password: str, role: str = "student") -> User:
    return User(
        id=uuid.uuid4(),
        email=email,
        hashed_password=hash_password(password),
        role=role,
        is_active=True,
    )


def test_login_success(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(service.settings, "jwt_algorithm", os.getenv("JWT_ALGORITHM"))
    user = _user("user@example.com", "password")
    db = FakeSession(scalar_queue=[[user]])

    result = service.login(db, user.email, "password")

    assert "access_token" in result
    assert "refresh_token" in result
    assert result["token_type"] == "bearer"
    assert db.committed is True


def test_login_invalid_password(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    user = _user("user@example.com", "password")
    db = FakeSession(scalar_queue=[[user]])

    with pytest.raises(service.InvalidCredentialsError):
        service.login(db, user.email, "wrong-password")


def test_refresh_success(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setattr(service.settings, "jwt_algorithm", os.getenv("JWT_ALGORITHM"))
    user = _user("user@example.com", "password")
    refresh_token = "refresh-token"
    token_hash = service._hash_refresh_token(refresh_token, os.getenv("JWT_SECRET"))
    refresh_row = RefreshToken(
        id=uuid.uuid4(),
        token_hash=token_hash,
        user_id=user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
        revoked=False,
    )
    db = FakeSession(scalar_queue=[[refresh_row], [user]])

    result = service.refresh(db, refresh_token)

    assert "access_token" in result
    assert "refresh_token" in result
    assert refresh_row.revoked is True


def test_refresh_revoked(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    refresh_token = "refresh-token"
    token_hash = service._hash_refresh_token(refresh_token, os.getenv("JWT_SECRET"))
    refresh_row = RefreshToken(
        id=uuid.uuid4(),
        token_hash=token_hash,
        user_id=uuid.uuid4(),
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
        revoked=True,
    )
    db = FakeSession(scalar_queue=[[refresh_row]])

    with pytest.raises(service.RefreshTokenError):
        service.refresh(db, refresh_token)


def test_logout_revokes_token_with_update(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    db = FakeSession()

    result = service.logout(db, "refresh-token")

    assert result["revoked"] is True
    assert db.committed is True
    assert len(db.executed) == 1


def test_access_token_expired(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "test-secret")
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    secret = "test-secret"
    now = int(time.time())
    token = encode_jwt({"sub": "user", "role": "student", "iat": now, "exp": now - 1}, secret)

    with pytest.raises(AuthError):
        decode_jwt(token, secret)
