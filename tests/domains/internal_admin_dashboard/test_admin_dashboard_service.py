import uuid
from datetime import datetime, timezone

from app.domains.courses.models import Course
from app.domains.internal_admin_dashboard import service


class FakeResult:
    def __init__(self, rows):
        self._rows = list(rows)

    def all(self):
        return list(self._rows)


class FakeSession:
    def __init__(self, execute_queue=None):
        self._execute_queue = list(execute_queue or [])

    def execute(self, stmt):
        return FakeResult(self._execute_queue.pop(0))


def _course(course_id: uuid.UUID, is_published: bool) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description="Desc",
        is_published=is_published,
        updated_at=datetime(2026, 1, 30, tzinfo=timezone.utc),
    )


def test_admin_dashboard_counts() -> None:
    course_one = _course(uuid.uuid4(), True)
    course_two = _course(uuid.uuid4(), False)
    users_rows = [(5,)]
    courses_rows = [(course_one,), (course_two,)]
    enrollments_rows = [
        (course_one.id, True),
        (course_one.id, False),
        (course_two.id, True),
    ]

    db = FakeSession(execute_queue=[users_rows, courses_rows, enrollments_rows])

    result = service.build_admin_dashboard(db)

    assert result["contract_version"] == "internal-v1"
    assert result["summary"]["total_users"] == 5
    assert result["summary"]["total_courses"] == 2
    assert result["summary"]["published_courses"] == 1
    assert result["summary"]["draft_courses"] == 1
    assert result["summary"]["total_enrollments"] == 3
    assert result["summary"]["active_enrollments"] == 2
    assert result["courses"][0]["enrollments_count"] == 2
    assert result["courses"][0]["active_enrollments_count"] == 1


def test_admin_dashboard_empty() -> None:
    db = FakeSession(execute_queue=[[(0,)], [], []])

    result = service.build_admin_dashboard(db)

    assert result["summary"]["total_users"] == 0
    assert result["summary"]["total_courses"] == 0
    assert result["courses"] == []
