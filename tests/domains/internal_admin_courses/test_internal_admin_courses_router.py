import uuid
from datetime import datetime, timezone

import pytest
from fastapi import HTTPException

from app.core.auth import AuthContext, Role
from app.domains.courses.models import Course
from app.domains.internal_admin_courses import router
from app.domains.internal_admin_courses.schemas import AdminCourseCreate, AdminCourseUpdate


class FakeSession:
    pass


def _course(*, is_published: bool = False) -> Course:
    return Course(
        id=uuid.uuid4(),
        title="Icaros Foundations",
        description="Course description",
        is_published=is_published,
        owner_id=uuid.uuid4(),
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 2, tzinfo=timezone.utc),
    )


def test_get_course_returns_admin_course(monkeypatch) -> None:
    db = FakeSession()
    current = _course(is_published=True)

    def fake_get_course(_db, course_id: uuid.UUID):
        assert course_id == current.id
        return current

    def fake_get_course_readiness(_db, course_id: uuid.UUID):
        assert course_id == current.id
        return {
            "sections_count": 2,
            "lessons_count": 3,
            "quizzes_count": 1,
            "is_publishable": True,
        }

    monkeypatch.setattr(router.service, "get_course", fake_get_course)
    monkeypatch.setattr(router.service, "get_course_readiness", fake_get_course_readiness)

    result = router.get_course(course_id=current.id, db=db, _auth=object())

    assert result.id == current.id
    assert result.title == current.title
    assert result.is_published is True
    assert result.is_publishable is True


def test_get_course_raises_404_when_missing(monkeypatch) -> None:
    db = FakeSession()

    def fake_get_course(_db, _course_id: uuid.UUID):
        return None

    monkeypatch.setattr(router.service, "get_course", fake_get_course)

    with pytest.raises(HTTPException) as exc_info:
        router.get_course(course_id=uuid.uuid4(), db=db, _auth=object())

    assert exc_info.value.status_code == 404
    assert exc_info.value.detail == "Course not found"


def test_courses_cord_flow_list_create_update_delete(monkeypatch) -> None:
    db = FakeSession()
    expected_owner_id = uuid.uuid4()
    created_course = _course(is_published=False)
    updated_course = _course(is_published=True)
    updated_course.id = created_course.id
    updated_course.title = "Icaros Foundations Updated"
    updated_course.description = "Published version"

    captured_create_payload: AdminCourseCreate | None = None
    captured_update_payload: AdminCourseUpdate | None = None

    def fake_list_courses_paginated(_db, **kwargs):
        assert kwargs["page"] == 1
        assert kwargs["page_size"] == 20
        assert kwargs["query"] == "icaros"
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "icaros",
            "courses": [created_course],
        }

    def fake_create_course(_db, payload: AdminCourseCreate, *, owner_id: uuid.UUID):
        nonlocal captured_create_payload
        captured_create_payload = payload
        assert owner_id == expected_owner_id
        return created_course

    def fake_update_course(_db, course_id: uuid.UUID, payload: AdminCourseUpdate):
        nonlocal captured_update_payload
        captured_update_payload = payload
        assert course_id == created_course.id
        return updated_course

    def fake_delete_course(_db, course_id: uuid.UUID):
        assert course_id == created_course.id
        return True

    def fake_get_course_readiness(_db, _course_id: uuid.UUID):
        return {
            "sections_count": 1,
            "lessons_count": 1,
            "quizzes_count": 1,
            "is_publishable": True,
        }

    monkeypatch.setattr(router.service, "list_courses_paginated", fake_list_courses_paginated)
    monkeypatch.setattr(router.service, "create_course", fake_create_course)
    monkeypatch.setattr(router.service, "update_course", fake_update_course)
    monkeypatch.setattr(router.service, "delete_course", fake_delete_course)
    monkeypatch.setattr(router.service, "get_course_readiness", fake_get_course_readiness)

    listed = router.list_courses(page=1, page_size=20, q="icaros", db=db, _auth=object())
    assert listed.total_items == 1
    assert listed.courses[0].id == created_course.id

    auth_context = AuthContext(subject=str(expected_owner_id), role=Role.ADMIN, claims={})
    created = router.create_course(
        payload=AdminCourseCreate(title=" Icaros Foundations ", description="Course description", is_published=False),
        auth_context=auth_context,
        db=db,
    )
    assert captured_create_payload is not None
    assert created.id == created_course.id

    updated = router.update_course(
        course_id=created_course.id,
        payload=AdminCourseUpdate(title="Icaros Foundations Updated", is_published=True),
        db=db,
        _auth=object(),
    )
    assert captured_update_payload is not None
    assert updated.is_published is True
    assert updated.title == "Icaros Foundations Updated"

    deleted = router.delete_course(course_id=created_course.id, db=db, _auth=object())
    assert deleted.status_code == 204


def test_create_course_returns_422_when_publish_not_ready(monkeypatch) -> None:
    db = FakeSession()

    def fake_create_course(_db, _payload: AdminCourseCreate, *, owner_id: uuid.UUID):
        raise router.service.AdminCoursePublishValidationError(
            "Course must include at least one section, lesson, and quiz before publishing"
        )

    monkeypatch.setattr(router.service, "create_course", fake_create_course)

    auth_context = AuthContext(subject=str(uuid.uuid4()), role=Role.ADMIN, claims={})
    with pytest.raises(HTTPException) as exc_info:
        router.create_course(
            payload=AdminCourseCreate(title="New course", description=None, is_published=True),
            auth_context=auth_context,
            db=db,
        )

    assert exc_info.value.status_code == 422


def test_update_course_returns_422_when_publish_not_ready(monkeypatch) -> None:
    db = FakeSession()
    course_id = uuid.uuid4()

    def fake_update_course(_db, _course_id: uuid.UUID, _payload: AdminCourseUpdate):
        raise router.service.AdminCoursePublishValidationError(
            "Course must include at least one section, lesson, and quiz before publishing"
        )

    monkeypatch.setattr(router.service, "update_course", fake_update_course)

    with pytest.raises(HTTPException) as exc_info:
        router.update_course(
            course_id=course_id,
            payload=AdminCourseUpdate(is_published=True),
            db=db,
            _auth=object(),
        )

    assert exc_info.value.status_code == 422
