"""Internal instructor dashboard read model service."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.domains.instructor_dashboard import service as instructor_service


def build_instructor_dashboard(db: Session, instructor_id: uuid.UUID) -> dict[str, object]:
    """Build internal instructor dashboard read model (wrapper)."""
    data = instructor_service.build_instructor_dashboard(db, instructor_id)
    return {"contract_version": "internal-v1", **data}
