"""Password reset endpoints (public auth)."""

from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.config import settings
from app.core.email import send_email_safe
from app.core.observability import get_correlation_id, log_structured
from app.domains.notifications.email_templates import build_password_reset_email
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
    frontend_base_url = (settings.frontend_base_url or "").strip()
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
        token = service.issue_token(db, user_id=user_id, purpose="password_reset", created_by=None)
    except Exception as exc:
        log_structured("warning", "password_reset_token_issue_failed", user_id=str(user_id), reason=str(exc))
        return PasswordResetRequestRead(sent=True)

    set_password_url = f"{frontend_base_url.rstrip('/')}/set-password?token={quote(token)}"
    login_url = f"{frontend_base_url.rstrip('/')}/login"
    content = build_password_reset_email(
        recipient_email=str(user_email),
        set_password_url=set_password_url,
        login_url=login_url,
    )
    correlation_id = get_correlation_id()
    log_structured(
        "info",
        "email_enqueued",
        status="queued",
        event_type="password_reset",
        entity_id=str(user_id),
        correlation_id=correlation_id,
        to_email=str(user_email),
        subject=content.subject,
    )
    background_tasks.add_task(
        send_email_safe,
        to_email=str(user_email),
        subject=content.subject,
        text=content.text,
        html=content.html,
        event_type="password_reset",
        entity_id=str(user_id),
        correlation_id=correlation_id,
    )
    return PasswordResetRequestRead(sent=True)


@router.post(
    "/confirm",
    response_model=PasswordResetConfirmRead,
    status_code=status.HTTP_200_OK,
    summary="Confirm password reset token and set a new password",
)
def confirm_password_reset(payload: PasswordResetConfirmRequest, db: Session = Depends(get_db)) -> PasswordResetConfirmRead:
    token = payload.token.strip()
    password = payload.password
    if not token:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Missing token")
    if not password.strip():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Password is required")

    try:
        service.consume_token_and_set_password(db, token=token, purpose="password_reset", new_password=password)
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
    except RuntimeError:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Password reset misconfigured")

    return PasswordResetConfirmRead(updated=True)
