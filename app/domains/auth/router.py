"""Auth endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth import AuthError
from app.db.session import get_db
from app.domains.auth import service
from app.domains.auth.schemas import (
    LoginRequest,
    LogoutRead,
    LogoutRequest,
    RefreshRequest,
    TokenPairRead,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/login",
    response_model=TokenPairRead,
    status_code=status.HTTP_200_OK,
    summary="Login and receive tokens",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenPairRead:
    try:
        result = service.login(db, payload.email, payload.password)
    except service.InvalidCredentialsError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    except (RuntimeError, AuthError):
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Auth service misconfigured")
    return TokenPairRead.model_validate(result)


@router.post(
    "/refresh",
    response_model=TokenPairRead,
    status_code=status.HTTP_200_OK,
    summary="Refresh access token",
)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> TokenPairRead:
    try:
        result = service.refresh(db, payload.refresh_token)
    except service.RefreshTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    except (RuntimeError, AuthError):
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Auth service misconfigured")
    return TokenPairRead.model_validate(result)


@router.post(
    "/logout",
    response_model=LogoutRead,
    status_code=status.HTTP_200_OK,
    summary="Logout and revoke refresh token",
)
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> LogoutRead:
    try:
        result = service.logout(db, payload.refresh_token)
    except (RuntimeError, AuthError):
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Auth service misconfigured")
    return LogoutRead.model_validate(result)
