import uuid

import pytest

from app.domains.courses.models import Course
from app.domains.course_curriculum import service as curriculum_service
from app.domains.dashboard import service as dashboard_service
from app.domains.enrollments.models import Enrollment
from app.domains.lessons.models import Lesson
from app.domains.navigation import service as navigation_service
from app.domains.navigation_read import service as navigation_read_service
from app.domains.progress import service as progress_service
from app.domains.sections.models import Section


class FakeResult:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class DashboardSession:
    def __init__(self, execute_queue=None):
        self._execute_queue = list(execute_queue or [])

    def execute(self, stmt):
        return FakeResult(self._execute_queue.pop(0))


class CurriculumSession:
    def __init__(self, execute_rows=None):
        self._execute_rows = list(execute_rows or [])

    def execute(self, stmt):
        return FakeResult(self._execute_rows)


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class NavigationSession:
    def __init__(self, scalar_queue=None, rows=None):
        self._scalar_queue = list(scalar_queue or [])
        self._rows = list(rows or [])
        self._default_scalar = None

    def scalars(self, stmt):
        if self._scalar_queue:
            items = self._scalar_queue.pop(0)
            if self._default_scalar is None:
                self._default_scalar = list(items)
            return FakeScalarResult(items)
        if self._default_scalar is not None:
            return FakeScalarResult(self._default_scalar)
        return FakeScalarResult([])

    def execute(self, stmt):
        return FakeResult(self._rows)


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=True,
    )


def _enrollment(enrollment_id: uuid.UUID, user_id: uuid.UUID, course_id: uuid.UUID) -> Enrollment:
    return Enrollment(
        id=enrollment_id,
        user_id=user_id,
        course_id=course_id,
        is_active=True,
    )


def _section(course_id: uuid.UUID) -> Section:
    return Section(
        id=uuid.uuid4(),
        course_id=course_id,
        title="Section",
        order_index=1,
    )


def _lesson(section_id: uuid.UUID, order_index: int, title: str) -> Lesson:
    return Lesson(
        id=uuid.uuid4(),
        section_id=section_id,
        title=title,
        lesson_type="video",
        content={"embed_url": "https://player.example.com"},
        order_index=order_index,
        is_required=True,
    )


def test_next_lesson_consistency_across_contracts(monkeypatch: pytest.MonkeyPatch) -> None:
    course_id = uuid.uuid4()
    enrollment_id = uuid.uuid4()
    user_id = uuid.uuid4()
    course = _course(course_id)
    enrollment = _enrollment(enrollment_id, user_id, course_id)
    section = _section(course_id)
    first = _lesson(section.id, 1, "Lesson 1")
    second = _lesson(section.id, 2, "Lesson 2")

    enrollments_rows = [(enrollment, course)]
    progress_rows = [(enrollment_id, 2, 1)]
    lessons_rows = [
        (enrollment_id, section.order_index, first, True),
        (enrollment_id, section.order_index, second, None),
    ]
    last_activity_rows = [(enrollment_id, None)]

    dashboard_db = DashboardSession(
        execute_queue=[enrollments_rows, progress_rows, lessons_rows, last_activity_rows]
    )
    dashboard = dashboard_service.build_dashboard(dashboard_db, user_id)
    dashboard_next = dashboard["courses"][0]["next_lesson"]

    curriculum_rows = [
        (course, section, first, True),
        (course, section, second, None),
    ]

    monkeypatch.setattr(
        progress_service,
        "calculate_course_progress",
        lambda db, enrollment_id: {
            "course_id": course_id,
            "progress_percent": 50,
            "total_required_lessons": 2,
            "completed_required_lessons": 1,
        },
    )

    curriculum_db = CurriculumSession(execute_rows=curriculum_rows)
    curriculum = curriculum_service.get_course_curriculum(
        curriculum_db,
        course_id,
        enrollment_id,
    )
    curriculum_next = curriculum["next_lesson"]

    nav_rows = [
        (section.order_index, first, True),
        (section.order_index, second, None),
    ]
    navigation_db = NavigationSession(scalar_queue=[[enrollment]], rows=nav_rows)
    navigation = navigation_read_service.decide_navigation(
        navigation_db,
        event="course_opened",
        course_id=course_id,
        lesson_id=None,
    )

    orchestrator_db = NavigationSession(scalar_queue=[[enrollment]], rows=nav_rows)
    orchestrator = navigation_service.student_journey_decision(
        db=orchestrator_db,
        enrollment_id=enrollment_id,
        course_id=course_id,
        current_lesson_id=second.id,
        action="course_opened",
        completion_state="in_progress",
        lesson_state="unlocked",
    )

    assert dashboard_next["lesson_id"] == second.id
    assert curriculum_next["lesson_id"] == second.id
    assert navigation["destination"] == "lesson_player"
    assert navigation["lesson_id"] == second.id
    assert orchestrator["destination"] == "lesson_player"
    assert orchestrator["lesson_id"] == second.id
    assert dashboard_next["is_locked"] is False
    assert curriculum_next["is_locked"] is False
