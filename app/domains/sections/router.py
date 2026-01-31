"""Section API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.sections import service
from app.domains.sections.schemas import SectionCreate, SectionRead

router = APIRouter(tags=["sections"])


@router.post(
    "/sections",
    response_model=SectionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a section",
)
def create_section(section_in: SectionCreate, db: Session = Depends(get_db)) -> SectionRead:
    """Create a new section."""
    try:
        section = service.create_section(db, section_in)
    except service.SectionOrderIndexConflictError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order index already used for this course",
        )
    except service.CourseNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return SectionRead.model_validate(section)


@router.get(
    "/sections/{section_id}",
    response_model=SectionRead,
    status_code=status.HTTP_200_OK,
    summary="Get a section by ID",
)
def get_section(section_id: uuid.UUID, db: Session = Depends(get_db)) -> SectionRead:
    """Retrieve a section by its ID."""
    section = service.get_section_by_id(db, section_id)
    if section is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Section not found",
        )
    return SectionRead.model_validate(section)


@router.get(
    "/courses/{course_id}/sections",
    response_model=list[SectionRead],
    status_code=status.HTTP_200_OK,
    summary="List sections by course",
)
def list_sections_by_course(
    course_id: uuid.UUID,
    db: Session = Depends(get_db),
) -> list[SectionRead]:
    """List sections for a course."""
    sections = service.list_sections_by_course(db, course_id)
    return [SectionRead.model_validate(section) for section in sections]
