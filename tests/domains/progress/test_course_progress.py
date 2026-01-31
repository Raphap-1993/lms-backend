import uuid

from app.domains.courses.models import Course
from app.domains.enrollments.models import Enrollment
from app.domains.progress import service


class FakeScalarResult:
    def __init__(self, items):
        self._items = list(items)

    def first(self):
        return self._items[0] if self._items else None


class FakeRow:
    def __init__(self, total_required: int, completed_required: int):
        self.total_required = total_required
        self.completed_required = completed_required


class FakeResult:
    def __init__(self, total_required: int, completed_required: int):
        self._row = FakeRow(total_required, completed_required)

    def one(self):
        return self._row


class FakeSession:
    def __init__(self, scalar_queue=None, execute_result=None):
        self._scalar_queue = list(scalar_queue or [])
        self._execute_result = execute_result or FakeResult(0, 0)

    def scalars(self, stmt):
        items = self._scalar_queue.pop(0) if self._scalar_queue else []
        return FakeScalarResult(items)

    def execute(self, stmt):
        return self._execute_result


def _enrollment(course_id: uuid.UUID, is_active: bool = True) -> Enrollment:
    return Enrollment(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        course_id=course_id,
        is_active=is_active,
    )


def _course(course_id: uuid.UUID) -> Course:
    return Course(
        id=course_id,
        title="Course",
        description=None,
        is_published=False,
    )


def test_progress_zero_percent() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    db = FakeSession(
        scalar_queue=[[enrollment], [course]],
        execute_result=FakeResult(total_required=4, completed_required=0),
    )

    result = service.calculate_course_progress(db, enrollment.id)

    assert result["total_required_lessons"] == 4
    assert result["completed_required_lessons"] == 0
    assert result["progress_percent"] == 0


def test_progress_partial() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    db = FakeSession(
        scalar_queue=[[enrollment], [course]],
        execute_result=FakeResult(total_required=10, completed_required=4),
    )

    result = service.calculate_course_progress(db, enrollment.id)

    assert result["progress_percent"] == 40


def test_progress_full() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    db = FakeSession(
        scalar_queue=[[enrollment], [course]],
        execute_result=FakeResult(total_required=3, completed_required=3),
    )

    result = service.calculate_course_progress(db, enrollment.id)

    assert result["progress_percent"] == 100


def test_no_required_lessons_returns_zero() -> None:
    course_id = uuid.uuid4()
    enrollment = _enrollment(course_id)
    course = _course(course_id)
    db = FakeSession(
        scalar_queue=[[enrollment], [course]],
        execute_result=FakeResult(total_required=0, completed_required=0),
    )

    result = service.calculate_course_progress(db, enrollment.id)

    assert result["progress_percent"] == 0
