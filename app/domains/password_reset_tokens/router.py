"""Password reset endpoints (public auth)."""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.observability import log_structured
from app.core.security import PasswordPolicyError
from app.domains.notifications.email_templates import build_password_changed_email, build_password_reset_email
from app.domains.notifications import service as notifications_service
from app.domains.password_reset_tokens import service
from app.domains.password_reset_tokens.schemas import (
    PasswordResetConfirmRead,
    PasswordResetConfirmRequest,
    PasswordResetRequestRead,
    PasswordResetRequestRequest,
)
from app.domains.users.models import User

router = APIRouter(prefix="/auth/password-reset", tags=["auth"])


@router.post(
    "/request",
    response_model=PasswordResetRequestRead,
    status_code=status.HTTP_200_OK,
    summary="Request a password reset email (idempotent)",
)
def request_password_reset(
    payload: PasswordResetRequestRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> PasswordResetRequestRead:
    """Request a password reset email. Always returns sent=true to avoid account enumeration."""
    email = str(payload.email).strip().lower()
    frontend_base_url = notifications_service.get_frontend_base_url()
    if not frontend_base_url:
        log_structured("warning", "password_reset_request_skipped_missing_frontend_base_url", email=email)
        return PasswordResetRequestRead(sent=True)

    user_row = (
        db.execute(
            select(User.id, User.email, User.is_active)
            .where(func.lower(User.email) == email)
            .limit(1)
        )
        .first()
    )
    if not user_row:
        return PasswordResetRequestRead(sent=True)

    user_id, user_email, is_active = user_row
    if not is_active:
        return PasswordResetRequestRead(sent=True)

    try:
        token = service.issue_token(
            db,
            user_id=user_id,
            purpose="password_reset",
            created_by=None,
            min_interval_seconds=service.PASSWORD_RESET_REQUEST_MIN_INTERVAL_SECONDS,
        )
    except service.PasswordResetTokenRateLimitedError:
        log_structured("info", "password_reset_request_rate_limited", user_id=str(user_id))
        return PasswordResetRequestRead(sent=True)
    except Exception as exc:
        log_structured("warning", "password_reset_token_issue_failed", user_id=str(user_id), reason=str(exc))
        return PasswordResetRequestRead(sent=True)

    set_password_url = notifications_service.build_set_password_url(frontend_base_url, token)
    login_url = notifications_service.build_login_url(frontend_base_url)
    content = build_password_reset_email(
        recipient_email=str(user_email),
        set_password_url=set_password_url,
        login_url=login_url,
    )
    notifications_service.enqueue_email(
        background_tasks=background_tasks,
        to_email=str(user_email),
        content=content,
        event_type="password_reset",
        entity_id=str(user_id),
    )
    return PasswordResetRequestRead(sent=True)


@router.post(
    "/confirm",
    response_model=PasswordResetConfirmRead,
    status_code=status.HTTP_200_OK,
    summary="Confirm password reset token and set a new password",
)
def confirm_password_reset(
    payload: PasswordResetConfirmRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> PasswordResetConfirmRead:
    token = payload.token.strip()
    password = payload.password
    if not token:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Missing token")
    if not password.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Password is required")

    try:
        user_id = service.consume_token_and_set_password(
            db,
            token=token,
            purpose="password_reset",
            new_password=password,
        )
    except service.PasswordResetTokenInvalidError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token")
    except service.PasswordResetTokenConsumedError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token already used")
    except service.PasswordResetTokenExpiredError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token")
    except service.PasswordResetUserNotFoundError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token")
    except service.PasswordResetTokenPersistenceError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Password could not be updated")
    except PasswordPolicyError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    except RuntimeError:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Password reset misconfigured")

    frontend_base_url = notifications_service.get_frontend_base_url()
    if not frontend_base_url:
        log_structured(
            "warning",
            "password_reset_confirm_email_skipped_missing_frontend_base_url",
            user_id=str(user_id),
        )
        return PasswordResetConfirmRead(updated=True)

    try:
        user_row = db.execute(select(User.email).where(User.id == user_id).limit(1)).first()
        if user_row:
            user_email = str(user_row[0])
            content = build_password_changed_email(
                recipient_email=user_email,
                login_url=notifications_service.build_login_url(frontend_base_url),
            )
            notifications_service.enqueue_email(
                background_tasks=background_tasks,
                to_email=user_email,
                content=content,
                event_type="password_reset_confirmed",
                entity_id=str(user_id),
            )
    except Exception as exc:
        log_structured(
            "warning",
            "password_reset_confirm_email_enqueue_failed",
            user_id=str(user_id),
            reason=str(exc),
        )

    return PasswordResetConfirmRead(updated=True)
