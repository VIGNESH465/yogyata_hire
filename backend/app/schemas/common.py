"""Common reusable API response schemas."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class MessageResponse(BaseModel):
    """Simple confirmation message response payload."""

    model_config = ConfigDict(frozen=True)

    message: str
