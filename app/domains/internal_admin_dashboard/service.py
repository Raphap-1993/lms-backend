"""Internal admin dashboard read model service."""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.users.models import User


def _load_users_count(db: Session) -> int:
    stmt = select(sa.func.count(User.id))
    rows = db.execute(stmt).all()
    return int(rows[0][0]) if rows else 0


def _load_courses(db: Session) -> list[Course]:
    stmt = select(Course).order_by(Course.updated_at.desc())
    rows = db.execute(stmt).all()
    return [row[0] for row in rows]


def _load_enrollments(db: Session) -> list[tuple]:
    stmt = select(Enrollment.course_id, Enrollment.is_active)
    return db.execute(stmt).all()


def build_admin_dashboard(db: Session) -> dict[str, object]:
    """Build internal admin dashboard read model."""
    total_users = _load_users_count(db)
    courses = _load_courses(db)
    enrollment_rows = _load_enrollments(db)

    enrollments_total = len(enrollment_rows)
    active_enrollments = 0
    counts_by_course: dict = {}

    for course_id, is_active in enrollment_rows:
        counts = counts_by_course.setdefault(course_id, {"total": 0, "active": 0})
        counts["total"] += 1
        if is_active:
            counts["active"] += 1
            active_enrollments += 1

    published_courses = 0
    draft_courses = 0
    course_entries: list[dict[str, object]] = []

    for course in courses:
        if course.is_published:
            published_courses += 1
        else:
            draft_courses += 1
        counts = counts_by_course.get(course.id, {"total": 0, "active": 0})
        course_entries.append(
            {
                "course_id": course.id,
                "title": course.title,
                "is_published": course.is_published,
                "enrollments_count": counts["total"],
                "active_enrollments_count": counts["active"],
                "updated_at": getattr(course, "updated_at", None),
            }
        )

    summary = {
        "total_users": total_users,
        "total_courses": len(courses),
        "published_courses": published_courses,
        "draft_courses": draft_courses,
        "total_enrollments": enrollments_total,
        "active_enrollments": active_enrollments,
    }

    return {
        "contract_version": "internal-v1",
        "summary": summary,
        "courses": course_entries,
    }
