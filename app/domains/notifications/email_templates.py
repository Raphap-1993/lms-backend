"""AyaHealing email templates (minimal HTML + plain text)."""

from __future__ import annotations

from dataclasses import dataclass
import html


@dataclass(frozen=True)
class EmailContent:
    subject: str
    text: str
    html: str


def build_account_access_email(*, recipient_email: str, set_password_url: str, login_url: str) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_set_password_url = html.escape(set_password_url.strip(), quote=True)
    safe_login_url = html.escape(login_url.strip(), quote=True)

    subject = "Welcome to AyaHealing — Set your password"
    text = (
        "Welcome to AyaHealing.\n\n"
        f"Account: {recipient_email}\n\n"
        "Set your password:\n"
        f"{set_password_url}\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5ebdc;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5ebdc;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  Welcome
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  Your account is ready: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 18px 0;">
                  Set your password to access your courses.
                </p>
                <p style="margin:0 0 18px 0;">
                  <a href="{safe_set_password_url}" style="display:inline-block;text-decoration:none;background:linear-gradient(150deg,#63d4a4 0%,#35ab83 55%,#2b7e66 100%);color:#ffffff;font-weight:700;padding:12px 16px;border-radius:14px;">
                    Set password
                  </a>
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  If you did not request this, you can ignore this email.
                </p>
                <div style="height:18px;"></div>
                <hr style="border:0;border-top:1px solid #e5f0ea;margin:0;" />
                <div style="height:16px;"></div>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing — Access information
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)


def build_enrollment_email(
    *,
    recipient_email: str,
    course_title: str,
    set_password_url: str,
    login_url: str,
) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_course_title = html.escape(course_title.strip() or "your course")
    safe_set_password_url = html.escape(set_password_url.strip(), quote=True)
    safe_login_url = html.escape(login_url.strip(), quote=True)

    subject = f"You've been enrolled — {course_title}"
    text = (
        "AyaHealing enrollment confirmed.\n\n"
        f"Course: {course_title}\n"
        f"Account: {recipient_email}\n\n"
        "Set or reset your password:\n"
        f"{set_password_url}\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f2f8f4;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f8f4;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  Enrollment confirmed
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  You have been enrolled in: <strong style="color:#143538;">{safe_course_title}</strong>
                </p>
                <p style="margin:0 0 14px 0;">
                  Account: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 18px 0;">
                  If this is your first time, set your password:
                </p>
                <p style="margin:0 0 18px 0;">
                  <a href="{safe_set_password_url}" style="display:inline-block;text-decoration:none;background:linear-gradient(150deg,#63d4a4 0%,#35ab83 55%,#2b7e66 100%);color:#ffffff;font-weight:700;padding:12px 16px;border-radius:14px;">
                    Set password
                  </a>
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Then login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing — Enrollment information
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)


def build_password_reset_email(*, recipient_email: str, set_password_url: str, login_url: str) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_set_password_url = html.escape(set_password_url.strip(), quote=True)
    safe_login_url = html.escape(login_url.strip(), quote=True)

    subject = "Reset your AyaHealing password"
    text = (
        "AyaHealing password reset.\n\n"
        f"Account: {recipient_email}\n\n"
        "Set a new password:\n"
        f"{set_password_url}\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f2f8f4;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f8f4;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  Reset your password
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  Account: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 18px 0;">
                  Use the button below to set a new password.
                </p>
                <p style="margin:0 0 18px 0;">
                  <a href="{safe_set_password_url}" style="display:inline-block;text-decoration:none;background:linear-gradient(150deg,#63d4a4 0%,#35ab83 55%,#2b7e66 100%);color:#ffffff;font-weight:700;padding:12px 16px;border-radius:14px;">
                    Set new password
                  </a>
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  If you did not request this, you can ignore this email.
                </p>
                <div style="height:16px;"></div>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing — Password reset
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)


def build_password_changed_email(*, recipient_email: str, login_url: str) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_login_url = html.escape(login_url.strip(), quote=True)

    subject = "Your AyaHealing password was updated"
    text = (
        "AyaHealing password updated.\n\n"
        f"Account: {recipient_email}\n\n"
        "If you made this change, no action is required.\n"
        "If you did not make this change, reset your password immediately.\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f2f8f4;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f8f4;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  Password updated
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  Account: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 14px 0;">
                  Your password has been updated successfully.
                </p>
                <p style="margin:0 0 14px 0;">
                  If you did not make this change, reset your password immediately and contact support.
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing - Password security
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)


def build_enrollment_status_email(
    *,
    recipient_email: str,
    course_title: str,
    is_active: bool,
    course_url: str,
    login_url: str,
) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_course_title = html.escape(course_title.strip() or "your course")
    safe_course_url = html.escape(course_url.strip(), quote=True)
    safe_login_url = html.escape(login_url.strip(), quote=True)

    if is_active:
        subject = f"Enrollment active again - {course_title}"
        title = "Enrollment reactivated"
        body_line = "Your enrollment is active again. You can continue learning now."
    else:
        subject = f"Enrollment paused - {course_title}"
        title = "Enrollment paused"
        body_line = "Your enrollment is currently inactive. Contact support for next steps."

    text = (
        "AyaHealing enrollment status updated.\n\n"
        f"Course: {course_title}\n"
        f"Account: {recipient_email}\n"
        f"Status: {'active' if is_active else 'inactive'}\n\n"
        "Course link:\n"
        f"{course_url}\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f2f8f4;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f8f4;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  {html.escape(title)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  Course: <strong style="color:#143538;">{safe_course_title}</strong>
                </p>
                <p style="margin:0 0 14px 0;">
                  Account: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 18px 0;">
                  {html.escape(body_line)}
                </p>
                <p style="margin:0 0 18px 0;">
                  <a href="{safe_course_url}" style="display:inline-block;text-decoration:none;background:linear-gradient(150deg,#63d4a4 0%,#35ab83 55%,#2b7e66 100%);color:#ffffff;font-weight:700;padding:12px 16px;border-radius:14px;">
                    Open course
                  </a>
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing - Enrollment status
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)


def build_enrollment_removed_email(
    *,
    recipient_email: str,
    course_title: str,
    login_url: str,
) -> EmailContent:
    safe_email = html.escape(recipient_email.strip())
    safe_course_title = html.escape(course_title.strip() or "your course")
    safe_login_url = html.escape(login_url.strip(), quote=True)

    subject = f"Enrollment removed - {course_title}"
    text = (
        "AyaHealing enrollment removed.\n\n"
        f"Course: {course_title}\n"
        f"Account: {recipient_email}\n\n"
        "Your enrollment was removed and access is no longer available for this course.\n"
        "If this was unexpected, contact support.\n\n"
        "Login:\n"
        f"{login_url}\n"
    )

    html_body = f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f2f8f4;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f8f4;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #d2e4db;border-radius:18px;box-shadow:0 18px 40px rgba(20,53,56,0.08);">
            <tr>
              <td style="padding:28px 28px 8px 28px;">
                <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#5f807f;">
                  AyaHealing LMS
                </div>
                <h1 style="margin:10px 0 0 0;font-size:22px;line-height:1.25;color:#143538;">
                  Enrollment removed
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 22px 28px;font-size:14px;line-height:1.6;color:#28585a;">
                <p style="margin:0 0 14px 0;">
                  Course: <strong style="color:#143538;">{safe_course_title}</strong>
                </p>
                <p style="margin:0 0 14px 0;">
                  Account: <strong style="color:#143538;">{safe_email}</strong>
                </p>
                <p style="margin:0 0 14px 0;">
                  Your enrollment was removed and access is no longer available.
                </p>
                <p style="margin:0;font-size:12px;color:#5f807f;">
                  Login: <a href="{safe_login_url}" style="color:#2d7d61;text-decoration:underline;">{safe_login_url}</a>
                </p>
              </td>
            </tr>
          </table>
          <div style="height:14px;"></div>
          <p style="margin:0;font-size:12px;color:#5f807f;">
            AyaHealing - Enrollment updates
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""

    return EmailContent(subject=subject, text=text, html=html_body)
