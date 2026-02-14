import uuid
from datetime import datetime, timezone

from fastapi import BackgroundTasks
from fastapi import HTTPException
import pytest

from app.core.auth import AuthContext, Role
from app.domains.enrollments.models import Enrollment
from app.domains.internal_admin_enrollments import router
from app.domains.internal_admin_enrollments.schemas import AdminEnrollmentCreate, AdminEnrollmentUpdate


class FakeSession:
    pass


def _enrollment(user_id: uuid.UUID, course_id: uuid.UUID, *, is_active: bool = True) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=user_id,
        course_id=course_id,
        enrolled_at=datetime(2026, 2, 4, tzinfo=timezone.utc),
        is_active=is_active,
    )


def test_enrollments_cord_flow_create_read_update_delete(monkeypatch) -> None:
    db = FakeSession()
    user_id = uuid.uuid4()
    course_id = uuid.uuid4()
    created = _enrollment(user_id, course_id, is_active=True)
    updated = _enrollment(user_id, course_id, is_active=False)
    updated.id = created.id

    captured_create_payload: AdminEnrollmentCreate | None = None
    captured_update_payload: AdminEnrollmentUpdate | None = None

    def fake_create_enrollment(_db, payload: AdminEnrollmentCreate):
        nonlocal captured_create_payload
        captured_create_payload = payload
        return created

    def fake_list_enrollments_paginated(_db, **kwargs):
        assert kwargs["page"] == 1
        assert kwargs["page_size"] == 20
        assert kwargs["query"] == "icaros"
        assert kwargs["user_id"] == user_id
        assert kwargs["course_id"] == course_id
        assert kwargs["is_active"] is True
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "icaros",
            "user_id": user_id,
            "course_id": course_id,
            "is_active": True,
            "enrollments": [
                {
                    "id": created.id,
                    "user_id": user_id,
                    "course_id": course_id,
                    "enrolled_at": created.enrolled_at,
                    "is_active": True,
                    "user_email": "student@example.com",
                    "course_title": "Icaros 101",
                }
            ],
        }

    def fake_update_enrollment(_db, enrollment_id: uuid.UUID, payload: AdminEnrollmentUpdate):
        nonlocal captured_update_payload
        assert enrollment_id == created.id
        captured_update_payload = payload
        return updated

    def fake_delete_enrollment(_db, enrollment_id: uuid.UUID):
        assert enrollment_id == created.id
        return True

    monkeypatch.setattr(router.service, "create_enrollment", fake_create_enrollment)
    monkeypatch.setattr(router.service, "list_enrollments_paginated", fake_list_enrollments_paginated)
    monkeypatch.setattr(router.service, "update_enrollment", fake_update_enrollment)
    monkeypatch.setattr(router.service, "delete_enrollment", fake_delete_enrollment)

    create_response = router.create_enrollment(
        payload=AdminEnrollmentCreate(user_id=user_id, course_id=course_id, is_active=True),
        background_tasks=BackgroundTasks(),
        db=db,
        auth_context=AuthContext(subject=None, role=Role.ADMIN, claims={}),
    )
    assert captured_create_payload is not None
    assert captured_create_payload.user_id == user_id
    assert create_response.id == created.id

    list_response = router.list_enrollments(
        page=1,
        page_size=20,
        q="icaros",
        user_id=user_id,
        course_id=course_id,
        is_active=True,
        db=db,
        _auth=object(),
    )
    assert list_response.total_items == 1
    assert list_response.enrollments[0].course_title == "Icaros 101"

    update_response = router.update_enrollment(
        enrollment_id=created.id,
        payload=AdminEnrollmentUpdate(is_active=False),
        db=db,
        _auth=object(),
    )
    assert captured_update_payload is not None
    assert captured_update_payload.is_active is False
    assert update_response.is_active is False

    delete_response = router.delete_enrollment(
        enrollment_id=created.id,
        db=db,
        _auth=object(),
    )
    assert delete_response.status_code == 204


def test_update_enrollment_requires_fields() -> None:
    with pytest.raises(HTTPException) as exc:
        router.update_enrollment(
            enrollment_id=uuid.uuid4(),
            payload=AdminEnrollmentUpdate(),
            db=FakeSession(),
            _auth=object(),
        )

    assert exc.value.status_code == 422


def test_create_enrollment_returns_conflict_when_duplicate(monkeypatch) -> None:
    def fake_create_enrollment(_db, _payload):
        raise router.service.AdminEnrollmentAlreadyExistsError

    monkeypatch.setattr(router.service, "create_enrollment", fake_create_enrollment)

    with pytest.raises(HTTPException) as exc:
        router.create_enrollment(
            payload=AdminEnrollmentCreate(
                user_id=uuid.uuid4(),
                course_id=uuid.uuid4(),
                is_active=True,
            ),
            background_tasks=BackgroundTasks(),
            db=FakeSession(),
            auth_context=AuthContext(subject=None, role=Role.ADMIN, claims={}),
        )

    assert exc.value.status_code == 409
    assert exc.value.detail == "User already enrolled in this course"


def test_update_enrollment_returns_not_found_when_missing(monkeypatch) -> None:
    monkeypatch.setattr(router.service, "update_enrollment", lambda _db, _id, _payload: None)

    with pytest.raises(HTTPException) as exc:
        router.update_enrollment(
            enrollment_id=uuid.uuid4(),
            payload=AdminEnrollmentUpdate(is_active=True),
            db=FakeSession(),
            _auth=object(),
        )

    assert exc.value.status_code == 404
    assert exc.value.detail == "Enrollment not found"


def test_delete_enrollment_returns_not_found_when_missing(monkeypatch) -> None:
    monkeypatch.setattr(router.service, "delete_enrollment", lambda _db, _id: False)

    with pytest.raises(HTTPException) as exc:
        router.delete_enrollment(
            enrollment_id=uuid.uuid4(),
            db=FakeSession(),
            _auth=object(),
        )

    assert exc.value.status_code == 404
    assert exc.value.detail == "Enrollment not found"
