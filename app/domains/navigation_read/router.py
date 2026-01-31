"""Navigation decision routes."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.navigation_read import service
from app.domains.navigation_read.schemas import NavigationDecisionRead, NavigationDecisionRequest

router = APIRouter(tags=["navigation"])


@router.post(
    "/navigation/decide",
    response_model=NavigationDecisionRead,
    status_code=status.HTTP_200_OK,
    summary="Decide student navigation",
)
def decide_navigation(
    payload: NavigationDecisionRequest,
    db: Session = Depends(get_db),
) -> NavigationDecisionRead:
    """Return a navigation decision for student flow."""
    decision = service.decide_navigation(
        db=db,
        event=payload.event,
        course_id=payload.course_id,
        lesson_id=payload.lesson_id,
    )
    return NavigationDecisionRead.model_validate(decision)
