import uuid
from datetime import datetime, timezone

from app.domains.internal_admin_sections import router
from app.domains.internal_admin_sections.schemas import AdminSectionCreate
from app.domains.sections.models import Section


class FakeSession:
    pass


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Module 1",
        order_index=1,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
        updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def test_sections_cord_flow_auto_order_create_read_delete(monkeypatch) -> None:
    db = FakeSession()
    course_id = uuid.uuid4()
    created_section = _section(course_id)

    captured_create_payload: AdminSectionCreate | None = None

    def fake_create_section(_db, payload: AdminSectionCreate):
        nonlocal captured_create_payload
        captured_create_payload = payload
        return created_section

    def fake_list_sections_paginated(_db, **kwargs):
        assert kwargs["page"] == 1
        assert kwargs["page_size"] == 20
        assert kwargs["query"] == "module"
        assert kwargs["course_id"] == course_id
        return {
            "contract_version": "internal-v1",
            "page": 1,
            "page_size": 20,
            "total_items": 1,
            "total_pages": 1,
            "query": "module",
            "course_id": course_id,
            "sections": [created_section],
        }

    def fake_delete_section(_db, section_id: uuid.UUID):
        assert section_id == created_section.id
        return True

    monkeypatch.setattr(router.service, "create_section", fake_create_section)
    monkeypatch.setattr(router.service, "list_sections_paginated", fake_list_sections_paginated)
    monkeypatch.setattr(router.service, "delete_section", fake_delete_section)

    created = router.create_section(
        payload=AdminSectionCreate(course_id=course_id, title="  Module 1  "),
        db=db,
        _auth=object(),
    )
    assert captured_create_payload is not None
    assert captured_create_payload.order_index is None
    assert str(created.id) == str(created_section.id)

    listed = router.list_sections(
        page=1,
        page_size=20,
        q="module",
        course_id=course_id,
        db=db,
        _auth=object(),
    )
    assert listed.total_items == 1
    assert listed.sections[0].id == created_section.id

    deleted = router.delete_section(section_id=created_section.id, db=db, _auth=object())
    assert deleted.status_code == 204
