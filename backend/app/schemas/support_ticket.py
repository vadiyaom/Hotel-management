from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class SupportTicketCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=30)
    subject: str = Field(..., min_length=3, max_length=200)
    category: str = Field(default="General", max_length=100)
    message: str = Field(..., min_length=10, max_length=4000)


class SupportTicketUpdate(BaseModel):
    status: Optional[str] = None
    staff_reply: Optional[str] = None


class SupportTicketReply(BaseModel):
    reply: str = Field(..., min_length=2, max_length=4000)


class SupportTicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_ref: str
    ticket_number: str
    user_id: Optional[int] = None
    name: str
    email: str
    phone: Optional[str] = None
    subject: str
    category: str
    message: str
    staff_reply: Optional[str] = None
    replied_at: Optional[datetime] = None
    status: str
    created_at: datetime
