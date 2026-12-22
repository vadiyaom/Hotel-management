from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_current_user, require_role
from app.models.booking import Booking
from app.models.user import User
from app.schemas.payment import (
    CreateOrderRequest,
    CreateOrderResponse,
    MockSimulateRequest,
    OfflinePaymentBody,
    PaymentVerifyResponse,
    VerifyPaymentRequest,
)
from app.services import booking_service, payment_service

router = APIRouter(prefix="/payments", tags=["Payments"])


def _get_authorized_booking(db: Session, booking_id: int, user: User) -> Booking:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise AppException(404, "Booking not found.", "BOOKING_NOT_FOUND")
    if user.role not in ("admin", "staff") and booking.user_id != user.id:
        raise AppException(403, "You do not have access to pay for this booking.", "FORBIDDEN")
    return booking


@router.post("/create-order", response_model=CreateOrderResponse)
def create_order_endpoint(
    payload: CreateOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = _get_authorized_booking(db, payload.booking_id, current_user)
    return payment_service.create_payment_order(db, booking, coupon_code=payload.coupon_code)


@router.post("/verify", response_model=PaymentVerifyResponse)
def verify_payment_endpoint(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = _get_authorized_booking(db, payload.booking_id, current_user)
    payment, invoice = payment_service.verify_and_settle_payment(
        db,
        booking=booking,
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
        payment_method=payload.payment_method,
        method_detail=payload.method_detail,
    )
    return PaymentVerifyResponse(
        status=payment.status,
        booking_status=booking.status,
        booking_id=booking.id,
        payment_id=payment.id,
        provider_payment_id=payment.payment_id or payment.order_id or "",
        payment_method=payment.method,
        method_detail=payment.method_detail,
        invoice_id=invoice.id if invoice else None,
        invoice_number=invoice.invoice_number if invoice else None,
        discount_amount=round(float(booking.discount_amount), 2),
        total_amount=round(float(invoice.grand_total if invoice else booking.total_amount), 2),
    )


@router.post("/mock-simulate", response_model=PaymentVerifyResponse)
def mock_simulate_endpoint(
    payload: MockSimulateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = _get_authorized_booking(db, payload.booking_id, current_user)
    payment, invoice = payment_service.simulate_mock_payment(
        db,
        booking=booking,
        coupon_code=payload.coupon_code,
        success=payload.success,
        payment_method=payload.payment_method,
        method_detail=payload.method_detail,
    )
    return PaymentVerifyResponse(
        status=payment.status,
        booking_status=booking.status,
        booking_id=booking.id,
        payment_id=payment.id,
        provider_payment_id=payment.payment_id or payment.order_id or "",
        payment_method=payment.method,
        method_detail=payment.method_detail,
        invoice_id=invoice.id if invoice else None,
        invoice_number=invoice.invoice_number if invoice else None,
        discount_amount=round(float(booking.discount_amount), 2),
        total_amount=round(float(invoice.grand_total if invoice else booking.total_amount), 2),
    )


# Compatibility alias used by frontend ManageBookingsPage
@router.post("/offline", response_model=PaymentVerifyResponse)
def offline_payment_endpoint(
    payload: OfflinePaymentBody,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking:
        raise AppException(404, "Booking not found.", "BOOKING_NOT_FOUND")
    payment, invoice = booking_service.record_cash_payment(
        db,
        booking,
        method=payload.method,
        reference=payload.reference,
        method_detail=payload.method_detail,
    )
    return PaymentVerifyResponse(
        status=payment.status,
        booking_status=booking.status,
        booking_id=booking.id,
        payment_id=payment.id,
        provider_payment_id=payment.payment_id or payment.order_id or "",
        payment_method=payment.method,
        method_detail=payment.method_detail,
        invoice_id=invoice.id,
        invoice_number=invoice.invoice_number,
        discount_amount=round(float(booking.discount_amount), 2),
        total_amount=round(float(invoice.grand_total), 2),
    )
