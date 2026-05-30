"""Production server bootstrap with explicit concurrency settings."""

from __future__ import annotations

import os

import uvicorn

from app.core.config import settings


def _resolve_port() -> int:
    raw_value = os.getenv("PORT", "8000").strip()
    try:
        port = int(raw_value)
    except ValueError:
        return 8000
    return port if port > 0 else 8000


def _resolve_web_concurrency() -> int:
    return max(1, int(settings.web_concurrency))


def build_uvicorn_run_kwargs() -> dict[str, object]:
    """Expose uvicorn runtime config for tests and deploy tooling."""
    return {
        "app": "app.main:app",
        "host": "0.0.0.0",
        "port": _resolve_port(),
        "workers": _resolve_web_concurrency(),
        "proxy_headers": True,
    }


def main() -> None:
    uvicorn.run(**build_uvicorn_run_kwargs())


if __name__ == "__main__":
    main()
