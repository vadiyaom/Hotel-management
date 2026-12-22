from datetime import date
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import require_role
from app.models.coupon import Coupon
from app.models.user import User
from app.repositories.serializers import serialize_coupon
from app.schemas.coupon import (
    CouponCreate,
    CouponResponse,
    CouponUpdate,
    CouponValidateRequest,
    CouponValidateResponse,
)
from app.services.coupon_service import validate_coupon_for_subtotal

router = APIRouter(prefix="/coupons", tags=["Coupons"])


def _list_active(db: Session) -> List[Coupon]:
    today = date.today()
    return (
        db.query(Coupon)
        .filter(
            Coupon.is_active.is_(True),
            or_(Coupon.valid_until.is_(None), Coupon.valid_until >= today),
        )
        .order_by(Coupon.created_at.desc())
        .all()
    )


@router.get("/public", response_model=List[CouponResponse])
@router.get("/active", response_model=List[CouponResponse])
def list_public_coupons(db: Session = Depends(get_db)):
    return [serialize_coupon(c) for c in _list_active(db)]


@router.post("/validate", response_model=CouponValidateResponse)
def validate_coupon_endpoint(
    payload: CouponValidateRequest,
    db: Session = Depends(get_db),
):
    coupon, discount, _ = validate_coupon_for_subtotal(
        db,
        code=payload.code,
        subtotal=payload.subtotal,
        raise_on_error=True,
    )
    return CouponValidateResponse(
        valid=True,
        message=f"Coupon {coupon.code} applied successfully.",
        discount_amount=discount,
        coupon=serialize_coupon(coupon),
    )


@router.get("", response_model=List[CouponResponse])
@router.get("/", response_model=List[CouponResponse], include_in_schema=False)
def list_all_coupons(
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    coupons = db.query(Coupon).order_by(Coupon.created_at.desc()).all()
    return [serialize_coupon(c) for c in coupons]


@router.post("", response_model=CouponResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=CouponResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_coupon(
    payload: CouponCreate,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == code).first():
        raise AppException(409, f"Coupon '{code}' already exists.", "COUPON_EXISTS")
    min_amt = payload.min_amount if payload.min_amount is not None else (payload.min_booking_amount or 0.0)
    desc = payload.description if payload.description is not None else payload.title

    coupon = Coupon(
        code=code,
        description=desc,
        discount_type=payload.discount_type,
        discount_value=payload.discount_value,
        min_amount=min_amt,
        max_discount=payload.max_discount,
        valid_until=payload.valid_until,
        usage_limit=payload.usage_limit,
        used_count=0,
        is_active=payload.is_active,
    )
    db.add(coupon)
    db.commit()
    db.refresh(coupon)
    return serialize_coupon(coupon)


@router.patch("/{coupon_id}", response_model=CouponResponse)
def update_coupon(
    coupon_id: int,
    payload: CouponUpdate,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise AppException(404, "Coupon not found.", "COUPON_NOT_FOUND")

    if payload.code is not None:
        new_code = payload.code.strip().upper()
        clash = db.query(Coupon).filter(Coupon.code == new_code, Coupon.id != coupon.id).first()
        if clash:
            raise AppException(409, f"Coupon '{new_code}' already exists.", "COUPON_EXISTS")
        coupon.code = new_code
    if payload.description is not None or payload.title is not None:
        coupon.description = payload.description if payload.description is not None else payload.title
    if payload.discount_type is not None:
        u = payload.discount_type.strip().upper()
        coupon.discount_type = "PERCENT" if "PERCENT" in u else "FLAT"
    if payload.discount_value is not None:
        coupon.discount_value = payload.discount_value
    if payload.min_amount is not None or payload.min_booking_amount is not None:
        coupon.min_amount = payload.min_amount if payload.min_amount is not None else payload.min_booking_amount
    if payload.max_discount is not None:
        coupon.max_discount = payload.max_discount
    if payload.valid_until is not None:
        coupon.valid_until = payload.valid_until
    if payload.usage_limit is not None:
        coupon.usage_limit = payload.usage_limit
    if payload.is_active is not None:
        coupon.is_active = payload.is_active

    db.commit()
    db.refresh(coupon)
    return serialize_coupon(coupon)


@router.delete("/{coupon_id}")
def delete_coupon(
    coupon_id: int,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise AppException(404, "Coupon not found.", "COUPON_NOT_FOUND")
    db.delete(coupon)
    db.commit()
    return {"deleted": True, "id": coupon_id}
