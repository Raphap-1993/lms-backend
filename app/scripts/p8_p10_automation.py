"""Automate P8-P10 operational validation for the LMS.

Usage:
    .venv/bin/python -m app.scripts.p8_p10_automation \
      --backend-url http://127.0.0.1:8000 \
      --frontend-url http://127.0.0.1:3000

This runner executes:
1) Seed users
2) P0 smoke checks (auth + role routing)
3) Admin operational lifecycle (course -> content -> publish -> enrollment -> cleanup)
4) Quality gates (frontend tests/build + backend pytest)
5) Markdown report output
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import httpx

from app.scripts.smoke_check import run_smoke


@dataclass
class StepResult:
    name: str
    status: str
    details: str
    seconds: float


class AutomationError(RuntimeError):
    """Raised for controlled automation failures."""


def _run_command(command: list[str], *, timeout: int = 300) -> str:
    completed = subprocess.run(
        command,
        check=False,
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    if completed.returncode != 0:
        raise AutomationError(
            f"Command failed: {' '.join(command)}\nstdout:\n{completed.stdout}\nstderr:\n{completed.stderr}"
        )
    return completed.stdout.strip()


def _assert(condition: bool, message: str) -> None:
    if not condition:
        raise AutomationError(message)


def _request_json(
    client: httpx.Client,
    method: str,
    path: str,
    *,
    headers: dict[str, str] | None = None,
    json_body: dict | None = None,
    expected_statuses: set[int] | None = None,
) -> tuple[httpx.Response, dict]:
    response = client.request(method, path, headers=headers, json=json_body)
    if expected_statuses is None:
        expected_statuses = {200}
    if response.status_code not in expected_statuses:
        raise AutomationError(
            f"{method} {path} expected {sorted(expected_statuses)} got {response.status_code}: {response.text}"
        )
    if response.status_code == 204:
        return response, {}
    try:
        payload = response.json()
    except Exception as exc:
        raise AutomationError(f"{method} {path} returned invalid JSON: {response.text}") from exc
    if not isinstance(payload, dict):
        raise AutomationError(f"{method} {path} expected object response, got: {payload!r}")
    return response, payload


def _login_token(client: httpx.Client, email: str, password: str) -> str:
    _, payload = _request_json(
        client,
        "POST",
        "/auth/login",
        json_body={"email": email, "password": password},
        expected_statuses={200},
    )
    token = payload.get("access_token")
    _assert(isinstance(token, str) and token.strip(), "Login response missing access_token")
    return token


def _find_user_id(client: httpx.Client, auth_headers: dict[str, str], email: str) -> str:
    _, payload = _request_json(
        client,
        "GET",
        f"/internal/admin/users?page=1&page_size=100&q={email}",
        headers=auth_headers,
        expected_statuses={200},
    )
    users = payload.get("users")
    _assert(isinstance(users, list), "Admin users response missing users list")
    for item in users:
        if not isinstance(item, dict):
            continue
        if item.get("email") == email:
            user_id = item.get("id")
            _assert(isinstance(user_id, str), "User item missing id")
            return user_id
    raise AutomationError(f"User not found for email={email}")


def _run_admin_lifecycle(backend_url: str) -> str:
    admin_email = "admin@example.com"
    admin_password = "Secret123!"
    student_email = "student@example.com"

    with httpx.Client(base_url=backend_url.rstrip("/"), timeout=20.0) as client:
        token = _login_token(client, admin_email, admin_password)
        auth_headers = {"Authorization": f"Bearer {token}"}
        student_id = _find_user_id(client, auth_headers, student_email)

        course_id: str | None = None
        enrollment_id: str | None = None

        try:
            suffix = uuid.uuid4().hex[:8]
            _, created_course = _request_json(
                client,
                "POST",
                "/internal/admin/courses",
                headers=auth_headers,
                json_body={
                    "title": f"Automation Course {suffix}",
                    "description": "Automated lifecycle validation",
                    "is_published": False,
                },
                expected_statuses={201},
            )
            course_id_value = created_course.get("id")
            _assert(isinstance(course_id_value, str), "Created course missing id")
            course_id = course_id_value

            _request_json(
                client,
                "PATCH",
                f"/internal/admin/courses/{course_id}",
                headers=auth_headers,
                json_body={"is_published": True},
                expected_statuses={422},
            )

            _, section_payload = _request_json(
                client,
                "POST",
                "/internal/admin/sections",
                headers=auth_headers,
                json_body={
                    "course_id": course_id,
                    "title": "1. Intro section",
                },
                expected_statuses={201},
            )
            section_id = section_payload.get("id")
            _assert(isinstance(section_id, str), "Created section missing id")

            _request_json(
                client,
                "POST",
                "/internal/admin/lessons",
                headers=auth_headers,
                json_body={
                    "section_id": section_id,
                    "title": "Intro lesson",
                    "lesson_type": "text",
                    "content": {"body": "Lesson body"},
                    "is_required": True,
                },
                expected_statuses={201},
            )

            _request_json(
                client,
                "POST",
                "/internal/admin/quizzes",
                headers=auth_headers,
                json_body={
                    "section_id": section_id,
                    "title": "Intro quiz",
                    "content": {
                        "questions": [
                            {
                                "id": str(uuid.uuid4()),
                                "type": "multiple_choice",
                                "question": "Ready?",
                                "options": ["Yes", "No"],
                                "correct_answer": "Yes",
                            }
                        ],
                        "passing_score": 70,
                    },
                    "is_required": True,
                },
                expected_statuses={201},
            )

            _, ready_course = _request_json(
                client,
                "GET",
                f"/internal/admin/courses/{course_id}",
                headers=auth_headers,
                expected_statuses={200},
            )
            _assert(ready_course.get("is_publishable") is True, "Course should be publishable after content setup")

            _, published_course = _request_json(
                client,
                "PATCH",
                f"/internal/admin/courses/{course_id}",
                headers=auth_headers,
                json_body={"is_published": True},
                expected_statuses={200},
            )
            _assert(published_course.get("is_published") is True, "Course publish patch did not apply")

            _, enrollment_payload = _request_json(
                client,
                "POST",
                "/internal/admin/enrollments",
                headers=auth_headers,
                json_body={
                    "user_id": student_id,
                    "course_id": course_id,
                    "is_active": True,
                },
                expected_statuses={201},
            )
            enrollment_id_value = enrollment_payload.get("id")
            _assert(isinstance(enrollment_id_value, str), "Created enrollment missing id")
            enrollment_id = enrollment_id_value

            _request_json(
                client,
                "PATCH",
                f"/internal/admin/enrollments/{enrollment_id}",
                headers=auth_headers,
                json_body={"is_active": False},
                expected_statuses={200},
            )
            _request_json(
                client,
                "PATCH",
                f"/internal/admin/enrollments/{enrollment_id}",
                headers=auth_headers,
                json_body={"is_active": True},
                expected_statuses={200},
            )

            _, list_payload = _request_json(
                client,
                "GET",
                f"/internal/admin/enrollments?page=1&page_size=20&course_id={course_id}",
                headers=auth_headers,
                expected_statuses={200},
            )
            enrollments = list_payload.get("enrollments")
            _assert(isinstance(enrollments, list), "Enrollments list missing from response")
            _assert(any(isinstance(item, dict) and item.get("id") == enrollment_id for item in enrollments), "Enrollment not listed")

            return f"course={course_id}, enrollment={enrollment_id}"
        finally:
            if enrollment_id:
                try:
                    client.request(
                        "DELETE",
                        f"/internal/admin/enrollments/{enrollment_id}",
                        headers=auth_headers,
                    )
                except Exception:
                    pass
            if course_id:
                try:
                    client.request(
                        "DELETE",
                        f"/internal/admin/courses/{course_id}",
                        headers=auth_headers,
                    )
                except Exception:
                    pass


def _run_smoke_matrix(backend_url: str, frontend_url: str) -> str:
    # Seed script ensures these credentials exist; expose them so smoke role checks run.
    os.environ.setdefault("P0_INSTRUCTOR_EMAIL", "instructor@example.com")
    os.environ.setdefault("P0_INSTRUCTOR_PASSWORD", "Secret123!")
    os.environ.setdefault("P0_ADMIN_EMAIL", "admin@example.com")
    os.environ.setdefault("P0_ADMIN_PASSWORD", "Secret123!")
    run_smoke(backend_url=backend_url, frontend_url=frontend_url)
    return "student/instructor/admin role matrix validated"


def _record_step(results: list[StepResult], name: str, callback) -> None:
    started = time.perf_counter()
    try:
        details = callback()
        seconds = time.perf_counter() - started
        results.append(StepResult(name=name, status="PASS", details=str(details or "ok"), seconds=seconds))
    except Exception as exc:
        seconds = time.perf_counter() - started
        results.append(StepResult(name=name, status="FAIL", details=str(exc), seconds=seconds))
        raise


def _write_report(path: Path, backend_url: str, frontend_url: str, results: list[StepResult]) -> None:
    lines: list[str] = []
    lines.append("# P8-P10 Automation Report")
    lines.append("")
    lines.append(f"Date: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}")
    lines.append("")
    lines.append("## Environment")
    lines.append("")
    lines.append(f"- Backend: `{backend_url}`")
    lines.append(f"- Frontend: `{frontend_url}`")
    lines.append("")
    lines.append("## Step Results")
    lines.append("")
    for idx, item in enumerate(results, start=1):
        lines.append(f"{idx}. **{item.name}** - {item.status} ({item.seconds:.2f}s)")
        lines.append(f"   - {item.details}")
    lines.append("")
    lines.append("## Raw JSON")
    lines.append("")
    lines.append("```json")
    lines.append(
        json.dumps(
            [
                {
                    "name": item.name,
                    "status": item.status,
                    "details": item.details,
                    "seconds": round(item.seconds, 3),
                }
                for item in results
            ],
            indent=2,
        )
    )
    lines.append("```")
    lines.append("")

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run P8-P10 automation checks")
    parser.add_argument("--backend-url", default="http://127.0.0.1:8000")
    parser.add_argument("--frontend-url", default="http://127.0.0.1:3000")
    parser.add_argument("--report-path", default="docs/uat-p8-p10-automation.md")
    parser.add_argument("--skip-quality-gates", action="store_true")
    args = parser.parse_args()

    backend_url = args.backend_url.rstrip("/")
    frontend_url = args.frontend_url.rstrip("/")
    report_path = Path(args.report_path)

    results: list[StepResult] = []

    try:
        _record_step(
            results,
            "Seed dev users",
            lambda: _run_command([sys.executable, "-m", "app.scripts.seed_dev_users"], timeout=120),
        )
        _record_step(results, "Smoke role matrix", lambda: _run_smoke_matrix(backend_url=backend_url, frontend_url=frontend_url))
        _record_step(results, "Admin operational lifecycle", lambda: _run_admin_lifecycle(backend_url))

        if not args.skip_quality_gates:
            _record_step(results, "Frontend unit tests", lambda: _run_command(["npm", "--prefix", "frontend", "run", "test:unit"], timeout=180))
            _record_step(results, "Frontend build", lambda: _run_command(["npm", "--prefix", "frontend", "run", "build"], timeout=300))
            _record_step(results, "Backend pytest", lambda: _run_command([sys.executable, "-m", "pytest", "-q"], timeout=300))
    except Exception:
        _write_report(report_path, backend_url, frontend_url, results)
        return 1

    _write_report(report_path, backend_url, frontend_url, results)
    print(f"[P8-P10] Automation PASS. Report: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
