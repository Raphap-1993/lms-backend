"""Milestone 2 P0 smoke checks for auth and role routing.

Usage:
    python -m app.scripts.smoke_check \
      --backend-url http://127.0.0.1:8000 \
      --frontend-url http://127.0.0.1:3000

Seeded student mode (recommended for production):
    export P0_STUDENT_EMAIL=...
    export P0_STUDENT_PASSWORD=...

Optional role checks:
    export P0_INSTRUCTOR_EMAIL=...
    export P0_INSTRUCTOR_PASSWORD=...
    export P0_ADMIN_EMAIL=...
    export P0_ADMIN_PASSWORD=...
"""

from __future__ import annotations

import argparse
import os
import sys
import uuid
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

COOKIE_ACCESS = "lms_access_token"
COOKIE_REFRESH = "lms_refresh_token"


class SmokeError(RuntimeError):
    """Raised when a smoke assertion fails."""


@dataclass(frozen=True)
class Credentials:
    email: str
    password: str


def _assert(condition: bool, message: str) -> None:
    if not condition:
        raise SmokeError(message)


def _expect_status(response: httpx.Response, allowed: set[int], context: str) -> None:
    _assert(
        response.status_code in allowed,
        f"{context}: expected {sorted(allowed)}, got {response.status_code}. body={response.text}",
    )


def _json(response: httpx.Response) -> dict[str, object]:
    try:
        payload = response.json()
    except Exception as exc:  # pragma: no cover - smoke guard
        raise SmokeError(f"Invalid JSON response: {response.text}") from exc

    _assert(isinstance(payload, dict), f"Expected JSON object, got: {payload!r}")
    return payload


def _login(frontend_url: str, creds: Credentials) -> tuple[httpx.Client, dict[str, object], httpx.Response]:
    client = httpx.Client(base_url=frontend_url, timeout=20.0, follow_redirects=False)
    response = client.post(
        "/api/auth",
        json={"email": creds.email, "password": creds.password},
    )
    return client, _json(response), response


def _expect_cookie_headers(response: httpx.Response) -> None:
    set_cookie_headers = [header.lower() for header in response.headers.get_list("set-cookie")]
    _assert(any(COOKIE_ACCESS in header for header in set_cookie_headers), "Access cookie not set")
    _assert(any(COOKIE_REFRESH in header for header in set_cookie_headers), "Refresh cookie not set")


def _expect_redirect_to(response: httpx.Response, expected_path_prefix: str, context: str) -> None:
    _expect_status(response, {301, 302, 303, 307, 308}, context)
    location = response.headers.get("location")
    _assert(location is not None, f"{context}: missing location header")
    parsed = urlparse(location)
    path = parsed.path or location
    _assert(
        path.startswith(expected_path_prefix),
        f"{context}: expected redirect to {expected_path_prefix}, got {location}",
    )


def _load_creds(env_prefix: str) -> Credentials | None:
    email = os.getenv(f"{env_prefix}_EMAIL", "").strip()
    password = os.getenv(f"{env_prefix}_PASSWORD", "").strip()
    if not email or not password:
        return None
    return Credentials(email=email, password=password)


def run_smoke(backend_url: str, frontend_url: str, *, student_creds: Credentials | None = None) -> None:
    print("[P0] Starting auth + role smoke checks")

    anon_client = httpx.Client(base_url=frontend_url, timeout=20.0, follow_redirects=False)
    backend_client = httpx.Client(base_url=backend_url, timeout=20.0, follow_redirects=False)

    health = backend_client.get("/health")
    _expect_status(health, {200}, "GET /health")
    health_payload = _json(health)
    _assert(health_payload.get("status") == "ok", f"Unexpected health payload: {health_payload}")

    login_page = anon_client.get("/login")
    _expect_status(login_page, {200}, "GET /login")

    seeded_student = student_creds
    if seeded_student is None:
        seeded_student = _load_creds("P0_STUDENT")

    if seeded_student is None:
        student = Credentials(
            email=f"p0-student-{uuid.uuid4().hex[:10]}@example.com",
            password="Secret123!",
        )

        create_user = backend_client.post("/users", json={"email": student.email, "password": student.password})
        _expect_status(create_user, {201}, "POST /users (student)")

        invalid_login = anon_client.post("/api/auth", json={"email": student.email, "password": "invalid-password"})
        _expect_status(invalid_login, {401}, "POST /api/auth invalid credentials")
    else:
        student = seeded_student
        print("[P0] Using seeded student credentials (skipping user creation + invalid login)")

    student_client, student_body, student_login = _login(frontend_url, student)
    _expect_status(student_login, {200}, "POST /api/auth valid credentials")
    _expect_cookie_headers(student_login)

    _assert(student_body.get("role") == "student", f"Expected role=student, got {student_body}")
    _assert(student_body.get("redirectTo") == "/dashboard", f"Expected student redirect=/dashboard, got {student_body}")

    protected_anon = anon_client.get("/dashboard")
    _expect_redirect_to(protected_anon, "/login", "GET /dashboard unauthenticated")

    student_dashboard = student_client.get("/dashboard")
    _expect_status(student_dashboard, {200}, "GET /dashboard authenticated student")

    student_forbidden_instructor = student_client.get("/instructor/dashboard")
    _expect_redirect_to(student_forbidden_instructor, "/dashboard", "student -> instructor dashboard")

    student_forbidden_admin = student_client.get("/admin/dashboard")
    _expect_redirect_to(student_forbidden_admin, "/dashboard", "student -> admin dashboard")

    _run_optional_role_checks(frontend_url, role="instructor", dashboard_path="/instructor/dashboard")
    _run_optional_role_checks(frontend_url, role="admin", dashboard_path="/admin/dashboard")

    student_client.close()
    anon_client.close()
    backend_client.close()
    print("[P0] Smoke checks passed")


def _run_optional_role_checks(frontend_url: str, role: str, dashboard_path: str) -> None:
    email = os.getenv(f"P0_{role.upper()}_EMAIL", "").strip()
    password = os.getenv(f"P0_{role.upper()}_PASSWORD", "").strip()

    if not email or not password:
        print(f"[P0] Skipping {role} checks (missing P0_{role.upper()}_EMAIL/PASSWORD)")
        return

    creds = Credentials(email=email, password=password)
    role_client, body, response = _login(frontend_url, creds)
    try:
        _expect_status(response, {200}, f"POST /api/auth ({role})")
        _expect_cookie_headers(response)

        _assert(body.get("role") == role, f"Expected role={role}, got {body}")
        _assert(
            body.get("redirectTo") == dashboard_path,
            f"Expected redirectTo={dashboard_path}, got {body}",
        )

        role_dashboard = role_client.get(dashboard_path)
        _expect_status(role_dashboard, {200}, f"GET {dashboard_path} ({role})")

        if role == "instructor":
            _expect_redirect_to(role_client.get("/admin/dashboard"), "/instructor/dashboard", "instructor -> admin")
            _expect_redirect_to(role_client.get("/dashboard"), "/instructor/dashboard", "instructor -> student")
        elif role == "admin":
            _expect_redirect_to(role_client.get("/instructor/dashboard"), "/admin/dashboard", "admin -> instructor")
            _expect_redirect_to(role_client.get("/dashboard"), "/admin/dashboard", "admin -> student")

        print(f"[P0] {role} checks passed")
    finally:
        role_client.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Milestone 2 P0 smoke checks")
    parser.add_argument("--backend-url", default=os.getenv("P0_BACKEND_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--frontend-url", default=os.getenv("P0_FRONTEND_URL", "http://127.0.0.1:3000"))
    parser.add_argument("--student-email", default=os.getenv("P0_STUDENT_EMAIL", ""))
    parser.add_argument("--student-password", default=os.getenv("P0_STUDENT_PASSWORD", ""))
    args = parser.parse_args()

    try:
        student_email = args.student_email.strip()
        student_password = args.student_password.strip()
        seeded_student = None
        if student_email and student_password:
            seeded_student = Credentials(email=student_email, password=student_password)

        run_smoke(
            backend_url=args.backend_url.rstrip("/"),
            frontend_url=args.frontend_url.rstrip("/"),
            student_creds=seeded_student,
        )
    except (httpx.HTTPError, SmokeError) as exc:
        print(f"[P0] FAILED: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
