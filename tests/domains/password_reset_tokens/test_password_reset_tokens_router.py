import uuid

from fastapi import BackgroundTasks

from app.core.config import settings
from app.domains.password_reset_tokens import router
from app.domains.password_reset_tokens.schemas import PasswordResetRequestRequest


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

