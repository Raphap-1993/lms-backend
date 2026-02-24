"""Pydantic schemas for lesson player read model."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

LessonType = Literal["video", "text", "quiz"]
LessonState = Literal["locked", "unlocked", "completed"]
PlayerState = Literal["ready", "blocked", "completed", "error", "loading"]
CompletionState = Literal["not_started", "in_progress", "completed"]
GatingReason = Literal[
    "previous_incomplete",
    "enrollment_inactive",
    "not_enrolled",
    "lesson_not_ready",
    "unknown",
]
PlayerUIScreen = Literal[
    "video_player",
    "text_reader",
    "quiz_player",
    "locked",
    "completed",
    "error",
]
PlayerCTAAction = Literal[
    "play",
    "resume",
    "mark_complete",
    "submit_quiz",
    "retry",
    "go_to_next",
    "go_back_to_course",
]


class LessonPlayerGatingRead(BaseModel):
    """Gating metadata for lesson player."""

    is_locked: bool
    reason: GatingReason | None = None
    message: str | None = None


class LessonPlayerActionsRead(BaseModel):
    """Allowed actions for the player UI."""

    can_play: bool
    can_resume: bool
    can_mark_complete: bool
    can_submit_quiz: bool
    can_seek: bool
    can_retry: bool


class LessonPlayerNextHintRead(BaseModel):
    """Navigation hint for the next lesson."""

    lesson_id: uuid.UUID
    title: str
    is_locked: bool


class LessonPlayerTimestampsRead(BaseModel):
    """Timestamps for player caching and UI."""

    updated_at: datetime | None


class LessonPlayerErrorRead(BaseModel):
    """Error payload for player UI."""

    code: str
    message: str
    retryable: bool


class VideoPlaybackUrlsRead(BaseModel):
    """Playback URLs for Cloudflare Stream."""

    hls_url: str
    dash_url: str | None = None


class VideoResumeRead(BaseModel):
    """Resume playback metadata."""

    enabled: bool
    start_position_seconds: int


class VideoCompletionTriggerRead(BaseModel):
    """Completion trigger metadata for video lessons."""

    type: Literal["percent", "end"]
    threshold_percent: int | None = None


class VideoPlaybackRead(BaseModel):
    """Video playback contract for Cloudflare Stream."""

    provider: Literal["cloudflare_stream"]
    stream_id: str
    playback: VideoPlaybackUrlsRead
    poster_url: str
    download_url: str | None = None
    download_label: str | None = None
    autoplay_allowed: bool
    resume: VideoResumeRead
    completion_trigger: VideoCompletionTriggerRead
    drm: dict[str, Any] | None = None
    analytics: dict[str, Any] | None = None


class LessonPlayerTextRead(BaseModel):
    """Text lesson payload."""

    body: str


class LessonPlayerQuizQuestionRead(BaseModel):
    """Quiz question payload (without answers)."""

    id: uuid.UUID
    type: Literal["multiple_choice"]
    question: str
    options: list[str]
    allow_multiple: bool | None = None


class LessonPlayerQuizRead(BaseModel):
    """Quiz lesson payload."""

    passing_score: int
    questions: list[LessonPlayerQuizQuestionRead]
    time_limit_seconds: int | None = None


class PlayerUIActionRead(BaseModel):
    """CTA payload for lesson player UI."""

    label: str
    action: PlayerCTAAction


class PlayerUIStateRead(BaseModel):
    """Frontend-ready UI state mapping."""

    screen: PlayerUIScreen
    headline: str
    description: str | None = None
    primary_cta: PlayerUIActionRead | None = None
    secondary_cta: PlayerUIActionRead | None = None
    show_progress_bar: bool
    show_completion_badge: bool
    show_retry: bool


class LessonPlayerRead(BaseModel):
    """Lesson player response."""

    model_config = ConfigDict(from_attributes=True)

    contract_version: Literal["v1"] = "v1"
    lesson_id: uuid.UUID
    course_id: uuid.UUID
    section_id: uuid.UUID
    title: str
    lesson_type: LessonType
    duration_seconds: int | None = None
    lesson_state: LessonState
    player_state: PlayerState
    completion_state: CompletionState
    progress_percent: int
    gating: LessonPlayerGatingRead
    allowed_actions: LessonPlayerActionsRead
    next_hint: LessonPlayerNextHintRead | None = None
    timestamps: LessonPlayerTimestampsRead
    video: VideoPlaybackRead | None = None
    text: LessonPlayerTextRead | None = None
    quiz: LessonPlayerQuizRead | None = None
    error: LessonPlayerErrorRead | None = None
    ui_state: PlayerUIStateRead
