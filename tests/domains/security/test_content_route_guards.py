import time
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import AuthMiddleware, encode_jwt
from app.db.session import get_db
from app.domains.admin_lessons.router import router as admin_lessons_router
from app.domains.admin_lessons import service as admin_lessons_service
from app.domains.instructor_dashboard.router import router as instructor_dashboard_router
from app.domains.instructor_dashboard import service as instructor_dashboard_service
from app.domains.instructor_lessons.router import router as instructor_lessons_router
from app.domains.instructor_lessons import service as instructor_lessons_service
from app.domains.instructor_lessons.schemas import InstructorLessonRead, LessonReadyRead
from app.domains.instructor_videos.router import router as instructor_videos_router
from app.domains.instructor_videos import service as instructor_videos_service
from app.domains.internal_instructor_dashboard.router import router as internal_instructor_dashboard_router
from app.domains.internal_instructor_dashboard import service as internal_instructor_dashboard_service

_SECRET = "test-secret"


def _token(role: str, sub: str | None = "11111111-1111-1111-1111-111111111111") -> str:
    now = int(time.time())
    claims = {"role": role, "iat": now, "exp": now + 60}
    if sub is not None:
        claims["sub"] = sub
    return encode_jwt(claims, _SECRET)


def _app() -> FastAPI:
    app = FastAPI()
    app.add_middleware(AuthMiddleware)
    app.include_router(admin_lessons_router)
    app.include_router(instructor_lessons_router)
    app.include_router(instructor_videos_router)
    app.include_router(instructor_dashboard_router)
    app.include_router(internal_instructor_dashboard_router)

    def _override_db():
        yield object()

    app.dependency_overrides[get_db] = _override_db
    return app


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("AUTH_MODE", "required")
    monkeypatch.setenv("JWT_SECRET", _SECRET)

    monkeypatch.setattr(
        admin_lessons_service,
        "attach_video_to_lesson",
        lambda db, lesson_id, payload: SimpleNamespace(
            id=lesson_id,
            content={
                "provider": payload.provider,
                "stream_id": payload.stream_id,
                "thumbnail_url": payload.thumbnail_url,
                "duration_seconds": payload.duration_seconds,
                "allow_resume": payload.allow_resume,
            },
        ),
    )
    monkeypatch.setattr(
        instructor_lessons_service,
        "get_instructor_lessons",
        lambda db, course_id, actor_role=None, actor_id=None: [
            InstructorLessonRead(
                lesson_id=uuid.uuid4(),
                title="Lesson",
                lesson_type="text",
                has_video=False,
                is_ready=True,
                missing_requirements=[],
                status="ready",
            )
        ],
    )
    monkeypatch.setattr(
        instructor_lessons_service,
        "mark_lesson_ready",
        lambda db, lesson_id, actor_role=None, actor_id=None: LessonReadyRead(
            lesson_id=lesson_id,
            status="ready",
            is_ready=True,
            missing_requirements=[],
        ),
    )
    monkeypatch.setattr(
        instructor_videos_service,
        "create_upload_url",
        lambda payload, db=None: {
            "provider": "cloudflare_stream",
            "stream_id": "stream-123",
            "upload_url": "https://upload.example.com",
            "expires_at": datetime.now(timezone.utc),
        },
    )
    monkeypatch.setattr(
        instructor_videos_service,
        "get_video_status",
        lambda stream_id, provider, db=None: {
            "provider": "cloudflare_stream",
            "stream_id": stream_id,
            "ready_to_stream": True,
            "state": "ready",
            "percent_complete": 100,
        },
    )
    monkeypatch.setattr(
        instructor_dashboard_service,
        "build_instructor_dashboard",
        lambda db, instructor_id: {
            "instructor_id": instructor_id,
            "summary": {
                "total_courses": 0,
                "published_courses": 0,
                "draft_courses": 0,
                "total_lessons": 0,
                "ready_lessons": 0,
                "blocked_lessons": 0,
                "lessons_missing_video": 0,
            },
            "courses": [],
        },
    )
    monkeypatch.setattr(
        internal_instructor_dashboard_service,
        "build_instructor_dashboard",
        lambda db, instructor_id: {
            "contract_version": "internal-v1",
            "instructor_id": instructor_id,
            "summary": {
                "total_courses": 0,
                "published_courses": 0,
                "draft_courses": 0,
                "total_lessons": 0,
                "ready_lessons": 0,
                "blocked_lessons": 0,
                "lessons_missing_video": 0,
            },
            "courses": [],
        },
    )

    return TestClient(_app())


def test_admin_lesson_video_route_requires_admin_role(client: TestClient) -> None:
    lesson_id = uuid.uuid4()
    payload = {
        "provider": "cloudflare_stream",
        "stream_id": "stream-1",
        "thumbnail_url": "https://example.com/thumb.jpg",
        "duration_seconds": 120,
        "allow_resume": True,
    }

    unauthorized = client.put(f"/admin/lessons/{lesson_id}/video", json=payload)
    assert unauthorized.status_code == 401

    forbidden = client.put(
        f"/admin/lessons/{lesson_id}/video",
        json=payload,
        headers={"Authorization": f"Bearer {_token('instructor')}"},
    )
    assert forbidden.status_code == 403

    success = client.put(
        f"/admin/lessons/{lesson_id}/video",
        json=payload,
        headers={"Authorization": f"Bearer {_token('admin')}"},
    )
    assert success.status_code == 200


def test_instructor_lessons_routes_reject_student_and_allow_instructor(client: TestClient) -> None:
    course_id = uuid.uuid4()
    lesson_id = uuid.uuid4()

    forbidden_list = client.get(
        f"/instructor/courses/{course_id}/lessons",
        headers={"Authorization": f"Bearer {_token('student')}"},
    )
    assert forbidden_list.status_code == 403

    allowed_list = client.get(
        f"/instructor/courses/{course_id}/lessons",
        headers={"Authorization": f"Bearer {_token('instructor')}"},
    )
    assert allowed_list.status_code == 200

    forbidden_mark = client.post(
        f"/instructor/lessons/{lesson_id}/mark-ready",
        headers={"Authorization": f"Bearer {_token('student')}"},
    )
    assert forbidden_mark.status_code == 403

    allowed_mark = client.post(
        f"/instructor/lessons/{lesson_id}/mark-ready",
        headers={"Authorization": f"Bearer {_token('instructor')}"},
    )
    assert allowed_mark.status_code == 200


def test_instructor_video_routes_require_role_and_subject(client: TestClient) -> None:
    payload = {"provider": "cloudflare_stream"}

    forbidden = client.post(
        "/instructor/videos/upload-url",
        json=payload,
        headers={"Authorization": f"Bearer {_token('student')}"},
    )
    assert forbidden.status_code == 403

    missing_subject = client.post(
        "/instructor/videos/upload-url",
        json=payload,
        headers={"Authorization": f"Bearer {_token('instructor', sub=None)}"},
    )
    assert missing_subject.status_code == 401

    success = client.post(
        "/instructor/videos/upload-url",
        json=payload,
        headers={"Authorization": f"Bearer {_token('instructor')}"},
    )
    assert success.status_code == 201


def test_instructor_dashboard_routes_enforce_instructor_scope(client: TestClient) -> None:
    requested_instructor_id = uuid.uuid4()
    token_subject = str(uuid.uuid4())

    forbidden_public = client.get(
        f"/instructor/dashboard/{requested_instructor_id}",
        headers={"Authorization": f"Bearer {_token('instructor', sub=token_subject)}"},
    )
    assert forbidden_public.status_code == 403

    forbidden_internal = client.get(
        f"/internal/instructor/dashboard/{requested_instructor_id}",
        headers={"Authorization": f"Bearer {_token('instructor', sub=token_subject)}"},
    )
    assert forbidden_internal.status_code == 403

    admin_public = client.get(
        f"/instructor/dashboard/{requested_instructor_id}",
        headers={"Authorization": f"Bearer {_token('admin')}"},
    )
    assert admin_public.status_code == 200

    admin_internal = client.get(
        f"/internal/instructor/dashboard/{requested_instructor_id}",
        headers={"Authorization": f"Bearer {_token('admin')}"},
    )
    assert admin_internal.status_code == 200
