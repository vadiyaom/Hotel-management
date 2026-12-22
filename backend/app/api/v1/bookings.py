from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_current_user, require_role
from app.models.booking import Booking
from app.models.room import Room
from app.models.user import User
from app.repositories.serializers import serialize_booking
from app.schemas.booking import (
    BookingCreate,
    BookingResponse,
    CashPaymentRequest,
    CheckOutRequest,
)
from app.services import booking_service

router = APIRouter(prefix="/bookings", tags=["Bookings"])


def _load_booking(db: Session, booking_id: int) -> Booking:
    booking = (
        db.query(Booking)
        .options(
            joinedload(Booking.room).joinedload(Room.room_type),
            joinedload(Booking.user),
            joinedload(Booking.invoice),
            joinedload(Booking.payments),
            joinedload(Booking.review),
        )
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise AppException(404, "Booking not found.", "BOOKING_NOT_FOUND")
    return booking


def _assert_booking_access(booking: Booking, user: User):
    if user.role in ("admin", "staff"):
        return
    if booking.user_id != user.id:
        raise AppException(403, "You do not have access to this booking.", "FORBIDDEN")


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=BookingResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_booking_endpoint(
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = booking_service.create_booking(
        db,
        user_id=current_user.id,
        room_id=payload.room_id,
        check_in=payload.check_in,
        check_out=payload.check_out,
        guests_count=payload.guests_count or 1,
        coupon_code=payload.coupon_code,
        special_requests=payload.special_requests,
    )
    return serialize_booking(_load_booking(db, booking.id))


@router.get("/my", response_model=List[BookingResponse])
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bookings = (
        db.query(Booking)
        .options(
            joinedload(Booking.room).joinedload(Room.room_type),
            joinedload(Booking.user),
            joinedload(Booking.invoice),
            joinedload(Booking.payments),
            joinedload(Booking.review),
        )
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.created_at.desc())
        .all()
    )
    return [serialize_booking(b) for b in bookings]


@router.get("", response_model=List[BookingResponse])
@router.get("/", response_model=List[BookingResponse], include_in_schema=False)
def list_bookings(
    mine: Optional[bool] = Query(None),
    booking_status: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Booking).options(
        joinedload(Booking.room).joinedload(Room.room_type),
        joinedload(Booking.user),
        joinedload(Booking.invoice),
        joinedload(Booking.payments),
        joinedload(Booking.review),
    )
    if mine or current_user.role not in ("admin", "staff"):
        query = query.filter(Booking.user_id == current_user.id)
    if booking_status:
        query = query.filter(Booking.status == booking_status.strip().upper())
    bookings = query.order_by(Booking.created_at.desc()).all()
    return [serialize_booking(b) for b in bookings]


@router.get("/{booking_id}", response_model=BookingResponse)
def get_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = _load_booking(db, booking_id)
    _assert_booking_access(booking, current_user)
    return serialize_booking(booking)


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking_endpoint(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = _load_booking(db, booking_id)
    _assert_booking_access(booking, current_user)
    booking_service.cancel_booking(db, booking)
    return serialize_booking(_load_booking(db, booking_id))


@router.post("/{booking_id}/check-in", response_model=BookingResponse)
def check_in_endpoint(
    booking_id: int,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    booking = _load_booking(db, booking_id)
    booking_service.check_in_booking(db, booking)
    return serialize_booking(_load_booking(db, booking_id))


@router.post("/{booking_id}/check-out", response_model=BookingResponse)
def check_out_endpoint(
    booking_id: int,
    payload: CheckOutRequest = CheckOutRequest(),
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    booking = _load_booking(db, booking_id)
    booking_service.check_out_booking(db, booking, extra_charges=payload.extra_charges)
    return serialize_booking(_load_booking(db, booking_id))


@router.post("/{booking_id}/record-cash-payment")
def record_cash_payment_endpoint(
    booking_id: int,
    payload: CashPaymentRequest = CashPaymentRequest(),
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    booking = _load_booking(db, booking_id)
    payment, invoice = booking_service.record_cash_payment(
        db,
        booking,
        method=payload.method,
        reference=payload.reference,
    )
    return {
        "status": payment.status,
        "booking_status": booking.status,
        "booking_id": booking.id,
        "payment_id": payment.id,
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number,
        "total_amount": round(float(invoice.grand_total), 2),
    }
