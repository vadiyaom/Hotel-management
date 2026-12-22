from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


class BookingCreate(BaseModel):
    room_id: int
    check_in: date
    check_out: date
    guests_count: Optional[int] = Field(None, ge=1, le=20)
    num_guests: Optional[int] = Field(None, ge=1, le=20)
    coupon_code: Optional[str] = None
    special_requests: Optional[str] = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be after check_in")
        if self.guests_count is None and self.num_guests is None:
            self.guests_count = 1
        elif self.guests_count is None:
            self.guests_count = self.num_guests
        return self


class CheckOutRequest(BaseModel):
    extra_charges: float = Field(default=0.0, ge=0.0)
    notes: Optional[str] = None


class CashPaymentRequest(BaseModel):
    booking_id: Optional[int] = None
    method: str = Field(default="CASH")
    reference: Optional[str] = None


class BookingGuestInfo(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_ref: str
    booking_reference: str
    user_id: int
    guest_id: int
    room_id: int
    room_number: str
    room_type_name: str
    room_title: str
    guest_name: str
    guest_email: str
    guest: BookingGuestInfo
    check_in: date
    check_out: date
    nights: int
    guests_count: int
    num_guests: int
    status: str
    payment_status: str
    payment_method: Optional[str] = None
    method_detail: Optional[str] = None
    coupon_id: Optional[int] = None
    price_per_night_snapshot: float
    subtotal: float
    discount_amount: float
    cgst: float
    sgst: float
    tax_amount: float
    extra_charges: float
    total_amount: float
    special_requests: Optional[str] = None
    invoice_id: Optional[int] = None
    invoice_number: Optional[str] = None
    has_review: bool = False
    created_at: datetime
