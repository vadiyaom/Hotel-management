from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import require_role
from app.models.room import Room
from app.models.user import User
from app.repositories.analytics_repo import get_room_rating_map
from app.repositories.serializers import serialize_room
from app.schemas.room import RoomResponse, RoomStatusUpdate

router = APIRouter(prefix="/housekeeping", tags=["Housekeeping"])

VALID_ROOM_STATUSES = {"AVAILABLE", "OCCUPIED", "CLEANING", "MAINTENANCE"}


@router.get("/rooms", response_model=List[RoomResponse])
def list_housekeeping_rooms(
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    rooms = db.query(Room).options(joinedload(Room.room_type)).order_by(Room.room_number.asc()).all()
    ratings = get_room_rating_map(db)
    return [serialize_room(r, *ratings.get(r.id, (0.0, 0))) for r in rooms]


@router.get("/tasks")
def list_housekeeping_tasks(
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    rooms = (
        db.query(Room)
        .filter(Room.status.in_(["CLEANING", "MAINTENANCE"]))
        .order_by(Room.room_number.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "room_id": r.id,
            "room_number": r.room_number,
            "title": (
                r.notes
                or ("Turnover cleaning required" if r.status == "CLEANING" else "Maintenance inspection required")
            ),
            "status": "PENDING" if r.status == "CLEANING" else "IN_PROGRESS",
        }
        for r in rooms
    ]


@router.patch("/rooms/{room_id}/status", response_model=RoomResponse)
def update_housekeeping_room_status(
    room_id: int,
    payload: RoomStatusUpdate,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    room = db.query(Room).options(joinedload(Room.room_type)).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")
    st = payload.status.strip().upper()
    if st not in VALID_ROOM_STATUSES:
        raise AppException(400, f"Invalid room status: {st}", "INVALID_STATUS")
    room.status = st
    db.commit()
    db.refresh(room)
    avg_r, cnt_r = get_room_rating_map(db).get(room.id, (0.0, 0))
    return serialize_room(room, avg_rating=avg_r, review_count=cnt_r)
