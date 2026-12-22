from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.user import User
from app.repositories.analytics_repo import get_dashboard_analytics

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/dashboard")
def get_dashboard(
    days: int = Query(30, ge=7, le=90),
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    return get_dashboard_analytics(db, days=days)


@router.get("/overview")
def get_overview(
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    data = get_dashboard_analytics(db, days=30)
    return {
        "occupancy_rate": data["occupancy_rate"],
        "occupied_rooms": data["occupied_rooms"],
        "total_rooms": data["total_rooms"],
        "todays_check_ins": data["todays_check_ins"],
        "todays_check_outs": data["todays_check_outs"],
        "monthly_revenue": data["monthly_revenue"],
        "open_support_tickets": data["open_support_tickets"],
    }


@router.get("/trends")
def get_trends(
    days: int = Query(30, ge=7, le=90),
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    data = get_dashboard_analytics(db, days=days)
    return {
        "revenue_trend": data["revenue_trend"],
        "occupancy_by_type": data["occupancy_by_type"],
    }
