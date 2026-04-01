import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.core.security import PasswordPolicyError
from app.domains.password_reset_tokens.models import PasswordResetToken
from app.domains.password_reset_tokens import service
from app.domains.users.models import User


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeSession:
    def __init__(self, *, scalar_queue=None, commit_side_effect=None):
        self.added = []
        self.executed = []
        self.commit_called = False
        self.rollback_called = False
        self.refresh_called = False
        self._scalar_queue = list(scalar_queue or [])
        self._commit_side_effect = commit_side_effect

    def add(self, obj):
        self.added.append(obj)

    def execute(self, stmt):
        self.executed.append(stmt)
        return FakeScalarResult([])

    def commit(self):
        self.commit_called = True
        if self._commit_side_effect:
            raise self._commit_side_effect

    def rollback(self):
        self.rollback_called = True

    def refresh(self, obj):
        self.refresh_called = True

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def test_issue_token_raises_when_user_missing(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")
    db = FakeSession(scalar_queue=[[]])

    with pytest.raises(service.PasswordResetUserNotFoundError):
        service.issue_token(db, user_id=uuid.uuid4(), purpose="password_reset")


def test_issue_token_persists_row(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")
    monkeypatch.setattr(service.secrets, "token_urlsafe", lambda _: "fixed-token")

    user_id = uuid.uuid4()
    db = FakeSession(scalar_queue=[[user_id]])

    token = service.issue_token(db, user_id=user_id, purpose="password_reset")

    assert token == "fixed-token"
    assert db.commit_called is True
    assert db.refresh_called is True
    assert len(db.added) == 1
    row = db.added[0]
    assert isinstance(row, PasswordResetToken)
    assert row.user_id == user_id
    assert row.purpose == "password_reset"
    assert isinstance(row.token_hash, str)
    assert len(row.token_hash) == 64


def test_consume_token_sets_password_and_consumes(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")

    token = "fixed-token"
    user_id = uuid.uuid4()

    token_hash = service._hash_token(token, purpose="password_reset")
    row = PasswordResetToken(
        id=uuid.uuid4(),
        user_id=user_id,
        token_hash=token_hash,
        purpose="password_reset",
        expires_at=_utcnow() + timedelta(hours=1),
        consumed_at=None,
        created_by=None,
        created_at=_utcnow(),
    )
    user = User(
        id=user_id,
        email="student@example.com",
        hashed_password="old_hash",
        role="student",
        is_active=True,
        created_at=_utcnow(),
        updated_at=_utcnow(),
    )

    db = FakeSession(scalar_queue=[[row], [user]])

    returned_user_id = service.consume_token_and_set_password(
        db,
        token=token,
        purpose="password_reset",
        new_password="New_password_123",
    )

    assert returned_user_id == user_id
    assert db.commit_called is True
    assert row.consumed_at is not None
    assert user.hashed_password != "old_hash"


def test_consume_token_rejects_expired(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")

    token = "fixed-token"
    user_id = uuid.uuid4()
    token_hash = service._hash_token(token, purpose="password_reset")
    row = PasswordResetToken(
        id=uuid.uuid4(),
        user_id=user_id,
        token_hash=token_hash,
        purpose="password_reset",
        expires_at=_utcnow() - timedelta(minutes=1),
        consumed_at=None,
        created_by=None,
        created_at=_utcnow(),
    )

    db = FakeSession(scalar_queue=[[row]])

    with pytest.raises(service.PasswordResetTokenExpiredError):
        service.consume_token_and_set_password(
            db,
            token=token,
            purpose="password_reset",
            new_password="new_password_123",
        )

    assert db.commit_called is False


def test_consume_token_rejects_consumed(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")

    token = "fixed-token"
    user_id = uuid.uuid4()
    token_hash = service._hash_token(token, purpose="password_reset")
    row = PasswordResetToken(
        id=uuid.uuid4(),
        user_id=user_id,
        token_hash=token_hash,
        purpose="password_reset",
        expires_at=_utcnow() + timedelta(hours=1),
        consumed_at=_utcnow(),
        created_by=None,
        created_at=_utcnow(),
    )

    db = FakeSession(scalar_queue=[[row]])

    with pytest.raises(service.PasswordResetTokenConsumedError):
        service.consume_token_and_set_password(
            db,
            token=token,
            purpose="password_reset",
            new_password="new_password_123",
        )

    assert db.commit_called is False


def test_issue_token_rejects_rate_limited_requests(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")

    user_id = uuid.uuid4()
    recent = _utcnow()
    db = FakeSession(scalar_queue=[[user_id], [recent]])

    with pytest.raises(service.PasswordResetTokenRateLimitedError):
        service.issue_token(
            db,
            user_id=user_id,
            purpose="password_reset",
            min_interval_seconds=service.PASSWORD_RESET_REQUEST_MIN_INTERVAL_SECONDS,
        )


def test_consume_token_rejects_weak_password(monkeypatch) -> None:
    monkeypatch.setenv("APP_SECRET_ENCRYPTION_KEY", "test-key")

    token = "fixed-token"
    user_id = uuid.uuid4()
    token_hash = service._hash_token(token, purpose="password_reset")
    row = PasswordResetToken(
        id=uuid.uuid4(),
        user_id=user_id,
        token_hash=token_hash,
        purpose="password_reset",
        expires_at=_utcnow() + timedelta(hours=1),
        consumed_at=None,
        created_by=None,
        created_at=_utcnow(),
    )
    user = User(
        id=user_id,
        email="student@example.com",
        hashed_password="old_hash",
        role="student",
        is_active=True,
        created_at=_utcnow(),
        updated_at=_utcnow(),
    )
    db = FakeSession(scalar_queue=[[row], [user]])

    with pytest.raises(PasswordPolicyError):
        service.consume_token_and_set_password(
            db,
            token=token,
            purpose="password_reset",
            new_password="weakpass",
        )

    assert db.commit_called is False
