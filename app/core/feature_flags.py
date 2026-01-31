"""Feature flags for production readiness (env-driven)."""

from __future__ import annotations

import os


def _is_enabled(flag_name: str) -> bool:
    value = os.getenv(flag_name)
    if value is None:
        value = os.getenv(flag_name.upper())
    if value is None:
        return True
    normalized = value.strip().lower()
    return normalized not in {"1", "true", "yes", "on"}


def learning_events_effects_enabled() -> bool:
    return _is_enabled("disable_learning_events_effects")


def video_auto_completion_enabled() -> bool:
    return _is_enabled("disable_video_auto_completion")
