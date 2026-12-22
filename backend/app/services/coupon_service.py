from datetime import date

from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.coupon import Coupon


def compute_discount(coupon: Coupon | None, subtotal: float) -> float:
    if not coupon or subtotal <= 0:
        return 0.0
    dtype = (coupon.discount_type or "PERCENT").upper()
    val = float(coupon.discount_value or 0.0)
    if dtype == "PERCENT":
        discount = (subtotal * val) / 100.0
        if coupon.max_discount is not None and float(coupon.max_discount) > 0:
            discount = min(discount, float(coupon.max_discount))
    else:
        discount = val
    return round(min(subtotal, max(0.0, discount)), 2)


def validate_coupon_for_subtotal(
    db: Session,
    code: str,
    subtotal: float,
    raise_on_error: bool = True,
) -> tuple[Coupon | None, float, str | None]:
    normalized = (code or "").strip().upper()
    if not normalized:
        if raise_on_error:
            raise AppException(400, "Promo code cannot be empty.", "INVALID_COUPON")
        return None, 0.0, "Promo code cannot be empty."

    coupon = db.query(Coupon).filter(Coupon.code == normalized).first()
    if not coupon:
        msg = f"Promo code '{normalized}' not found."
        if raise_on_error:
            raise AppException(404, msg, "COUPON_NOT_FOUND")
        return None, 0.0, msg

    if not coupon.is_active:
        msg = f"Promo code '{normalized}' is inactive."
        if raise_on_error:
            raise AppException(400, msg, "COUPON_INACTIVE")
        return None, 0.0, msg

    if coupon.valid_until and coupon.valid_until < date.today():
        msg = f"Promo code '{normalized}' has expired."
        if raise_on_error:
            raise AppException(400, msg, "COUPON_EXPIRED")
        return None, 0.0, msg

    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        msg = f"Promo code '{normalized}' has reached its usage limit."
        if raise_on_error:
            raise AppException(400, msg, "COUPON_LIMIT_REACHED")
        return None, 0.0, msg

    if subtotal < float(coupon.min_amount or 0.0):
        msg = f"Minimum booking subtotal of Rs. {float(coupon.min_amount):.2f} is required for '{normalized}'."
        if raise_on_error:
            raise AppException(400, msg, "COUPON_MIN_AMOUNT")
        return None, 0.0, msg

    discount = compute_discount(coupon, subtotal)
    return coupon, discount, None
