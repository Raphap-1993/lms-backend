"""User API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.domains.users import service
from app.domains.users.schemas import UserCreate, UserRead

router = APIRouter(prefix="/users", tags=["users"])


@router.post(
    "",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user",
)
def create_user(user_in: UserCreate, db: Session = Depends(get_db)) -> UserRead:
    """Create a new user account."""
    try:
        user = service.create_user(db, user_in)
    except service.UserAlreadyExistsError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )
    return UserRead.model_validate(user)


@router.get(
    "/{user_id}",
    response_model=UserRead,
    status_code=status.HTTP_200_OK,
    summary="Get a user by ID",
)
def get_user(user_id: uuid.UUID, db: Session = Depends(get_db)) -> UserRead:
    """Retrieve a user by its ID."""
    user = service.get_user(db, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserRead.model_validate(user)


@router.get(
    "",
    response_model=list[UserRead],
    status_code=status.HTTP_200_OK,
    summary="List users",
)
def list_users(db: Session = Depends(get_db)) -> list[UserRead]:
    """List all users."""
    users = service.list_users(db)
    return [UserRead.model_validate(user) for user in users]
