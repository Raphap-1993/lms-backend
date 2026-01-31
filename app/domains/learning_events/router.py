"""Learning events capture routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.learning_events import service
from app.domains.learning_events.schemas import LearningEventAcceptedRead, LearningEventCreate

router = APIRouter(tags=["learning-events"])


@router.post(
    "/learning-events",
    response_model=LearningEventAcceptedRead,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Capture learning event",
)
def capture_learning_event(
    payload: LearningEventCreate,
    db: Session = Depends(get_db),
) -> LearningEventAcceptedRead:
    """Capture a learning event signal."""
    try:
        result = service.capture_event(db, payload)
    except service.UserNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    except service.EnrollmentNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")
    except service.EnrollmentNotActiveError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Enrollment is inactive"
        )
    except service.EnrollmentUserMismatchError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Enrollment does not belong to user",
        )
    except service.LessonNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")
    except service.LessonNotInCourseError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Lesson does not belong to enrollment course",
        )
    except service.InvalidEventTypeError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid event type")
    except service.InvalidPayloadError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid payload")
    return LearningEventAcceptedRead.model_validate(result)
