from datetime import date
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CouponBase(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)
    description: Optional[str] = None
    title: Optional[str] = None
    discount_type: str = Field(default="PERCENT")  # PERCENT | FLAT
    discount_value: float = Field(..., gt=0)
    min_amount: Optional[float] = Field(None, ge=0)
    min_booking_amount: Optional[float] = Field(None, ge=0)
    max_discount: Optional[float] = Field(None, ge=0)
    valid_until: Optional[date] = None
    usage_limit: Optional[int] = Field(None, ge=1)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("discount_type")
    @classmethod
    def norm_type(cls, v: str) -> str:
        u = v.strip().upper()
        if "PERCENT" in u:
            return "PERCENT"
        if u in {"FLAT", "FIXED"}:
            return "FLAT"
        raise ValueError("discount_type must be PERCENT or FLAT")


class CouponCreate(CouponBase):
    pass


class CouponUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=2, max_length=40)
    description: Optional[str] = None
    title: Optional[str] = None
    discount_type: Optional[str] = None
    discount_value: Optional[float] = Field(None, gt=0)
    min_amount: Optional[float] = Field(None, ge=0)
    min_booking_amount: Optional[float] = Field(None, ge=0)
    max_discount: Optional[float] = Field(None, ge=0)
    valid_until: Optional[date] = None
    usage_limit: Optional[int] = Field(None, ge=1)
    is_active: Optional[bool] = None


class CouponValidateRequest(BaseModel):
    code: str
    subtotal: float = Field(..., ge=0)
    nights: Optional[int] = Field(None, ge=1)


class CouponResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    title: Optional[str] = None
    description: Optional[str] = None
    discount_type: str
    discount_value: float
    min_amount: float
    min_booking_amount: float
    max_discount: Optional[float] = None
    valid_until: Optional[date] = None
    usage_limit: Optional[int] = None
    used_count: int
    times_used: int
    is_active: bool


class CouponValidateResponse(BaseModel):
    valid: bool
    message: Optional[str] = None
    discount_amount: float = 0.0
    coupon: Optional[CouponResponse] = None
