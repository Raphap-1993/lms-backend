from fastapi import BackgroundTasks

from app.core.config import settings
from app.domains.notifications.email_templates import EmailContent
from app.domains.notifications import service


def test_get_frontend_base_url_returns_none_when_missing(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", None)
    assert service.get_frontend_base_url() is None


def test_get_frontend_base_url_strips_trailing_slash(monkeypatch) -> None:
    monkeypatch.setattr(settings, "frontend_base_url", "http://localhost:3000/")
    assert service.get_frontend_base_url() == "http://localhost:3000"


def test_build_urls() -> None:
    base_url = "http://localhost:3000"
    assert service.build_login_url(base_url) == "http://localhost:3000/login"
    assert service.build_set_password_url(base_url, "abc") == "http://localhost:3000/set-password?token=abc"


def test_enqueue_email_adds_background_task() -> None:
    tasks = BackgroundTasks()
    content = EmailContent(subject="Subject", text="Body", html="<p>Body</p>")

    service.enqueue_email(
        background_tasks=tasks,
        to_email="student@example.com",
        content=content,
        event_type="test_event",
        entity_id="entity-id",
    )

    assert len(tasks.tasks) == 1
