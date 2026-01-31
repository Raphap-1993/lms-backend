"""Student entry routes."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.student_entry import service
from app.domains.student_entry.schemas import StudentEntryRead

router = APIRouter(tags=["student-entry"])


@router.get(
    "/student/entry",
    response_model=StudentEntryRead,
    status_code=status.HTTP_200_OK,
    summary="Student entry UX payload",
)
def student_entry(
    course_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
) -> StudentEntryRead:
    """Return the student entry read model."""
    payload = service.get_student_entry(db, course_id)
    return StudentEntryRead.model_validate(payload)
