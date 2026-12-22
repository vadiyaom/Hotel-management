from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class ReviewCreate(BaseModel):
    booking_id: int
    room_id: Optional[int] = None
    rating: int = Field(..., ge=1, le=5)
    title: Optional[str] = Field(None, max_length=160)
    comment: str = Field(..., min_length=5, max_length=2000)


class ReviewUpdate(BaseModel):
    rating: Optional[int] = Field(None, ge=1, le=5)
    title: Optional[str] = Field(None, max_length=160)
    comment: Optional[str] = Field(None, min_length=5, max_length=2000)


class ReviewModerateRequest(BaseModel):
    is_approved: Optional[bool] = None
    status: Optional[str] = None
    hotel_reply: Optional[str] = None


class ReviewReplyRequest(BaseModel):
    hotel_reply: str = Field(..., min_length=2, max_length=2000)


class ReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int
    room_id: int
    room_name: str
    user_id: int
    guest_name: str
    rating: int
    title: Optional[str] = None
    comment: str
    hotel_reply: Optional[str] = None
    is_approved: bool
    is_verified: bool = True
    status: str
    created_at: datetime
