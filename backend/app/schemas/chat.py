from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_token: Optional[str] = Field(None, max_length=80)


class SuggestedAction(BaseModel):
    label: str
    path: str


class ChatMessageResponse(BaseModel):
    session_token: str
    reply: str
    provider: str = "fallback"  # gemini | fallback
    suggested_actions: List[SuggestedAction] = []
    created_at: datetime


class ChatMessageItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int
    role: str
    content: str
    created_at: datetime


class ChatSessionSummary(BaseModel):
    id: int
    session_token: str
    user_id: Optional[int] = None
    user_name: str
    user_email: Optional[str] = None
    message_count: int
    last_message_preview: str = ""
    created_at: datetime
    updated_at: datetime
