import re
from typing import Optional

from pydantic import BaseModel, Field, field_validator

ALLOWED_PAYMENT_METHODS = {
    "UPI_QR",
    "UPI_ID",
    "CARD",
    "NETBANKING",
    "WALLET",
    "CASH",
    "CARD_POS",
    "UPI_DESK",
    "ONLINE",
    "ONLINE_MOCK",
    "ONLINE_RAZORPAY",
    "ONLINE_STRIPE",
    "PAY_AT_HOTEL",
}

_RAW_PAN_PATTERN = re.compile(r"(?<!\d)(?:\d[\s\-]?){13,19}(?!\d)")


def sanitize_method_detail(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if _RAW_PAN_PATTERN.search(cleaned):
        raise ValueError(
            "Raw card numbers must not be submitted. Send only masked metadata (e.g., 'Visa •••• 4242')."
        )
    return cleaned[:120]


def normalize_payment_method(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    norm = value.strip().upper().replace(" ", "_")
    if norm not in ALLOWED_PAYMENT_METHODS:
        raise ValueError(f"Unsupported payment_method '{norm}'.")
    return norm


class CreateOrderRequest(BaseModel):
    booking_id: int
    coupon_code: Optional[str] = None


class CreateOrderResponse(BaseModel):
    mock: bool = False
    mock_mode: bool = False
    provider: str
    order_id: str
    razorpay_order_id: str
    razorpay_key_id: Optional[str] = None
    checkout_url: Optional[str] = None
    amount: float
    amount_paise: int
    discount_amount: float = 0.0
    currency: str = "INR"
    booking_ref: Optional[str] = None
    hotel_name: Optional[str] = None
    mock_payment_id: Optional[str] = None
    mock_signature: Optional[str] = None


class VerifyPaymentRequest(BaseModel):
    booking_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    payment_method: Optional[str] = None
    method_detail: Optional[str] = Field(None, max_length=120)

    @field_validator("payment_method")
    @classmethod
    def _val_method(cls, v: Optional[str]) -> Optional[str]:
        return normalize_payment_method(v)

    @field_validator("method_detail")
    @classmethod
    def _val_detail(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_method_detail(v)


class MockSimulateRequest(BaseModel):
    booking_id: int
    coupon_code: Optional[str] = None
    success: bool = True
    payment_method: Optional[str] = None
    method_detail: Optional[str] = Field(None, max_length=120)

    @field_validator("payment_method")
    @classmethod
    def _val_method(cls, v: Optional[str]) -> Optional[str]:
        return normalize_payment_method(v)

    @field_validator("method_detail")
    @classmethod
    def _val_detail(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_method_detail(v)


class PaymentVerifyResponse(BaseModel):
    status: str
    booking_status: str
    booking_id: int
    payment_id: int
    provider_payment_id: str
    payment_method: Optional[str] = None
    method_detail: Optional[str] = None
    invoice_id: Optional[int] = None
    invoice_number: Optional[str] = None
    discount_amount: float = 0.0
    total_amount: float = 0.0


class OfflinePaymentBody(BaseModel):
    booking_id: int
    method: str = Field(default="CASH")
    method_detail: Optional[str] = Field(None, max_length=120)
    reference: Optional[str] = None

    @field_validator("method_detail")
    @classmethod
    def _val_detail(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_method_detail(v)
