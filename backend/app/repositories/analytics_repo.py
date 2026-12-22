from datetime import date, timedelta
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.invoice import Invoice
from app.models.review import Review
from app.models.room import Room, RoomType
from app.models.support_ticket import SupportTicket


def get_room_rating_map(db: Session) -> Dict[int, tuple[float, int]]:
    rows = (
        db.query(Review.room_id, func.avg(Review.rating), func.count(Review.id))
        .filter(Review.is_approved.is_(True))
        .group_by(Review.room_id)
        .all()
    )
    return {int(room_id): (float(avg or 0.0), int(cnt or 0)) for room_id, avg, cnt in rows}


def get_dashboard_analytics(db: Session, days: int = 30) -> Dict[str, Any]:
    today = date.today()
    month_start = today.replace(day=1)

    total_rooms = db.query(func.count(Room.id)).scalar() or 0
    occupied_rooms = (
        db.query(func.count(Room.id)).filter(Room.status == "OCCUPIED").scalar() or 0
    )
    occupancy_rate = round((occupied_rooms / total_rooms) * 100.0, 1) if total_rooms > 0 else 0.0

    todays_check_ins = (
        db.query(func.count(Booking.id))
        .filter(
            Booking.check_in == today,
            Booking.status.in_(["CONFIRMED", "CHECKED_IN"]),
        )
        .scalar()
        or 0
    )
    todays_check_outs = (
        db.query(func.count(Booking.id))
        .filter(
            Booking.check_out == today,
            Booking.status.in_(["CHECKED_IN", "CHECKED_OUT"]),
        )
        .scalar()
        or 0
    )

    paid_invoices = (
        db.query(Invoice)
        .filter(Invoice.status == "PAID")
        .all()
    )
    monthly_revenue = round(
        sum(
            float(inv.grand_total)
            for inv in paid_invoices
            if inv.issue_date and inv.issue_date.date() >= month_start
        ),
        2,
    )

    open_tickets = (
        db.query(func.count(SupportTicket.id))
        .filter(SupportTicket.status == "OPEN")
        .scalar()
        or 0
    )

    # Zero-filled daily revenue trend for the last `days` days
    safe_days = max(7, min(days, 90))
    daily_totals: Dict[date, float] = {}
    for offset in range(safe_days - 1, -1, -1):
        d = today - timedelta(days=offset)
        daily_totals[d] = 0.0

    for inv in paid_invoices:
        if inv.issue_date:
            inv_day = inv.issue_date.date()
            if inv_day in daily_totals:
                daily_totals[inv_day] = round(daily_totals[inv_day] + float(inv.grand_total), 2)

    revenue_trend: List[Dict[str, Any]] = [
        {"date": d.strftime("%b %d"), "revenue": amount}
        for d, amount in daily_totals.items()
    ]

    # Occupancy by room type
    room_types = db.query(RoomType).options(joinedload(RoomType.rooms)).all()
    occupancy_by_type: List[Dict[str, Any]] = []
    for rt in room_types:
        rt_total = len(rt.rooms)
        rt_occupied = sum(1 for r in rt.rooms if r.status == "OCCUPIED")
        pct = round((rt_occupied / rt_total) * 100.0, 1) if rt_total > 0 else 0.0
        occupancy_by_type.append(
            {
                "room_type": rt.name,
                "occupied": rt_occupied,
                "total": rt_total,
                "occupancy_rate": pct,
            }
        )

    return {
        "occupancy_rate": occupancy_rate,
        "occupied_rooms": occupied_rooms,
        "total_rooms": total_rooms,
        "todays_check_ins": todays_check_ins,
        "todays_check_outs": todays_check_outs,
        "monthly_revenue": monthly_revenue,
        "open_support_tickets": open_tickets,
        "revenue_trend": revenue_trend,
        "occupancy_by_type": occupancy_by_type,
    }
