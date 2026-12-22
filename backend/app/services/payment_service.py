import hashlib
import hmac
import time
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException
from app.models.booking import Booking
from app.models.invoice import Invoice
from app.models.payment import Payment
from app.services.booking_service import apply_coupon_to_booking, settle_booking_payment


def sign_hmac_sha256(order_id: str, payment_id: str, secret: str) -> str:
    payload = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def verify_hmac_signature(
    order_id: str,
    payment_id: str,
    signature: str,
    secret: str,
) -> bool:
    expected = sign_hmac_sha256(order_id, payment_id, secret)
    return hmac.compare_digest(expected, signature or "")


def _format_default_method_detail(method: str) -> str:
    labels = {
        "UPI_QR": "UPI QR Code",
        "UPI_ID": "UPI ID",
        "CARD": "Credit/Debit Card",
        "NETBANKING": "NetBanking",
        "WALLET": "Digital Wallet",
        "CASH": "Cash at Reception",
        "ONLINE_MOCK": "Mock Online Payment",
        "ONLINE_RAZORPAY": "Razorpay Checkout",
        "ONLINE_STRIPE": "Stripe Checkout",
    }
    return labels.get(method, method.replace("_", " ").title())


def create_payment_order(
    db: Session,
    booking: Booking,
    coupon_code: Optional[str] = None,
) -> dict:
    if booking.status != "PENDING":
        raise AppException(
            400,
            f"Cannot create payment order for booking in '{booking.status}' status.",
            "INVALID_STATE",
        )

    if coupon_code:
        apply_coupon_to_booking(db, booking, coupon_code)

    amount = round(float(booking.total_amount), 2)
    amount_paise = int(round(amount * 100))

    if settings.MOCK_PAYMENTS:
        ts_ms = int(time.time() * 1000)
        order_id = f"mock_order_{booking.id}_{ts_ms}"
        mock_payment_id = f"mock_pay_{booking.id}_{ts_ms}"
        mock_signature = sign_hmac_sha256(order_id, mock_payment_id, settings.SECRET_KEY)

        payment = Payment(
            booking_id=booking.id,
            provider="mock",
            method="ONLINE_MOCK",
            order_id=order_id,
            amount=amount,
            currency="INR",
            status="PENDING",
        )
        db.add(payment)
        db.commit()
        return {
            "mock": True,
            "mock_mode": True,
            "provider": "mock",
            "order_id": order_id,
            "razorpay_order_id": order_id,
            "amount": amount,
            "amount_paise": amount_paise,
            "discount_amount": round(float(booking.discount_amount), 2),
            "currency": "INR",
            "booking_ref": booking.booking_ref,
            "hotel_name": settings.HOTEL_NAME,
            "mock_payment_id": mock_payment_id,
            "mock_signature": mock_signature,
        }

    if settings.PAYMENT_PROVIDER == "stripe":
        if not settings.STRIPE_SECRET_KEY:
            raise AppException(500, "Stripe secret key is not configured.", "PAYMENT_CONFIG_ERROR")
        import stripe

        stripe.api_key = settings.STRIPE_SECRET_KEY
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            mode="payment",
            line_items=[
                {
                    "price_data": {
                        "currency": "inr",
                        "unit_amount": amount_paise,
                        "product_data": {
                            "name": f"{settings.HOTEL_NAME} - Booking {booking.booking_ref}",
                        },
                    },
                    "quantity": 1,
                }
            ],
            success_url=f"{settings.cors_origins_list[0]}/guest/payment-result?status=success&booking_id={booking.id}",
            cancel_url=f"{settings.cors_origins_list[0]}/guest/payment-result?status=failed&booking_id={booking.id}",
        )
        payment = Payment(
            booking_id=booking.id,
            provider="stripe",
            method="ONLINE_STRIPE",
            order_id=session.id,
            amount=amount,
            currency="INR",
            status="PENDING",
        )
        db.add(payment)
        db.commit()
        return {
            "mock": False,
            "mock_mode": False,
            "provider": "stripe",
            "order_id": session.id,
            "razorpay_order_id": session.id,
            "checkout_url": session.url,
            "amount": amount,
            "amount_paise": amount_paise,
            "discount_amount": round(float(booking.discount_amount), 2),
            "currency": "INR",
            "booking_ref": booking.booking_ref,
            "hotel_name": settings.HOTEL_NAME,
        }

    # Live Razorpay order creation
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise AppException(500, "Razorpay credentials are not configured.", "PAYMENT_CONFIG_ERROR")

    import razorpay

    rzp_client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
    rzp_order = rzp_client.order.create(
        {
            "amount": amount_paise,
            "currency": "INR",
            "receipt": booking.booking_ref,
            "notes": {"booking_id": str(booking.id)},
        }
    )
    order_id = rzp_order["id"]
    payment = Payment(
        booking_id=booking.id,
        provider="razorpay",
        method="ONLINE_RAZORPAY",
        order_id=order_id,
        amount=amount,
        currency="INR",
        status="PENDING",
    )
    db.add(payment)
    db.commit()
    return {
        "mock": False,
        "mock_mode": False,
        "provider": "razorpay",
        "order_id": order_id,
        "razorpay_order_id": order_id,
        "razorpay_key_id": settings.RAZORPAY_KEY_ID,
        "amount": amount,
        "amount_paise": amount_paise,
        "discount_amount": round(float(booking.discount_amount), 2),
        "currency": "INR",
        "booking_ref": booking.booking_ref,
        "hotel_name": settings.HOTEL_NAME,
    }


def verify_and_settle_payment(
    db: Session,
    *,
    booking: Booking,
    order_id: str,
    payment_id: str,
    signature: str,
    payment_method: Optional[str] = None,
    method_detail: Optional[str] = None,
) -> tuple[Payment, Invoice]:
    payment_query = db.query(Payment).filter(
        Payment.booking_id == booking.id,
        Payment.order_id == order_id,
    )
    if not settings.is_sqlite:
        payment_query = payment_query.with_for_update()
    payment = payment_query.first()
    if not payment:
        raise AppException(404, "Payment order not found for this booking.", "PAYMENT_NOT_FOUND")

    secret = settings.SECRET_KEY if (settings.MOCK_PAYMENTS or payment.provider == "mock") else settings.RAZORPAY_KEY_SECRET
    if not secret:
        raise AppException(500, "Payment verification secret is missing.", "PAYMENT_CONFIG_ERROR")

    if not verify_hmac_signature(order_id, payment_id, signature, secret):
        payment.status = "FAILED"
        db.commit()
        raise AppException(400, "Payment signature verification failed.", "INVALID_SIGNATURE")

    payment.payment_id = payment_id
    payment.signature = signature
    if payment_method:
        payment.method = payment_method
    payment.method_detail = method_detail or _format_default_method_detail(payment.method)
    invoice = settle_booking_payment(db, booking, payment)
    return payment, invoice


def simulate_mock_payment(
    db: Session,
    *,
    booking: Booking,
    coupon_code: Optional[str] = None,
    success: bool = True,
    payment_method: Optional[str] = None,
    method_detail: Optional[str] = None,
) -> tuple[Payment, Optional[Invoice]]:
    if not settings.MOCK_PAYMENTS:
        raise AppException(403, "Mock payments are disabled.", "MOCK_DISABLED")
    order = create_payment_order(db, booking, coupon_code=coupon_code)
    order_id = order["order_id"]
    if not success:
        payment = db.query(Payment).filter(Payment.order_id == order_id).first()
        if payment:
            payment.status = "FAILED"
            if payment_method:
                payment.method = payment_method
            payment.method_detail = method_detail or _format_default_method_detail(payment.method)
            db.commit()
            db.refresh(payment)
        raise AppException(402, "Simulated payment failure.", "PAYMENT_FAILED")

    payment, invoice = verify_and_settle_payment(
        db,
        booking=booking,
        order_id=order_id,
        payment_id=order["mock_payment_id"],
        signature=order["mock_signature"],
        payment_method=payment_method,
        method_detail=method_detail,
    )
    return payment, invoice
