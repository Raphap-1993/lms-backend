from app.domains.course_curriculum.schemas import CourseCurriculumRead
from app.domains.dashboard.schemas import DashboardRead
from app.domains.lesson_player.schemas import LessonPlayerRead
from app.domains.navigation_read.schemas import NavigationDecisionRead
from app.domains.student_entry.schemas import StudentEntryRead


def test_dashboard_contract_v1() -> None:
    payload = {
        "contract_version": "v1",
        "user_id": "00000000-0000-0000-0000-000000000001",
        "summary": {
            "total_courses": 0,
            "completed_courses": 0,
            "in_progress_courses": 0,
        },
        "courses": [],
    }

    model = DashboardRead.model_validate(payload)

    assert model.contract_version == "v1"


def test_curriculum_contract_v1() -> None:
    payload = {
        "contract_version": "v1",
        "course": {
            "id": "00000000-0000-0000-0000-000000000010",
            "title": "Course",
            "progress_percent": 0,
            "state": "not_started",
        },
        "sections": [],
    }

    model = CourseCurriculumRead.model_validate(payload)

    assert model.contract_version == "v1"


def test_lesson_player_contract_v1() -> None:
    payload = {
        "contract_version": "v1",
        "lesson_id": "00000000-0000-0000-0000-000000000100",
        "course_id": "00000000-0000-0000-0000-000000000101",
        "section_id": "00000000-0000-0000-0000-000000000102",
        "title": "Lesson 1",
        "lesson_type": "text",
        "lesson_state": "locked",
        "player_state": "blocked",
        "completion_state": "not_started",
        "progress_percent": 0,
        "gating": {"is_locked": True},
        "allowed_actions": {
            "can_play": False,
            "can_resume": False,
            "can_mark_complete": False,
            "can_submit_quiz": False,
            "can_seek": False,
            "can_retry": False,
        },
        "timestamps": {"updated_at": None},
        "ui_state": {
            "screen": "locked",
            "headline": "Locked",
            "show_progress_bar": False,
            "show_completion_badge": False,
            "show_retry": False,
        },
    }

    model = LessonPlayerRead.model_validate(payload)

    assert model.contract_version == "v1"


def test_navigation_contract_v1() -> None:
    payload = {
        "contract_version": "v1",
        "destination": "lesson_player",
        "course_id": "00000000-0000-0000-0000-000000000201",
        "reason": "resume",
    }

    model = NavigationDecisionRead.model_validate(payload)

    assert model.contract_version == "v1"


def test_student_entry_contract_v1() -> None:
    payload = {
        "contract_version": "v1",
        "course_id": "00000000-0000-0000-0000-000000000301",
        "dashboard_summary": {
            "total_courses": 1,
            "completed_courses": 0,
            "in_progress_courses": 1,
        },
        "progress_percent": 50,
        "destination": "lesson_player",
        "reason": "resume",
    }

    model = StudentEntryRead.model_validate(payload)

    assert model.contract_version == "v1"
