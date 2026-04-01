import uuid

from fastapi import BackgroundTasks
from fastapi import HTTPException
import pytest

from app.core.security import PasswordPolicyError
from app.core.config import settings
from app.domains.password_reset_tokens import router
from app.domains.password_reset_tokens.schemas import PasswordResetConfirmRequest, PasswordResetRequestRequest


class FakeResult:
    def __init__(self, row):
        self._row = row

    def first(self):
        return self._row


class FakeSession:
    def __init__(self, row):
        self._row = row

    def execute(self, _stmt):
        return FakeResult(self._row)


def test_request_password_reset_returns_sent_true_when_frontend_base_url_missing(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", None)

    background = BackgroundTasks()
    response = router.request_password_reset(
        payload=PasswordResetRequestRequest(email="student@example.com"),
        background_tasks=background,
        db=FakeSession(None),
    )

    assert response.sent is True
    assert background.tasks == []


def test_request_password_reset_returns_sent_true_when_user_missing(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000")

    background = BackgroundTasks()
    response = router.request_password_reset(
        payload=PasswordResetRequestRequest(email="missing@example.com"),
        background_tasks=background,
        db=FakeSession(None),
    )

    assert response.sent is True
    assert background.tasks == []


def test_request_password_reset_enqueues_email_when_user_active(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000")
    monkeypatch.setattr(router.service, "issue_token", lambda _db, **_kwargs: "token")

    user_id = uuid.uuid4()
    background = BackgroundTasks()
    response = router.request_password_reset(
        payload=PasswordResetRequestRequest(email="student@example.com"),
        background_tasks=background,
        db=FakeSession((user_id, "student@example.com", True)),
    )

    assert response.sent is True
    assert len(background.tasks) == 1


def test_request_password_reset_returns_sent_true_when_rate_limited(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000")

    def fail_rate_limited(_db, **_kwargs):
        raise router.service.PasswordResetTokenRateLimitedError

    monkeypatch.setattr(router.service, "issue_token", fail_rate_limited)

    user_id = uuid.uuid4()
    background = BackgroundTasks()
    response = router.request_password_reset(
        payload=PasswordResetRequestRequest(email="student@example.com"),
        background_tasks=background,
        db=FakeSession((user_id, "student@example.com", True)),
    )

    assert response.sent is True
    assert background.tasks == []


def test_confirm_password_reset_enqueues_confirmation_email(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000")
    user_id = uuid.uuid4()
    monkeypatch.setattr(router.service, "consume_token_and_set_password", lambda _db, **_kwargs: user_id)

    background = BackgroundTasks()
    response = router.confirm_password_reset(
        payload=PasswordResetConfirmRequest(token="token", password="new-password"),
        background_tasks=background,
        db=FakeSession(("student@example.com",)),
    )

    assert response.updated is True
    assert len(background.tasks) == 1


def test_confirm_password_reset_skips_confirmation_email_when_frontend_missing(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", None)
    user_id = uuid.uuid4()
    monkeypatch.setattr(router.service, "consume_token_and_set_password", lambda _db, **_kwargs: user_id)

    background = BackgroundTasks()
    response = router.confirm_password_reset(
        payload=PasswordResetConfirmRequest(token="token", password="new-password"),
        background_tasks=background,
        db=FakeSession(("student@example.com",)),
    )

    assert response.updated is True
    assert background.tasks == []


def test_confirm_password_reset_returns_422_on_weak_password(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000")

    def fail_policy(_db, **_kwargs):
        raise PasswordPolicyError("Password policy failed")

    monkeypatch.setattr(router.service, "consume_token_and_set_password", fail_policy)

    background = BackgroundTasks()
    with pytest.raises(HTTPException) as exc:
        router.confirm_password_reset(
            payload=PasswordResetConfirmRequest(token="token", password="weak"),
            background_tasks=background,
            db=FakeSession(("student@example.com",)),
        )

    assert exc.value.status_code == 422
    assert exc.value.detail == "Password policy failed"
