from app.domains.notifications.email_templates import (
    build_enrollment_removed_email,
    build_enrollment_status_email,
    build_password_changed_email,
)


def test_build_password_changed_email_contains_login_url() -> None:
    content = build_password_changed_email(
        recipient_email="student@example.com",
        login_url="http://localhost:3000/login",
    )

    assert "password was updated" in content.subject.lower()
    assert "http://localhost:3000/login" in content.text
    assert "student@example.com" in content.html


def test_build_enrollment_status_email_for_active_state() -> None:
    content = build_enrollment_status_email(
        recipient_email="student@example.com",
        course_title="Icaro",
        is_active=True,
        course_url="http://localhost:3000/courses/course-id?enrollment_id=enroll-id",
        login_url="http://localhost:3000/login",
    )

    assert "active again" in content.subject.lower()
    assert "Status: active" in content.text
    assert "Open course" in content.html


def test_build_enrollment_removed_email_contains_course_and_account() -> None:
    content = build_enrollment_removed_email(
        recipient_email="student@example.com",
        course_title="Icaro",
        login_url="http://localhost:3000/login",
    )

    assert "Enrollment removed" in content.subject
    assert "Course: Icaro" in content.text
    assert "student@example.com" in content.html
