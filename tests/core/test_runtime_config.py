from app import server
from app.db import session


def test_build_engine_kwargs_uses_explicit_pool_settings(monkeypatch) -> None:
    monkeypatch.setattr(session.settings, "database_url", "postgresql+psycopg://user:pass@localhost/db")
    monkeypatch.setattr(session.settings, "database_pool_size", 12)
    monkeypatch.setattr(session.settings, "database_max_overflow", 18)
    monkeypatch.setattr(session.settings, "database_pool_timeout_seconds", 45)
    monkeypatch.setattr(session.settings, "database_pool_recycle_seconds", 900)

    kwargs = session.build_engine_kwargs()

    assert kwargs == {
        "pool_pre_ping": True,
        "pool_use_lifo": True,
        "pool_reset_on_return": "rollback",
        "pool_size": 12,
        "max_overflow": 18,
        "pool_timeout": 45,
        "pool_recycle": 900,
    }


def test_build_engine_kwargs_keeps_sqlite_compatible_defaults(monkeypatch) -> None:
    monkeypatch.setattr(session.settings, "database_url", "sqlite:///./local.db")

    kwargs = session.build_engine_kwargs()

    assert kwargs == {"pool_pre_ping": True}


def test_build_uvicorn_run_kwargs_uses_port_and_worker_settings(monkeypatch) -> None:
    monkeypatch.setattr(server.settings, "web_concurrency", 4)
    monkeypatch.setenv("PORT", "9123")

    kwargs = server.build_uvicorn_run_kwargs()

    assert kwargs["app"] == "app.main:app"
    assert kwargs["host"] == "0.0.0.0"
    assert kwargs["port"] == 9123
    assert kwargs["workers"] == 4
    assert kwargs["proxy_headers"] is True


def test_build_uvicorn_run_kwargs_clamps_invalid_worker_count(monkeypatch) -> None:
    monkeypatch.setattr(server.settings, "web_concurrency", 0)
    monkeypatch.setenv("PORT", "not-a-port")

    kwargs = server.build_uvicorn_run_kwargs()

    assert kwargs["port"] == 8000
    assert kwargs["workers"] == 1
