from datetime import date
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import ROOM_UPLOADS_DIR
from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import require_role
from app.models.booking import Booking
from app.models.room import Room, RoomType
from app.models.user import User
from app.repositories.analytics_repo import get_room_rating_map
from app.repositories.serializers import serialize_room, serialize_room_type
from app.schemas.room import (
    RoomCreate,
    RoomResponse,
    RoomStatusUpdate,
    RoomTypeResponse,
    RoomUpdate,
)

router = APIRouter(prefix="/rooms", tags=["Rooms"])

VALID_ROOM_STATUSES = {"AVAILABLE", "OCCUPIED", "CLEANING", "MAINTENANCE"}
MAX_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def _is_valid_image_bytes(data: bytes, expected_ext: str) -> bool:
    if expected_ext == ".jpg":
        return data.startswith(b"\xff\xd8\xff")
    if expected_ext == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if expected_ext == ".webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def _delete_local_photo(url: Optional[str]) -> None:
    if not url or not url.startswith("/uploads/rooms/"):
        return
    filename = url.removeprefix("/uploads/rooms/")
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return
    target = (ROOM_UPLOADS_DIR / filename).resolve()
    base_dir = ROOM_UPLOADS_DIR.resolve()
    if target.parent == base_dir and target.is_file():
        target.unlink(missing_ok=True)


def _validate_and_save_photo(photo: UploadFile) -> str:
    content_type = (photo.content_type or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise AppException(
            400,
            "Invalid image type. Only JPEG, PNG, and WebP images are allowed.",
            "INVALID_IMAGE_TYPE",
        )

    orig_ext = Path(photo.filename or "").suffix.lower()
    if orig_ext and orig_ext not in ALLOWED_EXTENSIONS:
        raise AppException(
            400,
            "Invalid file extension. Allowed: .jpg, .jpeg, .png, .webp.",
            "INVALID_IMAGE_EXT",
        )

    raw = photo.file.read(MAX_PHOTO_BYTES + 1)
    if len(raw) == 0:
        raise AppException(400, "Uploaded file is empty.", "EMPTY_FILE")
    if len(raw) > MAX_PHOTO_BYTES:
        raise AppException(
            413,
            "Image exceeds the maximum allowed size of 5 MB.",
            "FILE_TOO_LARGE",
        )

    ext = ALLOWED_IMAGE_TYPES[content_type]
    if not _is_valid_image_bytes(raw, ext):
        raise AppException(
            400,
            "File content does not match a valid JPEG, PNG, or WebP image.",
            "CORRUPT_OR_INVALID_IMAGE",
        )

    ROOM_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{ext}"
    dest = ROOM_UPLOADS_DIR / filename
    dest.write_bytes(raw)
    return f"/uploads/rooms/{filename}"


@router.get("/types", response_model=List[RoomTypeResponse])
def list_room_types(db: Session = Depends(get_db)):
    types = db.query(RoomType).order_by(RoomType.base_price.asc()).all()
    return [serialize_room_type(rt) for rt in types]


@router.post("/types/{type_id}/photo", response_model=RoomTypeResponse)
def upload_room_type_photo(
    type_id: int,
    file: UploadFile = File(...),
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    rt = db.query(RoomType).filter(RoomType.id == type_id).first()
    if not rt:
        raise AppException(404, "Room type not found.", "ROOM_TYPE_NOT_FOUND")
    new_url = _validate_and_save_photo(file)
    old_url = rt.image_url
    rt.image_url = new_url
    db.commit()
    db.refresh(rt)
    _delete_local_photo(old_url)
    return serialize_room_type(rt)


@router.get("", response_model=List[RoomResponse])
@router.get("/", response_model=List[RoomResponse], include_in_schema=False)
def list_rooms(
    check_in: Optional[date] = Query(None),
    check_out: Optional[date] = Query(None),
    room_type: Optional[str] = Query(None),
    room_type_id: Optional[int] = Query(None),
    min_price: Optional[float] = Query(None, ge=0),
    max_price: Optional[float] = Query(None, ge=0),
    guests: Optional[int] = Query(None, ge=1),
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    room_status: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(Room).options(joinedload(Room.room_type))

    if room_type_id is not None:
        query = query.filter(Room.room_type_id == room_type_id)
    if room_type:
        query = query.join(Room.room_type).filter(RoomType.name.ilike(f"%{room_type.strip()}%"))
    if min_price is not None:
        query = query.filter(Room.price_per_night >= min_price)
    if max_price is not None:
        query = query.filter(Room.price_per_night <= max_price)
    if room_status:
        query = query.filter(Room.status == room_status.strip().upper())

    if check_in and check_out:
        if check_out <= check_in:
            raise AppException(400, "check_out must be after check_in.", "INVALID_DATES")
        booked_ids = select(Booking.room_id).filter(
            Booking.status.in_(["PENDING", "CONFIRMED", "CHECKED_IN"]),
            Booking.check_in < check_out,
            Booking.check_out > check_in,
        )
        query = query.filter(~Room.id.in_(booked_ids))

    rooms = query.order_by(Room.room_number.asc()).all()
    ratings = get_room_rating_map(db)

    results = []
    for room in rooms:
        if guests is not None and room.room_type and room.room_type.max_guests < guests:
            continue
        avg_r, cnt_r = ratings.get(room.id, (0.0, 0))
        if min_rating is not None and avg_r < min_rating:
            continue
        results.append(serialize_room(room, avg_rating=avg_r, review_count=cnt_r))
    return results


@router.get("/{room_id}", response_model=RoomResponse)
def get_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(Room).options(joinedload(Room.room_type)).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")
    avg_r, cnt_r = get_room_rating_map(db).get(room.id, (0.0, 0))
    return serialize_room(room, avg_rating=avg_r, review_count=cnt_r)


@router.post("", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=RoomResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_room(
    payload: RoomCreate,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    if db.query(Room).filter(Room.room_number == payload.room_number.strip()).first():
        raise AppException(409, f"Room {payload.room_number} already exists.", "ROOM_EXISTS")
    rt = db.query(RoomType).filter(RoomType.id == payload.room_type_id).first()
    if not rt:
        raise AppException(404, "Room type not found.", "ROOM_TYPE_NOT_FOUND")

    st = payload.status.strip().upper()
    if st not in VALID_ROOM_STATUSES:
        raise AppException(400, f"Invalid room status: {st}", "INVALID_STATUS")

    clean_image_url = payload.image_url.strip() if payload.image_url else None
    room = Room(
        room_number=payload.room_number.strip(),
        room_type_id=rt.id,
        floor=payload.floor,
        price_per_night=payload.price_per_night,
        status=st,
        image_url=clean_image_url or None,
        notes=payload.notes,
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return serialize_room(room, avg_rating=0.0, review_count=0)


@router.patch("/{room_id}", response_model=RoomResponse)
def update_room(
    room_id: int,
    payload: RoomUpdate,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    room = db.query(Room).options(joinedload(Room.room_type)).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")

    old_local_url = None
    if payload.room_number is not None:
        clash = (
            db.query(Room)
            .filter(Room.room_number == payload.room_number.strip(), Room.id != room.id)
            .first()
        )
        if clash:
            raise AppException(409, f"Room {payload.room_number} already exists.", "ROOM_EXISTS")
        room.room_number = payload.room_number.strip()
    if payload.room_type_id is not None:
        if not db.query(RoomType).filter(RoomType.id == payload.room_type_id).first():
            raise AppException(404, "Room type not found.", "ROOM_TYPE_NOT_FOUND")
        room.room_type_id = payload.room_type_id
    if payload.floor is not None:
        room.floor = payload.floor
    if payload.price_per_night is not None:
        room.price_per_night = payload.price_per_night
    if payload.status is not None:
        st = payload.status.strip().upper()
        if st not in VALID_ROOM_STATUSES:
            raise AppException(400, f"Invalid room status: {st}", "INVALID_STATUS")
        room.status = st
    if payload.image_url is not None:
        next_url = payload.image_url.strip() or None
        if room.image_url and room.image_url != next_url:
            old_local_url = room.image_url
        room.image_url = next_url
    if payload.notes is not None:
        room.notes = payload.notes

    db.commit()
    db.refresh(room)
    if old_local_url:
        _delete_local_photo(old_local_url)
    avg_r, cnt_r = get_room_rating_map(db).get(room.id, (0.0, 0))
    return serialize_room(room, avg_rating=avg_r, review_count=cnt_r)


@router.post("/{room_id}/photo", response_model=RoomResponse)
def upload_room_photo(
    room_id: int,
    file: UploadFile = File(...),
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    room = db.query(Room).options(joinedload(Room.room_type)).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")

    new_url = _validate_and_save_photo(file)
    old_url = room.image_url
    room.image_url = new_url
    db.commit()
    db.refresh(room)
    _delete_local_photo(old_url)

    avg_r, cnt_r = get_room_rating_map(db).get(room.id, (0.0, 0))
    return serialize_room(room, avg_rating=avg_r, review_count=cnt_r)


@router.delete("/{room_id}/photo", response_model=RoomResponse)
def delete_room_photo(
    room_id: int,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    room = db.query(Room).options(joinedload(Room.room_type)).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")

    old_url = room.image_url
    room.image_url = None
    db.commit()
    db.refresh(room)
    _delete_local_photo(old_url)

    avg_r, cnt_r = get_room_rating_map(db).get(room.id, (0.0, 0))
    return serialize_room(room, avg_rating=avg_r, review_count=cnt_r)


@router.patch("/{room_id}/status", response_model=RoomResponse)
def update_room_status_endpoint(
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


@router.delete("/{room_id}")
def delete_room(
    room_id: int,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise AppException(404, "Room not found.", "ROOM_NOT_FOUND")
    if room.bookings:
        raise AppException(409, "Cannot delete room with existing bookings.", "ROOM_IN_USE")
    old_url = room.image_url
    db.delete(room)
    db.commit()
    _delete_local_photo(old_url)
    return {"deleted": True, "id": room_id}
