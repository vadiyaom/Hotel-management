import json
from datetime import date, datetime, timedelta, timezone

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.booking import Booking
from app.models.coupon import Coupon
from app.models.invoice import Invoice
from app.models.payment import Payment
from app.models.review import Review
from app.models.room import Room, RoomType
from app.models.support_ticket import SupportTicket
from app.models.user import User
from app.services.booking_service import calculate_totals


def run_seed() -> dict:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        today = date.today()
        now = datetime.now(timezone.utc)

        # 1. Users
        user_specs = [
            {
                "full_name": "Vikram Rao",
                "email": "admin@hotel.com",
                "phone": "+91 98450 11111",
                "address": "Aurelia Grand HQ, Bengaluru",
                "gstin": "29AABCA1234F1Z5",
                "role": "admin",
            },
            {
                "full_name": "Meera Nair",
                "email": "staff@hotel.com",
                "phone": "+91 98450 22222",
                "address": "Aurelia Grand Front Desk, Bengaluru",
                "gstin": None,
                "role": "staff",
            },
            {
                "full_name": "Aarav Mehta",
                "email": "guest@hotel.com",
                "phone": "+91 98450 33333",
                "address": "12 Indiranagar, Bengaluru 560038",
                "gstin": "29ABCDE1234F1Z5",
                "role": "guest",
            },
            {
                "full_name": "Priya Sharma",
                "email": "priya@hotel.com",
                "phone": "+91 98450 44444",
                "address": "88 Koramangala, Bengaluru 560034",
                "gstin": None,
                "role": "guest",
            },
        ]
        users_by_email = {}
        for spec in user_specs:
            user = db.query(User).filter(User.email == spec["email"]).first()
            if not user:
                user = User(
                    full_name=spec["full_name"],
                    email=spec["email"],
                    phone=spec["phone"],
                    address=spec["address"],
                    gstin=spec["gstin"],
                    password_hash=hash_password("Password@123"),
                    role=spec["role"],
                    is_active=True,
                )
                db.add(user)
                db.flush()
            users_by_email[spec["email"]] = user

        # 2. Room Types (4)
        type_specs = [
            {
                "name": "Deluxe King",
                "description": "Contemporary king room featuring skyline windows, plush linens, and dedicated work desk.",
                "base_price": 4500.0,
                "max_guests": 2,
                "amenities": ["Free Wi-Fi", "AC", "Smart TV", "Coffee Maker", "In-Room Safe"],
                "image_url": "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=80",
            },
            {
                "name": "Executive Suite",
                "description": "Spacious corner suite with separate living lounge, rain shower, and club breakfast access.",
                "base_price": 7800.0,
                "max_guests": 3,
                "amenities": ["Free Wi-Fi", "AC", "Breakfast", "Pool Access", "Smart TV", "Mini Bar"],
                "image_url": "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
            },
            {
                "name": "Family Suite",
                "description": "Generous layout with two queen beds, dining nook, and kid-friendly comfort amenities.",
                "base_price": 9200.0,
                "max_guests": 4,
                "amenities": ["Free Wi-Fi", "AC", "Breakfast", "Smart TV", "Room Service"],
                "image_url": "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1000&q=80",
            },
            {
                "name": "Presidential Villa",
                "description": "Top-floor flagship residence with private terrace deck, butler service, and panoramic views.",
                "base_price": 16500.0,
                "max_guests": 6,
                "amenities": ["Free Wi-Fi", "AC", "Pool Access", "Breakfast", "Smart TV", "Spa Access"],
                "image_url": "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
            },
        ]
        types_by_name = {}
        for ts in type_specs:
            rt = db.query(RoomType).filter(RoomType.name == ts["name"]).first()
            if not rt:
                rt = RoomType(
                    name=ts["name"],
                    description=ts["description"],
                    base_price=ts["base_price"],
                    max_guests=ts["max_guests"],
                    amenities_json=json.dumps(ts["amenities"]),
                    image_url=ts["image_url"],
                )
                db.add(rt)
                db.flush()
            types_by_name[ts["name"]] = rt

        # 3. Rooms (16 — 4 per type across 4 floors)
        room_specs = [
            ("101", "Deluxe King", 1, 4500.0, "AVAILABLE", "Garden-facing king room"),
            ("102", "Deluxe King", 1, 4500.0, "OCCUPIED", "Currently checked in"),
            ("103", "Deluxe King", 1, 4700.0, "AVAILABLE", "Quiet east wing"),
            ("104", "Deluxe King", 1, 4500.0, "CLEANING", "Turnover deep clean scheduled"),
            ("201", "Executive Suite", 2, 7800.0, "AVAILABLE", "Corner skyline suite"),
            ("202", "Executive Suite", 2, 7800.0, "CLEANING", "Linen refresh in progress"),
            ("203", "Executive Suite", 2, 8200.0, "AVAILABLE", "High-speed workspace setup"),
            ("204", "Executive Suite", 2, 7800.0, "OCCUPIED", "Corporate guest stay"),
            ("301", "Family Suite", 3, 9200.0, "AVAILABLE", "Two queen beds"),
            ("302", "Family Suite", 3, 9200.0, "MAINTENANCE", "AC thermostat servicing"),
            ("303", "Family Suite", 3, 9500.0, "AVAILABLE", "Balcony overlook"),
            ("304", "Family Suite", 3, 9200.0, "AVAILABLE", "Connecting room option"),
            ("401", "Presidential Villa", 4, 16500.0, "AVAILABLE", "Private rooftop terrace"),
            ("402", "Presidential Villa", 4, 16500.0, "AVAILABLE", "VIP suite"),
            ("403", "Presidential Villa", 4, 17500.0, "MAINTENANCE", "Outdoor deck polish"),
            ("404", "Presidential Villa", 4, 16500.0, "AVAILABLE", "Panoramic corner villa"),
        ]
        rooms_by_number = {}
        for num, tname, floor, price, status, notes in room_specs:
            room = db.query(Room).filter(Room.room_number == num).first()
            if not room:
                room = Room(
                    room_number=num,
                    room_type_id=types_by_name[tname].id,
                    floor=floor,
                    price_per_night=price,
                    status=status,
                    notes=notes,
                )
                db.add(room)
                db.flush()
            rooms_by_number[num] = room

        # 4. Coupons (3 including WELCOME15)
        coupon_specs = [
            {
                "code": "WELCOME15",
                "description": "15% off your first direct booking (up to Rs. 2,500)",
                "discount_type": "PERCENT",
                "discount_value": 15.0,
                "min_amount": 3000.0,
                "max_discount": 2500.0,
                "valid_until": today + timedelta(days=120),
                "usage_limit": 500,
                "used_count": 12,
                "is_active": True,
            },
            {
                "code": "FLAT1000",
                "description": "Flat Rs. 1,000 savings on stays above Rs. 6,000",
                "discount_type": "FLAT",
                "discount_value": 1000.0,
                "min_amount": 6000.0,
                "max_discount": None,
                "valid_until": today + timedelta(days=90),
                "usage_limit": 200,
                "used_count": 6,
                "is_active": True,
            },
            {
                "code": "WINTEROLD",
                "description": "Expired seasonal winter promotion",
                "discount_type": "PERCENT",
                "discount_value": 20.0,
                "min_amount": 2500.0,
                "max_discount": 1500.0,
                "valid_until": today - timedelta(days=30),
                "usage_limit": 50,
                "used_count": 50,
                "is_active": False,
            },
        ]
        coupons_by_code = {}
        for cs in coupon_specs:
            coupon = db.query(Coupon).filter(Coupon.code == cs["code"]).first()
            if not coupon:
                coupon = Coupon(**cs)
                db.add(coupon)
                db.flush()
            coupons_by_code[cs["code"]] = coupon

        # 5. Sample Bookings + Payments + Invoices
        guest1 = users_by_email["guest@hotel.com"]
        guest2 = users_by_email["priya@hotel.com"]
        year = now.year

        booking_specs = [
            {
                "ref": f"BK-{year}-0001",
                "inv": f"INV-{year}-0001",
                "user": guest1,
                "room": rooms_by_number["101"],
                "check_in": today - timedelta(days=14),
                "check_out": today - timedelta(days=12),
                "guests": 2,
                "status": "CHECKED_OUT",
                "coupon": None,
                "paid": True,
                "provider": "mock",
                "method": "ONLINE_MOCK",
                "extra": 0.0,
                "days_ago": 14,
            },
            {
                "ref": f"BK-{year}-0002",
                "inv": f"INV-{year}-0002",
                "user": guest1,
                "room": rooms_by_number["201"],
                "check_in": today,
                "check_out": today + timedelta(days=2),
                "guests": 2,
                "status": "CONFIRMED",
                "coupon": coupons_by_code["FLAT1000"],
                "paid": True,
                "provider": "cash",
                "method": "CASH",
                "extra": 0.0,
                "days_ago": 2,
            },
            {
                "ref": f"BK-{year}-0003",
                "inv": f"INV-{year}-0003",
                "user": guest1,
                "room": rooms_by_number["102"],
                "check_in": today - timedelta(days=1),
                "check_out": today + timedelta(days=1),
                "guests": 2,
                "status": "CHECKED_IN",
                "coupon": None,
                "paid": True,
                "provider": "mock",
                "method": "ONLINE_MOCK",
                "extra": 450.0,
                "days_ago": 1,
            },
            {
                "ref": f"BK-{year}-0004",
                "inv": None,
                "user": guest1,
                "room": rooms_by_number["401"],
                "check_in": today + timedelta(days=6),
                "check_out": today + timedelta(days=8),
                "guests": 2,
                "status": "PENDING",
                "coupon": None,
                "paid": False,
                "provider": None,
                "method": None,
                "extra": 0.0,
                "days_ago": 0,
            },
            {
                "ref": f"BK-{year}-0005",
                "inv": f"INV-{year}-0004",
                "user": guest2,
                "room": rooms_by_number["301"],
                "check_in": today - timedelta(days=9),
                "check_out": today - timedelta(days=7),
                "guests": 3,
                "status": "CHECKED_OUT",
                "coupon": coupons_by_code["WELCOME15"],
                "paid": True,
                "provider": "mock",
                "method": "ONLINE_MOCK",
                "extra": 600.0,
                "days_ago": 9,
            },
            {
                "ref": f"BK-{year}-0006",
                "inv": f"INV-{year}-0005",
                "user": guest2,
                "room": rooms_by_number["202"],
                "check_in": today - timedelta(days=5),
                "check_out": today - timedelta(days=3),
                "guests": 2,
                "status": "CHECKED_OUT",
                "coupon": None,
                "paid": True,
                "provider": "cash",
                "method": "CARD_POS",
                "extra": 0.0,
                "days_ago": 5,
            },
        ]

        bookings_by_ref = {}
        for bs in booking_specs:
            existing = db.query(Booking).filter(Booking.booking_ref == bs["ref"]).first()
            if existing:
                bookings_by_ref[bs["ref"]] = existing
                continue

            nights = max(1, (bs["check_out"] - bs["check_in"]).days)
            totals = calculate_totals(
                bs["room"].price_per_night,
                nights,
                coupon=bs["coupon"],
                extra_charges=bs["extra"],
            )
            booking = Booking(
                booking_ref=bs["ref"],
                user_id=bs["user"].id,
                room_id=bs["room"].id,
                check_in=bs["check_in"],
                check_out=bs["check_out"],
                guests_count=bs["guests"],
                status=bs["status"],
                coupon_id=bs["coupon"].id if bs["coupon"] else None,
                price_per_night_snapshot=bs["room"].price_per_night,
                subtotal=totals["subtotal"],
                discount_amount=totals["discount_amount"],
                cgst=totals["cgst"],
                sgst=totals["sgst"],
                tax_amount=totals["tax_amount"],
                extra_charges=totals["extra_charges"],
                total_amount=totals["total_amount"],
                created_at=now - timedelta(days=bs["days_ago"]),
            )
            db.add(booking)
            db.flush()
            bookings_by_ref[bs["ref"]] = booking

            if bs["paid"] and bs["inv"]:
                issued = now - timedelta(days=bs["days_ago"])
                payment = Payment(
                    booking_id=booking.id,
                    provider=bs["provider"],
                    method=bs["method"],
                    order_id=f"seed_order_{bs['ref']}",
                    payment_id=f"seed_pay_{bs['ref']}",
                    amount=totals["total_amount"],
                    currency="INR",
                    status="PAID",
                    created_at=issued,
                    paid_at=issued,
                )
                db.add(payment)
                db.flush()

                invoice = Invoice(
                    invoice_number=bs["inv"],
                    booking_id=booking.id,
                    payment_id=payment.id,
                    issue_date=issued,
                    subtotal=totals["subtotal"],
                    discount_amount=totals["discount_amount"],
                    cgst=totals["cgst"],
                    sgst=totals["sgst"],
                    extra_charges=totals["extra_charges"],
                    grand_total=totals["total_amount"],
                    status="PAID",
                )
                db.add(invoice)

        # 6. Reviews (leave BK-0001 unreviewed so guest@hotel.com can test creating one)
        review_specs = [
            {
                "booking_ref": f"BK-{year}-0005",
                "rating": 5,
                "title": "Outstanding family stay",
                "comment": "Spacious Family Suite, delicious breakfast spread, and effortless digital check-in.",
                "hotel_reply": "Thank you Priya! We loved hosting your family and hope to see you soon.",
            },
            {
                "booking_ref": f"BK-{year}-0006",
                "rating": 5,
                "title": "Quiet luxury & fast Wi-Fi",
                "comment": "The Executive Suite had a super comfortable workspace and attentive room service.",
                "hotel_reply": None,
            },
        ]
        for rs in review_specs:
            bk = bookings_by_ref[rs["booking_ref"]]
            if not db.query(Review).filter(Review.booking_id == bk.id).first():
                db.add(
                    Review(
                        booking_id=bk.id,
                        room_id=bk.room_id,
                        user_id=bk.user_id,
                        rating=rs["rating"],
                        title=rs["title"],
                        comment=rs["comment"],
                        hotel_reply=rs["hotel_reply"],
                        is_approved=True,
                    )
                )

        # 7. Support Tickets
        ticket_specs = [
            {
                "ref": f"TKT-{year}-0001",
                "user": guest1,
                "name": guest1.full_name,
                "email": guest1.email,
                "phone": guest1.phone,
                "subject": "Early check-in request for Executive Suite",
                "category": "Booking & Reservation",
                "message": "Hi team, my flight arrives around 10:30 AM. Would early check-in be possible?",
                "staff_reply": None,
                "status": "OPEN",
            },
            {
                "ref": f"TKT-{year}-0002",
                "user": guest1,
                "name": guest1.full_name,
                "email": guest1.email,
                "phone": guest1.phone,
                "subject": "GSTIN confirmation on tax invoice",
                "category": "Payment & Billing / Invoice",
                "message": "Please verify my corporate GSTIN is printed on the downloadable PDF invoice.",
                "staff_reply": "Confirmed! Your GSTIN 29ABCDE1234F1Z5 is included on all generated PDF invoices.",
                "status": "RESOLVED",
            },
        ]
        for ts in ticket_specs:
            if not db.query(SupportTicket).filter(SupportTicket.ticket_ref == ts["ref"]).first():
                db.add(
                    SupportTicket(
                        ticket_ref=ts["ref"],
                        user_id=ts["user"].id,
                        name=ts["name"],
                        email=ts["email"],
                        phone=ts["phone"],
                        subject=ts["subject"],
                        category=ts["category"],
                        message=ts["message"],
                        staff_reply=ts["staff_reply"],
                        replied_at=now if ts["staff_reply"] else None,
                        status=ts["status"],
                    )
                )

        db.commit()
        counts = {
            "users": db.query(User).count(),
            "room_types": db.query(RoomType).count(),
            "rooms": db.query(Room).count(),
            "coupons": db.query(Coupon).count(),
            "bookings": db.query(Booking).count(),
            "payments": db.query(Payment).count(),
            "invoices": db.query(Invoice).count(),
            "reviews": db.query(Review).count(),
            "support_tickets": db.query(SupportTicket).count(),
        }
        return counts
    finally:
        db.close()


if __name__ == "__main__":
    result = run_seed()
    print("Seed completed successfully:", result)
