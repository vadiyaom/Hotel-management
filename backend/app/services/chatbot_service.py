import logging
from datetime import date
from typing import List, Optional

from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.booking import Booking
from app.models.chat import ChatMessage
from app.models.coupon import Coupon
from app.models.room import Room, RoomType
from app.models.user import User
from app.schemas.chat import SuggestedAction

logger = logging.getLogger(__name__)


def _gather_live_context(db: Session, user: Optional[User]) -> dict:
    today = date.today()
    room_types = db.query(RoomType).options(joinedload(RoomType.rooms)).order_by(RoomType.base_price.asc()).all()
    room_summaries = []
    for rt in room_types:
        total = len(rt.rooms)
        available = sum(1 for r in rt.rooms if r.status == "AVAILABLE")
        room_summaries.append(
            {
                "name": rt.name,
                "base_price": round(float(rt.base_price), 2),
                "max_guests": rt.max_guests,
                "total": total,
                "available": available,
            }
        )

    coupons = (
        db.query(Coupon)
        .filter(
            Coupon.is_active.is_(True),
            or_(Coupon.valid_until.is_(None), Coupon.valid_until >= today),
        )
        .order_by(Coupon.discount_value.desc())
        .all()
    )
    coupon_summaries = []
    for c in coupons:
        disc = (
            f"{c.discount_value:g}% off"
            + (f" (up to Rs. {c.max_discount:,.0f})" if c.max_discount else "")
            if str(c.discount_type).upper() == "PERCENT"
            else f"Rs. {c.discount_value:,.0f} flat off"
        )
        coupon_summaries.append(
            {
                "code": c.code,
                "discount": disc,
                "min_amount": round(float(c.min_amount or 0), 2),
                "description": c.description or "",
            }
        )

    user_bookings = []
    if user:
        bks = (
            db.query(Booking)
            .options(joinedload(Booking.room).joinedload(Room.room_type), joinedload(Booking.invoice))
            .filter(Booking.user_id == user.id)
            .order_by(Booking.created_at.desc())
            .limit(5)
            .all()
        )
        for b in bks:
            room_label = (
                f"{b.room.room_type.name} #{b.room.room_number}"
                if (b.room and b.room.room_type)
                else f"Room #{b.room_id}"
            )
            user_bookings.append(
                {
                    "ref": b.booking_ref,
                    "room": room_label,
                    "check_in": str(b.check_in),
                    "check_out": str(b.check_out),
                    "status": b.status,
                    "total": round(float(b.total_amount), 2),
                    "invoice_number": b.invoice.invoice_number if b.invoice else None,
                }
            )

    return {
        "rooms": room_summaries,
        "coupons": coupon_summaries,
        "bookings": user_bookings,
    }


def _build_system_instruction(ctx: dict, user: Optional[User]) -> str:
    rooms_lines = "\n".join(
        f"- {r['name']}: Rs. {r['base_price']:,.0f}/night, up to {r['max_guests']} guests "
        f"({r['available']} of {r['total']} currently available)"
        for r in ctx["rooms"]
    ) or "- No room data currently available."

    coupons_lines = "\n".join(
        f"- {c['code']}: {c['discount']}, min subtotal Rs. {c['min_amount']:,.0f}"
        for c in ctx["coupons"]
    ) or "- No active promo codes right now."

    if user:
        if ctx["bookings"]:
            booking_lines = "\n".join(
                f"- {b['ref']}: {b['room']}, {b['check_in']} to {b['check_out']}, "
                f"status={b['status']}, total=Rs. {b['total']:,.2f}"
                + (f", invoice={b['invoice_number']}" if b["invoice_number"] else "")
                for b in ctx["bookings"]
            )
        else:
            booking_lines = "- This guest currently has no bookings."
        guest_section = f"Logged-in Guest: {user.full_name} ({user.role})\nRecent Bookings:\n{booking_lines}"
    else:
        guest_section = "Visitor is not signed in. Invite them to log in to view personal bookings or invoices."

    half_tax = float(settings.TAX_RATE) / 2.0
    return (
        f"You are the friendly AI Concierge for {settings.HOTEL_NAME}.\n"
        "Answer concisely (2-5 short sentences or brief bullets), accurately, and strictly using the live hotel facts below. "
        "Never invent discounts, policies, or other guests' data.\n\n"
        f"Hotel Info:\n"
        f"- Address: {settings.HOTEL_ADDRESS}\n"
        f"- Phone: {settings.HOTEL_PHONE} | Email: {settings.HOTEL_EMAIL}\n"
        f"- GSTIN: {settings.HOTEL_GSTIN}\n"
        f"- Check-In: 2:00 PM | Check-Out: 11:00 AM\n"
        f"- Tax Policy: {settings.TAX_RATE:g}% GST split equally into CGST {half_tax:g}% + SGST {half_tax:g}% applied on (subtotal - discount).\n"
        f"- Payments: UPI QR/ID, Cards, NetBanking, Wallets, and Pay at Hotel. Verified payments generate instant downloadable PDF GST invoices.\n\n"
        f"Live Room Inventory:\n{rooms_lines}\n\n"
        f"Active Promo Codes:\n{coupons_lines}\n\n"
        f"{guest_section}"
    )


def _suggest_actions(message: str, user: Optional[User]) -> List[SuggestedAction]:
    text = (message or "").lower()
    actions: List[SuggestedAction] = []

    if any(k in text for k in ("room", "price", "rate", "suite", "available", "stay", "book")):
        actions.append(SuggestedAction(label="Browse Rooms", path="/rooms"))
    if any(k in text for k in ("coupon", "promo", "offer", "discount", "code", "deal")):
        actions.append(SuggestedAction(label="View Offers", path="/offers"))
    if any(k in text for k in ("booking", "reservation", "invoice", "pdf", "receipt", "bill", "cancel", "pay")):
        if user:
            actions.append(SuggestedAction(label="My Bookings", path="/guest/my-bookings"))
        else:
            actions.append(SuggestedAction(label="Sign In", path="/login"))
    if any(k in text for k in ("contact", "support", "help", "phone", "address", "email", "ticket")):
        actions.append(SuggestedAction(label="Contact Support", path="/contact"))

    if not actions:
        actions = [
            SuggestedAction(label="Browse Rooms", path="/rooms"),
            SuggestedAction(label="View Offers", path="/offers"),
        ]
        if user:
            actions.append(SuggestedAction(label="My Bookings", path="/guest/my-bookings"))
    return actions[:3]


def _fallback_reply(message: str, ctx: dict, user: Optional[User]) -> str:
    text = (message or "").lower()

    if any(k in text for k in ("coupon", "promo", "offer", "discount", "code", "deal")):
        if not ctx["coupons"]:
            return "There are no active promo codes right now. Please check our Offers page soon!"
        lines = [f"• {c['code']} — {c['discount']} (min subtotal Rs. {c['min_amount']:,.0f})" for c in ctx["coupons"]]
        return "Here are our active promo codes you can apply at checkout:\n" + "\n".join(lines)

    if any(k in text for k in ("booking", "reservation", "my stay", "cancel", "invoice", "pdf", "receipt")):
        if not user:
            return "Please sign in to view your bookings, check payment status, or download GST PDF invoices."
        if not ctx["bookings"]:
            return f"Hi {user.full_name}, you don't have any bookings yet. Browse our available rooms to reserve your stay!"
        lines = [
            f"• {b['ref']} ({b['room']}): {b['check_in']} → {b['check_out']} — {b['status']} · Rs. {b['total']:,.2f}"
            + (f" [{b['invoice_number']}]" if b["invoice_number"] else "")
            for b in ctx["bookings"]
        ]
        return "Here are your recent bookings (PDF invoices are downloadable on My Bookings):\n" + "\n".join(lines)

    if any(k in text for k in ("check-in", "check in", "check-out", "check out", "gst", "tax", "policy", "payment", "pay")):
        half_tax = float(settings.TAX_RATE) / 2.0
        return (
            f"Check-in starts at 2:00 PM and check-out is 11:00 AM. "
            f"We charge {settings.TAX_RATE:g}% GST (CGST {half_tax:g}% + SGST {half_tax:g}%) on the discounted subtotal, "
            "and accept UPI QR/ID, Cards, NetBanking, Wallets, or Pay at Hotel."
        )

    if any(k in text for k in ("contact", "phone", "address", "email", "location", "support", "help")):
        return (
            f"You can reach {settings.HOTEL_NAME} at {settings.HOTEL_PHONE} or {settings.HOTEL_EMAIL}. "
            f"Address: {settings.HOTEL_ADDRESS}. You can also submit a ticket on our Contact & Support page."
        )

    if any(k in text for k in ("room", "price", "rate", "suite", "available", "tariff", "stay", "book")):
        if not ctx["rooms"]:
            return "Our rooms catalog is being updated. Please visit the Rooms page shortly!"
        lines = [
            f"• {r['name']}: Rs. {r['base_price']:,.0f}/night (max {r['max_guests']} guests, {r['available']} available now)"
            for r in ctx["rooms"]
        ]
        return "Here are our live room categories & rates:\n" + "\n".join(lines)

    offer_hint = f" Active promo code: {ctx['coupons'][0]['code']}." if ctx["coupons"] else ""
    return (
        f"Welcome to {settings.HOTEL_NAME}! I can help with live room availability & rates, "
        f"active promo codes, check-in/GST policies, contact details, or your bookings & PDF invoices.{offer_hint}"
    )


def generate_concierge_reply(
    db: Session,
    *,
    message: str,
    history: List[ChatMessage],
    user: Optional[User],
) -> tuple[str, str, List[SuggestedAction]]:
    ctx = _gather_live_context(db, user)
    actions = _suggest_actions(message, user)

    api_key = (settings.GEMINI_API_KEY or "").strip()
    if api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)
            system_instruction = _build_system_instruction(ctx, user)

            contents = []
            for item in history[-10:]:
                gemini_role = "model" if item.role == "assistant" else "user"
                contents.append(
                    types.Content(
                        role=gemini_role,
                        parts=[types.Part.from_text(text=item.content)],
                    )
                )
            contents.append(
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=message)],
                )
            )

            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL or "gemini-3.5-flash-lite",
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.4,
                    max_output_tokens=400,
                ),
            )
            text = (resp.text or "").strip()
            if text:
                return text, "gemini", actions
        except Exception as exc:
            logger.warning("Gemini API call failed — using live DB fallback: %s", exc)

    return _fallback_reply(message, ctx, user), "fallback", actions
