import time

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import AuthMiddleware, encode_jwt


def _app() -> FastAPI:
    app = FastAPI()
    app.add_middleware(AuthMiddleware)

    @app.get("/protected")
    def protected():
        return {"ok": True}

    return app


def test_auth_required_blocks_without_token(monkeypatch):
    monkeypatch.setenv("AUTH_MODE", "required")
    monkeypatch.setenv("JWT_SECRET", "test-secret")

    client = TestClient(_app())
    response = client.get("/protected")

    assert response.status_code == 401


def test_auth_optional_allows_without_token(monkeypatch):
    monkeypatch.setenv("AUTH_MODE", "optional")
    monkeypatch.setenv("JWT_SECRET", "test-secret")

    client = TestClient(_app())
    response = client.get("/protected")

    assert response.status_code == 200


def test_auth_required_allows_with_token(monkeypatch):
    monkeypatch.setenv("AUTH_MODE", "required")
    monkeypatch.setenv("JWT_SECRET", "test-secret")

    token = encode_jwt(
        {"sub": "user-1", "role": "student", "iat": int(time.time()), "exp": int(time.time()) + 60},
        "test-secret",
    )

    client = TestClient(_app())
    response = client.get("/protected", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
