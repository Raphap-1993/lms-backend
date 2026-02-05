import uuid

from app.domains.lesson_player.ui import map_player_state_to_ui


def _base_payload(lesson_type: str) -> dict:
    return {
        "lesson_id": uuid.uuid4(),
        "course_id": uuid.uuid4(),
        "section_id": uuid.uuid4(),
        "title": "Lesson",
        "lesson_type": lesson_type,
        "lesson_state": "unlocked",
        "player_state": "ready",
        "completion_state": "in_progress",
        "progress_percent": 0,
        "gating": {"is_locked": False, "reason": None, "message": None},
        "allowed_actions": {
            "can_play": False,
            "can_resume": False,
            "can_mark_complete": False,
            "can_submit_quiz": False,
            "can_seek": False,
            "can_retry": False,
        },
        "next_hint": None,
        "timestamps": {"updated_at": None},
        "video": None,
        "text": None,
        "quiz": None,
        "error": None,
    }


def test_screen_locked() -> None:
    payload = _base_payload("text")
    payload["lesson_state"] = "locked"
    payload["player_state"] = "blocked"
    payload["gating"] = {"is_locked": True, "reason": "previous_incomplete", "message": "Locked"}

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "locked"
    assert ui["primary_cta"]["action"] == "go_back_to_course"


def test_completed_lesson_keeps_content_screen_and_navigation_cta() -> None:
    payload = _base_payload("video")
    payload["lesson_state"] = "completed"
    payload["player_state"] = "completed"
    payload["completion_state"] = "completed"

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "video_player"
    assert ui["primary_cta"]["action"] == "go_to_next"


def test_screen_error_retryable() -> None:
    payload = _base_payload("video")
    payload["player_state"] = "error"
    payload["error"] = {"code": "VIDEO_UNAVAILABLE", "message": "Fail", "retryable": True}
    payload["allowed_actions"]["can_retry"] = True

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "error"
    assert ui["primary_cta"]["action"] == "retry"


def test_screen_error_not_retryable() -> None:
    payload = _base_payload("video")
    payload["player_state"] = "error"
    payload["error"] = {"code": "VIDEO_UNAVAILABLE", "message": "Fail", "retryable": False}

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "error"
    assert ui["primary_cta"]["action"] == "go_back_to_course"


def test_screen_video_cta_resume() -> None:
    payload = _base_payload("video")
    payload["allowed_actions"]["can_resume"] = True

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "video_player"
    assert ui["primary_cta"]["action"] == "resume"


def test_screen_text_cta_complete() -> None:
    payload = _base_payload("text")
    payload["allowed_actions"]["can_mark_complete"] = True

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "text_reader"
    assert ui["primary_cta"]["action"] == "mark_complete"


def test_screen_quiz_cta_submit() -> None:
    payload = _base_payload("quiz")
    payload["allowed_actions"]["can_submit_quiz"] = True

    ui = map_player_state_to_ui(payload)

    assert ui["screen"] == "quiz_player"
    assert ui["primary_cta"]["action"] == "submit_quiz"
