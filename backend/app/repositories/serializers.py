import json
from typing import Any, Dict, List

from app.models.booking import Booking
from app.models.coupon import Coupon
from app.models.invoice import Invoice
from app.models.review import Review
from app.models.room import Room, RoomType
from app.models.support_ticket import SupportTicket


def _parse_json_list(raw: str | None) -> List[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return [str(x) for x in parsed] if isinstance(parsed, list) else []
    except (ValueError, TypeError):
        return []


def parse_amenities(amenities_json: str | None) -> List[str]:
    return _parse_json_list(amenities_json)


def serialize_room_type(rt: RoomType) -> Dict[str, Any]:
    gallery = _parse_json_list(getattr(rt, "gallery_images_json", "[]"))
    return {
        "id": rt.id,
        "name": rt.name,
        "description": rt.description,
        "base_price": round(float(rt.base_price), 2),
        "base_price_per_night": round(float(rt.base_price), 2),
        "max_guests": rt.max_guests,
        "max_occupancy": rt.max_guests,
        "amenities": parse_amenities(rt.amenities_json),
        "image_url": rt.image_url,
        "gallery_images": gallery,
    }


def serialize_room(room: Room, avg_rating: float = 0.0, review_count: int = 0) -> Dict[str, Any]:
    rt = room.room_type
    rt_dict = serialize_room_type(rt)
    custom_url = room.image_url.strip() if room.image_url else None
    effective_url = custom_url or rt.image_url
    images: List[str] = []
    if effective_url:
        images.append(effective_url)
    for g in rt_dict["gallery_images"]:
        if g and g not in images:
            images.append(g)
    return {
        "id": room.id,
        "room_number": room.room_number,
        "room_type_id": room.room_type_id,
        "room_type_name": rt.name,
        "floor": room.floor,
        "price_per_night": round(float(room.price_per_night), 2),
        "status": room.status,
        "notes": room.notes,
        "max_guests": rt.max_guests,
        "max_occupancy": rt.max_guests,
        "amenities": rt_dict["amenities"],
        "image_url": effective_url,
        "custom_image_url": custom_url,
        "has_custom_photo": bool(custom_url),
        "images": images,
        "description": rt.description,
        "average_rating": round(float(avg_rating), 2),
        "review_count": int(review_count),
        "room_type": rt_dict,
    }


def serialize_booking(booking: Booking) -> Dict[str, Any]:
    room = booking.room
    rt = room.room_type if room else None
    user = booking.user
    inv = booking.invoice
    nights = max(1, (booking.check_out - booking.check_in).days)
    paid_payment = next((p for p in (booking.payments or []) if p.status == "PAID"), None)
    pay_status = "PAID" if paid_payment or (inv and inv.status == "PAID") else "PENDING"
    pay_method = paid_payment.method if paid_payment else None
    pay_detail = paid_payment.method_detail if paid_payment else None

    room_type_name = rt.name if rt else "Room"
    room_number = room.room_number if room else str(booking.room_id)

    return {
        "id": booking.id,
        "booking_ref": booking.booking_ref,
        "booking_reference": booking.booking_ref,
        "user_id": booking.user_id,
        "guest_id": booking.user_id,
        "room_id": booking.room_id,
        "room_number": room_number,
        "room_type_name": room_type_name,
        "room_title": f"{room_type_name} · Room {room_number}",
        "guest_name": user.full_name if user else "Guest",
        "guest_email": user.email if user else "",
        "guest": {
            "id": user.id if user else booking.user_id,
            "full_name": user.full_name if user else "Guest",
            "email": user.email if user else "",
            "phone": user.phone if user else None,
        },
        "check_in": booking.check_in,
        "check_out": booking.check_out,
        "nights": nights,
        "guests_count": booking.guests_count,
        "num_guests": booking.guests_count,
        "status": booking.status,
        "payment_status": pay_status,
        "payment_method": pay_method,
        "method_detail": pay_detail,
        "coupon_id": booking.coupon_id,
        "price_per_night_snapshot": round(float(booking.price_per_night_snapshot), 2),
        "subtotal": round(float(booking.subtotal), 2),
        "discount_amount": round(float(booking.discount_amount), 2),
        "cgst": round(float(booking.cgst), 2),
        "sgst": round(float(booking.sgst), 2),
        "tax_amount": round(float(booking.tax_amount), 2),
        "extra_charges": round(float(booking.extra_charges), 2),
        "total_amount": round(float(booking.total_amount), 2),
        "special_requests": booking.special_requests,
        "invoice_id": inv.id if inv else None,
        "invoice_number": inv.invoice_number if inv else None,
        "has_review": booking.review is not None,
        "created_at": booking.created_at,
    }


def serialize_invoice(inv: Invoice) -> Dict[str, Any]:
    booking = inv.booking
    user = booking.user if booking else None
    payment = inv.payment
    tax_total = round(float(inv.cgst) + float(inv.sgst), 2)
    return {
        "id": inv.id,
        "invoice_number": inv.invoice_number,
        "booking_id": inv.booking_id,
        "booking_reference": booking.booking_ref if booking else f"BK-{inv.booking_id}",
        "payment_id": inv.payment_id,
        "guest_name": user.full_name if user else "Guest",
        "guest_email": user.email if user else "",
        "payment_method": payment.method if payment else ("OFFLINE" if inv.status == "PAID" else "PENDING"),
        "method_detail": payment.method_detail if payment else None,
        "issue_date": inv.issue_date,
        "issued_at": inv.issue_date,
        "subtotal": round(float(inv.subtotal), 2),
        "discount_amount": round(float(inv.discount_amount), 2),
        "cgst": round(float(inv.cgst), 2),
        "sgst": round(float(inv.sgst), 2),
        "tax_amount": tax_total,
        "extra_charges": round(float(inv.extra_charges), 2),
        "grand_total": round(float(inv.grand_total), 2),
        "total_amount": round(float(inv.grand_total), 2),
        "status": inv.status,
    }


def serialize_coupon(c: Coupon) -> Dict[str, Any]:
    return {
        "id": c.id,
        "code": c.code,
        "title": c.description,
        "description": c.description,
        "discount_type": c.discount_type,
        "discount_value": round(float(c.discount_value), 2),
        "min_amount": round(float(c.min_amount), 2),
        "min_booking_amount": round(float(c.min_amount), 2),
        "max_discount": round(float(c.max_discount), 2) if c.max_discount is not None else None,
        "valid_until": c.valid_until,
        "usage_limit": c.usage_limit,
        "used_count": c.used_count,
        "times_used": c.used_count,
        "is_active": c.is_active,
    }


def serialize_review(rev: Review) -> Dict[str, Any]:
    room = rev.room
    rt_name = room.room_type.name if (room and room.room_type) else "Room"
    room_name = f"{rt_name} · Room {room.room_number}" if room else f"Room #{rev.room_id}"
    return {
        "id": rev.id,
        "booking_id": rev.booking_id,
        "room_id": rev.room_id,
        "room_name": room_name,
        "user_id": rev.user_id,
        "guest_name": rev.user.full_name if rev.user else "Verified Guest",
        "rating": rev.rating,
        "title": rev.title,
        "comment": rev.comment,
        "hotel_reply": rev.hotel_reply,
        "is_approved": rev.is_approved,
        "is_verified": True,
        "status": "APPROVED" if rev.is_approved else "HIDDEN",
        "created_at": rev.created_at,
    }


def serialize_ticket(t: SupportTicket) -> Dict[str, Any]:
    return {
        "id": t.id,
        "ticket_ref": t.ticket_ref,
        "ticket_number": t.ticket_ref,
        "user_id": t.user_id,
        "name": t.name,
        "email": t.email,
        "phone": t.phone,
        "subject": t.subject,
        "category": t.category,
        "message": t.message,
        "staff_reply": t.staff_reply,
        "replied_at": t.replied_at,
        "status": t.status,
        "created_at": t.created_at,
    }
