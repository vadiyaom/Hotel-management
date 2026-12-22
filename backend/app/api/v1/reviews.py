from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_current_user, require_role
from app.models.booking import Booking
from app.models.review import Review
from app.models.room import Room
from app.models.user import User
from app.repositories.serializers import serialize_review
from app.schemas.review import (
    ReviewCreate,
    ReviewModerateRequest,
    ReviewReplyRequest,
    ReviewResponse,
    ReviewUpdate,
)

router = APIRouter(prefix="/reviews", tags=["Reviews"])


def _review_query(db: Session):
    return db.query(Review).options(
        joinedload(Review.user),
        joinedload(Review.room).joinedload(Room.room_type),
    )


@router.get("/public", response_model=List[ReviewResponse])
@router.get("/highlights", response_model=List[ReviewResponse])
def list_public_highlights(db: Session = Depends(get_db)):
    reviews = (
        _review_query(db)
        .filter(Review.is_approved.is_(True))
        .order_by(Review.rating.desc(), Review.created_at.desc())
        .limit(6)
        .all()
    )
    return [serialize_review(r) for r in reviews]


@router.get("/room/{room_id}", response_model=List[ReviewResponse])
def list_room_reviews(room_id: int, db: Session = Depends(get_db)):
    reviews = (
        _review_query(db)
        .filter(Review.room_id == room_id, Review.is_approved.is_(True))
        .order_by(Review.created_at.desc())
        .all()
    )
    return [serialize_review(r) for r in reviews]


@router.get("/my", response_model=List[ReviewResponse])
@router.get("/me", response_model=List[ReviewResponse])
def list_my_reviews(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reviews = (
        _review_query(db)
        .filter(Review.user_id == current_user.id)
        .order_by(Review.created_at.desc())
        .all()
    )
    return [serialize_review(r) for r in reviews]


@router.post("", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_review(
    payload: ReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking:
        raise AppException(404, "Booking not found.", "BOOKING_NOT_FOUND")
    if booking.user_id != current_user.id:
        raise AppException(403, "You can only review your own completed stays.", "FORBIDDEN")
    if booking.status != "CHECKED_OUT":
        raise AppException(
            400,
            "Reviews can only be submitted after check-out.",
            "STAY_NOT_COMPLETED",
        )
    if db.query(Review).filter(Review.booking_id == booking.id).first():
        raise AppException(409, "A review already exists for this booking.", "REVIEW_EXISTS")

    review = Review(
        booking_id=booking.id,
        room_id=booking.room_id,
        user_id=current_user.id,
        rating=payload.rating,
        title=payload.title.strip() if payload.title else None,
        comment=payload.comment.strip(),
        is_approved=True,
    )
    db.add(review)
    db.commit()
    hydrated = _review_query(db).filter(Review.id == review.id).first()
    return serialize_review(hydrated)


@router.patch("/{review_id}", response_model=ReviewResponse)
def update_review(
    review_id: int,
    payload: ReviewUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = _review_query(db).filter(Review.id == review_id).first()
    if not review:
        raise AppException(404, "Review not found.", "REVIEW_NOT_FOUND")
    if review.user_id != current_user.id and current_user.role != "admin":
        raise AppException(403, "You can only edit your own reviews.", "FORBIDDEN")

    if payload.rating is not None:
        review.rating = payload.rating
    if payload.title is not None:
        review.title = payload.title.strip() or None
    if payload.comment is not None:
        review.comment = payload.comment.strip()
    db.commit()
    db.refresh(review)
    return serialize_review(_review_query(db).filter(Review.id == review_id).first())


@router.delete("/{review_id}")
def delete_review(
    review_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise AppException(404, "Review not found.", "REVIEW_NOT_FOUND")
    if review.user_id != current_user.id and current_user.role != "admin":
        raise AppException(403, "You can only delete your own reviews.", "FORBIDDEN")
    db.delete(review)
    db.commit()
    return {"deleted": True, "id": review_id}


@router.get("", response_model=List[ReviewResponse])
@router.get("/", response_model=List[ReviewResponse], include_in_schema=False)
def list_all_reviews(
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    reviews = _review_query(db).order_by(Review.created_at.desc()).all()
    return [serialize_review(r) for r in reviews]


@router.patch("/{review_id}/moderate", response_model=ReviewResponse)
def moderate_review(
    review_id: int,
    payload: ReviewModerateRequest,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    review = _review_query(db).filter(Review.id == review_id).first()
    if not review:
        raise AppException(404, "Review not found.", "REVIEW_NOT_FOUND")
    if payload.is_approved is not None:
        review.is_approved = payload.is_approved
    elif payload.status is not None:
        review.is_approved = payload.status.strip().upper() != "HIDDEN"
    if payload.hotel_reply is not None:
        review.hotel_reply = payload.hotel_reply.strip() or None
    db.commit()
    return serialize_review(_review_query(db).filter(Review.id == review_id).first())


@router.post("/{review_id}/reply", response_model=ReviewResponse)
def reply_to_review(
    review_id: int,
    payload: ReviewReplyRequest,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    review = _review_query(db).filter(Review.id == review_id).first()
    if not review:
        raise AppException(404, "Review not found.", "REVIEW_NOT_FOUND")
    review.hotel_reply = payload.hotel_reply.strip()
    db.commit()
    return serialize_review(_review_query(db).filter(Review.id == review_id).first())
