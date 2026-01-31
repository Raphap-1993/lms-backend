"""Schemas for learning effects."""

from typing import Any

from pydantic import BaseModel, ConfigDict


class LearningEffectResult(BaseModel):
    """Result of applying a learning event effect."""

    model_config = ConfigDict(from_attributes=True)

    applied: bool
    completion: dict[str, Any] | None = None
    progress_summary: dict[str, Any]
