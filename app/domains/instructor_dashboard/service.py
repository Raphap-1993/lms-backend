"""Instructor dashboard read model services."""

import uuid

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.domains.course_instructors.models import CourseInstructor
from app.domains.courses.models import Course
from app.domains.instructor_lessons import service as instructor_lessons_service
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section


class CourseNotFoundError(Exception):
    """Raised when an instructor course is missing."""


def _load_courses(db: Session, instructor_id: uuid.UUID) -> list[Course]:
    stmt = (
        select(Course)
        .outerjoin(CourseInstructor, CourseInstructor.course_id == Course.id)
        .where(
            or_(
                Course.owner_id == instructor_id,
                CourseInstructor.instructor_id == instructor_id,
            )
        )
        .distinct()
        .order_by(Course.updated_at.desc())
    )
    rows = db.execute(stmt).all()
    return [row[0] for row in rows]


def _load_lessons(
    db: Session,
    course_ids: list[uuid.UUID],
) -> dict[uuid.UUID, list[Lesson]]:
    if not course_ids:
        return {}

    stmt = (
        select(
            Course.id.label("course_id"),
            Section.order_index.label("section_order_index"),
            Lesson,
        )
        .select_from(Course)
        .join(Section, Section.course_id == Course.id)
        .join(Lesson, Lesson.section_id == Section.id)
        .where(Course.id.in_(course_ids))
        .order_by(Course.id, Section.order_index, Lesson.order_index)
    )

    rows = db.execute(stmt).all()
    lessons_by_course: dict[uuid.UUID, list[Lesson]] = {}
    for course_id, _section_order_index, lesson in rows:
        lessons_by_course.setdefault(course_id, []).append(lesson)
    return lessons_by_course


def _missing_stream_id(lesson: Lesson) -> bool:
    if lesson.lesson_type != "video":
        return False
    content = lesson.content if isinstance(lesson.content, dict) else {}
    stream_id = content.get("stream_id")
    return not isinstance(stream_id, str) or not stream_id.strip()


def _progress_state(
    total_lessons: int,
    ready_lessons: int,
    blocked_lessons: int,
    missing_video_lessons: int,
) -> str:
    if total_lessons == 0:
        return "incomplete"
    if ready_lessons == total_lessons:
        return "ready"
    if missing_video_lessons > 0:
        return "incomplete"
    return "blocked"


def build_instructor_dashboard(db: Session, instructor_id: uuid.UUID) -> dict[str, object]:
    """Build instructor dashboard read model."""
    courses = _load_courses(db, instructor_id)
    if not courses:
        return {
            "instructor_id": instructor_id,
            "summary": {
                "total_courses": 0,
                "published_courses": 0,
                "draft_courses": 0,
                "total_lessons": 0,
                "ready_lessons": 0,
                "blocked_lessons": 0,
                "lessons_missing_video": 0,
            },
            "courses": [],
        }

    course_ids = [course.id for course in courses]
    lessons_by_course = _load_lessons(db, course_ids)

    total_courses = len(courses)
    published_courses = 0
    draft_courses = 0
    total_lessons = 0
    ready_lessons = 0
    blocked_lessons = 0
    lessons_missing_video = 0

    course_entries: list[dict[str, object]] = []

    for course in courses:
        if course.is_published:
            published_courses += 1
        else:
            draft_courses += 1

        lessons = lessons_by_course.get(course.id, [])

        course_total = len(lessons)
        course_ready = 0
        course_blocked = 0
        course_missing_video = 0

        first_missing_video_id: uuid.UUID | None = None
        first_not_ready_id: uuid.UUID | None = None

        for lesson in lessons:
            missing = instructor_lessons_service._missing_requirements(lesson)
            is_ready = len(missing) == 0
            if is_ready:
                course_ready += 1
            else:
                if first_not_ready_id is None:
                    first_not_ready_id = lesson.id
                course_blocked += 1

            if _missing_stream_id(lesson):
                if "stream_id" in missing:
                    course_missing_video += 1
                    if first_missing_video_id is None:
                        first_missing_video_id = lesson.id

        total_lessons += course_total
        ready_lessons += course_ready
        blocked_lessons += course_blocked
        lessons_missing_video += course_missing_video

        progress_state = _progress_state(
            course_total, course_ready, course_blocked, course_missing_video
        )

        if course_total == 0:
            primary_action = {
                "type": "none",
                "lesson_id": None,
                "message": "Add lessons to continue",
            }
        elif course_missing_video > 0:
            primary_action = {
                "type": "upload_video",
                "lesson_id": first_missing_video_id,
                "message": "Upload the missing video",
            }
        elif course_ready < course_total:
            primary_action = {
                "type": "mark_ready",
                "lesson_id": first_not_ready_id,
                "message": "Complete the lesson and mark it ready",
            }
        elif not course.is_published:
            primary_action = {
                "type": "publish_course",
                "lesson_id": None,
                "message": "Publish the course",
            }
        else:
            primary_action = {
                "type": "none",
                "lesson_id": None,
                "message": "No pending actions",
            }

        course_entries.append(
            {
                "course_id": course.id,
                "title": course.title,
                "is_published": course.is_published,
                "progress_state": progress_state,
                "stats": {
                    "total_lessons": course_total,
                    "ready_lessons": course_ready,
                    "blocked_lessons": course_blocked,
                    "missing_video_lessons": course_missing_video,
                },
                "primary_action": primary_action,
                "last_updated_at": course.updated_at,
            }
        )

    summary = {
        "total_courses": total_courses,
        "published_courses": published_courses,
        "draft_courses": draft_courses,
        "total_lessons": total_lessons,
        "ready_lessons": ready_lessons,
        "blocked_lessons": blocked_lessons,
        "lessons_missing_video": lessons_missing_video,
    }

    return {
        "instructor_id": instructor_id,
        "summary": summary,
        "courses": course_entries,
    }
