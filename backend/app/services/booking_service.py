from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException
from app.models.booking import Booking
from app.models.coupon import Coupon
from app.models.invoice import Invoice
from app.models.payment import Payment
from app.models.room import Room
from app.services.coupon_service import compute_discount, validate_coupon_for_subtotal

ACTIVE_BOOKING_STATUSES = ("PENDING", "CONFIRMED", "CHECKED_IN")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def calculate_totals(
    price_per_night: float,
    nights: int,
    coupon: Optional[Coupon] = None,
    extra_charges: float = 0.0,
) -> dict:
    subtotal = round(float(price_per_night) * max(1, nights), 2)
    discount_amount = compute_discount(coupon, subtotal) if coupon else 0.0
    taxable = round(max(0.0, subtotal - discount_amount), 2)
    half_rate = (float(settings.TAX_RATE) / 100.0) / 2.0
    cgst = round(taxable * half_rate, 2)
    sgst = round(taxable * half_rate, 2)
    tax_amount = round(cgst + sgst, 2)
    extra = round(max(0.0, float(extra_charges or 0.0)), 2)
    total_amount = round(taxable + tax_amount + extra, 2)
    return {
        "subtotal": subtotal,
        "discount_amount": discount_amount,
        "cgst": cgst,
        "sgst": sgst,
        "tax_amount": tax_amount,
        "extra_charges": extra,
        "total_amount": total_amount,
    }


def generate_booking_ref(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"BK-{year}-"
    existing = db.query(Booking.booking_ref).filter(Booking.booking_ref.like(f"{prefix}%")).all()
    max_seq = 0
    for (ref,) in existing:
        try:
            max_seq = max(max_seq, int(str(ref).rsplit("-", 1)[-1]))
        except ValueError:
            continue
    return f"{prefix}{max_seq + 1:04d}"


def generate_invoice_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"INV-{year}-"
    existing = db.query(Invoice.invoice_number).filter(Invoice.invoice_number.like(f"{prefix}%")).all()
    max_seq = 0
    for (num,) in existing:
        try:
            max_seq = max(max_seq, int(str(num).rsplit("-", 1)[-1]))
        except ValueError:
            continue
    return f"{prefix}{max_seq + 1:04d}"


def has_overlap(
    db: Session,
    room_id: int,
    check_in: date,
    check_out: date,
    exclude_booking_id: Optional[int] = None,
) -> bool:
    query = db.query(Booking.id).filter(
        Booking.room_id == room_id,
        Booking.status.in_(ACTIVE_BOOKING_STATUSES),
        Booking.check_in < check_out,
        Booking.check_out > check_in,
    )
    if exclude_booking_id is not None:
        query = query.filter(Booking.id != exclude_booking_id)
    return query.first() is not None


def create_booking(
    db: Session,
    *,
    user_id: int,
    room_id: int,
    check_in: date,
    check_out: date,
    guests_count: int,
    coupon_code: Optional[str] = None,
    special_requests: Optional[str] = None,
) -> Booking:
    if check_out <= check_in:
        raise AppException(400, "Check-out date must be after check-in date.", "INVALID_DATES")

    room_query = db.query(Room).filter(Room.id == room_id)
    if not settings.is_sqlite:
        room_query = room_query.with_for_update()
    room = room_query.first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")

    if room.room_type and guests_count > room.room_type.max_guests:
        raise AppException(
            400,
            f"Room accommodates up to {room.room_type.max_guests} guests.",
            "GUEST_LIMIT_EXCEEDED",
        )

    if has_overlap(db, room.id, check_in, check_out):
        raise AppException(
            409,
            "This room is already reserved for overlapping dates. Please choose different dates or another room.",
            "DOUBLE_BOOKING",
        )

    nights = (check_out - check_in).days
    raw_subtotal = round(float(room.price_per_night) * nights, 2)

    coupon = None
    if coupon_code:
        coupon, _, _ = validate_coupon_for_subtotal(db, coupon_code, raw_subtotal, raise_on_error=True)

    totals = calculate_totals(room.price_per_night, nights, coupon=coupon)
    booking = Booking(
        booking_ref=generate_booking_ref(db),
        user_id=user_id,
        room_id=room.id,
        check_in=check_in,
        check_out=check_out,
        guests_count=guests_count,
        status="PENDING",
        coupon_id=coupon.id if coupon else None,
        price_per_night_snapshot=round(float(room.price_per_night), 2),
        subtotal=totals["subtotal"],
        discount_amount=totals["discount_amount"],
        cgst=totals["cgst"],
        sgst=totals["sgst"],
        tax_amount=totals["tax_amount"],
        extra_charges=0.0,
        total_amount=totals["total_amount"],
        special_requests=special_requests,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


def apply_coupon_to_booking(db: Session, booking: Booking, coupon_code: Optional[str]) -> Booking:
    if not coupon_code:
        return booking
    nights = max(1, (booking.check_out - booking.check_in).days)
    raw_subtotal = round(float(booking.price_per_night_snapshot) * nights, 2)
    coupon, _, _ = validate_coupon_for_subtotal(db, coupon_code, raw_subtotal, raise_on_error=True)
    totals = calculate_totals(
        booking.price_per_night_snapshot,
        nights,
        coupon=coupon,
        extra_charges=booking.extra_charges,
    )
    booking.coupon_id = coupon.id
    booking.subtotal = totals["subtotal"]
    booking.discount_amount = totals["discount_amount"]
    booking.cgst = totals["cgst"]
    booking.sgst = totals["sgst"]
    booking.tax_amount = totals["tax_amount"]
    booking.total_amount = totals["total_amount"]
    db.flush()
    return booking


def settle_booking_payment(db: Session, booking: Booking, payment: Payment) -> Invoice:
    # Idempotency: return existing invoice if already settled
    existing_invoice = db.query(Invoice).filter(Invoice.booking_id == booking.id).first()
    if payment.status == "PAID" and existing_invoice:
        return existing_invoice

    payment.status = "PAID"
    payment.paid_at = utcnow()
    if booking.status == "PENDING":
        booking.status = "CONFIRMED"

    if booking.coupon_id and not existing_invoice:
        coupon = db.query(Coupon).filter(Coupon.id == booking.coupon_id).first()
        if coupon:
            coupon.used_count = int(coupon.used_count or 0) + 1

    if existing_invoice:
        existing_invoice.payment_id = payment.id
        existing_invoice.status = "PAID"
        existing_invoice.subtotal = booking.subtotal
        existing_invoice.discount_amount = booking.discount_amount
        existing_invoice.cgst = booking.cgst
        existing_invoice.sgst = booking.sgst
        existing_invoice.extra_charges = booking.extra_charges
        existing_invoice.grand_total = booking.total_amount
        invoice = existing_invoice
    else:
        invoice = Invoice(
            invoice_number=generate_invoice_number(db),
            booking_id=booking.id,
            payment_id=payment.id,
            issue_date=utcnow(),
            subtotal=booking.subtotal,
            discount_amount=booking.discount_amount,
            cgst=booking.cgst,
            sgst=booking.sgst,
            extra_charges=booking.extra_charges,
            grand_total=booking.total_amount,
            status="PAID",
        )
        db.add(invoice)

    db.commit()
    db.refresh(invoice)
    db.refresh(booking)
    db.refresh(payment)
    return invoice


def record_cash_payment(
    db: Session,
    booking: Booking,
    method: str = "CASH",
    reference: Optional[str] = None,
    method_detail: Optional[str] = None,
) -> tuple[Payment, Invoice]:
    if booking.status == "CANCELLED":
        raise AppException(400, "Cannot record payment for a cancelled booking.", "INVALID_STATE")
    norm_method = (method or "CASH").strip().upper()
    detail = method_detail or (
        "Cash at Reception"
        if norm_method == "CASH"
        else ("Card POS Machine" if norm_method == "CARD_POS" else norm_method.replace("_", " ").title())
    )
    payment = Payment(
        booking_id=booking.id,
        provider="cash",
        method=norm_method,
        method_detail=detail,
        order_id=f"offline_{booking.id}_{int(utcnow().timestamp())}",
        payment_id=reference or f"{norm_method}-{booking.booking_ref}",
        amount=round(float(booking.total_amount), 2),
        currency="INR",
        status="PENDING",
    )
    db.add(payment)
    db.flush()
    invoice = settle_booking_payment(db, booking, payment)
    return payment, invoice


def cancel_booking(db: Session, booking: Booking) -> Booking:
    if booking.status not in ("PENDING", "CONFIRMED"):
        raise AppException(
            400,
            f"Cannot cancel a booking in '{booking.status}' status.",
            "INVALID_STATE",
        )
    booking.status = "CANCELLED"
    db.commit()
    db.refresh(booking)
    return booking


def check_in_booking(db: Session, booking: Booking) -> Booking:
    if booking.status != "CONFIRMED":
        raise AppException(
            400,
            "Only CONFIRMED bookings can be checked in.",
            "INVALID_STATE",
        )
    room = db.query(Room).filter(Room.id == booking.room_id).first()
    if room and room.status == "OCCUPIED":
        raise AppException(409, f"Room {room.room_number} is currently occupied.", "ROOM_OCCUPIED")

    booking.status = "CHECKED_IN"
    booking.checked_in_at = utcnow()
    if room:
        room.status = "OCCUPIED"
    db.commit()
    db.refresh(booking)
    return booking


def check_out_booking(
    db: Session,
    booking: Booking,
    extra_charges: float = 0.0,
) -> Booking:
    if booking.status != "CHECKED_IN":
        raise AppException(
            400,
            "Only CHECKED_IN bookings can be checked out.",
            "INVALID_STATE",
        )
    extra = round(max(0.0, float(extra_charges or 0.0)), 2)
    booking.extra_charges = extra
    taxable = round(max(0.0, float(booking.subtotal) - float(booking.discount_amount)), 2)
    booking.total_amount = round(taxable + float(booking.cgst) + float(booking.sgst) + extra, 2)
    booking.status = "CHECKED_OUT"
    booking.checked_out_at = utcnow()

    room = db.query(Room).filter(Room.id == booking.room_id).first()
    if room:
        room.status = "CLEANING"

    invoice = db.query(Invoice).filter(Invoice.booking_id == booking.id).first()
    if invoice:
        invoice.extra_charges = extra
        invoice.grand_total = booking.total_amount
    else:
        invoice = Invoice(
            invoice_number=generate_invoice_number(db),
            booking_id=booking.id,
            issue_date=utcnow(),
            subtotal=booking.subtotal,
            discount_amount=booking.discount_amount,
            cgst=booking.cgst,
            sgst=booking.sgst,
            extra_charges=extra,
            grand_total=booking.total_amount,
            status="PENDING",
        )
        db.add(invoice)

    db.commit()
    db.refresh(booking)
    return booking
