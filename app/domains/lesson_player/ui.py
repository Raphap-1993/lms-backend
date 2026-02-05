"""UX mapping helpers for lesson player."""

from typing import Any, Mapping


def _cta(label: str, action: str) -> dict[str, str]:
    return {"label": label, "action": action}


def map_player_state_to_ui(player_read_model: Mapping[str, Any]) -> dict[str, object]:
    """Map lesson player read model into a frontend-ready UI state."""
    lesson_state = player_read_model.get("lesson_state")
    player_state = player_read_model.get("player_state")
    completion_state = player_read_model.get("completion_state")
    lesson_type = player_read_model.get("lesson_type")

    allowed_actions = player_read_model.get("allowed_actions") or {}
    gating = player_read_model.get("gating") or {}
    error = player_read_model.get("error") or {}

    show_retry = bool(allowed_actions.get("can_retry"))
    show_completion_badge = completion_state == "completed"

    is_completed = completion_state == "completed" or player_state == "completed"

    if player_state == "error":
        screen = "error"
    elif lesson_state == "locked":
        screen = "locked"
    elif lesson_type == "video":
        screen = "video_player"
    elif lesson_type == "text":
        screen = "text_reader"
    elif lesson_type == "quiz":
        screen = "quiz_player"
    else:
        screen = "completed" if is_completed else "error"

    show_progress_bar = screen in {"video_player", "text_reader", "quiz_player", "completed"}

    headline = player_read_model.get("title") or "Leccion"
    description = None
    primary_cta = None
    secondary_cta = None

    if screen == "locked":
        headline = "Leccion bloqueada"
        description = gating.get("message") or "Esta leccion esta bloqueada"
        primary_cta = _cta("Volver al curso", "go_back_to_course")
    elif is_completed and screen in {"video_player", "text_reader", "quiz_player", "completed"}:
        description = "Leccion completada. Puedes continuar con la siguiente o revisar este contenido."
        primary_cta = _cta("Siguiente leccion", "go_to_next")
        secondary_cta = _cta("Volver al curso", "go_back_to_course")
    elif screen == "error":
        headline = "No pudimos cargar la leccion"
        description = error.get("message") or "Intenta de nuevo"
        if show_retry:
            primary_cta = _cta("Reintentar", "retry")
            secondary_cta = _cta("Volver al curso", "go_back_to_course")
        else:
            primary_cta = _cta("Volver al curso", "go_back_to_course")
    elif screen == "video_player":
        if allowed_actions.get("can_resume"):
            primary_cta = _cta("Reanudar", "resume")
        elif allowed_actions.get("can_play"):
            primary_cta = _cta("Reproducir", "play")
        elif allowed_actions.get("can_mark_complete"):
            primary_cta = _cta("Marcar como completada", "mark_complete")

        if allowed_actions.get("can_mark_complete") and (
            not primary_cta or primary_cta.get("action") != "mark_complete"
        ):
            secondary_cta = _cta("Marcar como completada", "mark_complete")
    elif screen == "text_reader":
        if allowed_actions.get("can_mark_complete"):
            primary_cta = _cta("Marcar como completada", "mark_complete")
    elif screen == "quiz_player":
        if allowed_actions.get("can_submit_quiz"):
            primary_cta = _cta("Enviar quiz", "submit_quiz")

    return {
        "screen": screen,
        "headline": headline,
        "description": description,
        "primary_cta": primary_cta,
        "secondary_cta": secondary_cta,
        "show_progress_bar": show_progress_bar,
        "show_completion_badge": show_completion_badge,
        "show_retry": show_retry,
    }
