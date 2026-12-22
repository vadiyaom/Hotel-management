from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_current_user, get_optional_user, require_role
from app.models.support_ticket import SupportTicket
from app.models.user import User
from app.repositories.serializers import serialize_ticket
from app.schemas.support_ticket import (
    SupportTicketCreate,
    SupportTicketReply,
    SupportTicketResponse,
    SupportTicketUpdate,
)

router = APIRouter(prefix="/support", tags=["Support"])

VALID_TICKET_STATUSES = {"OPEN", "IN_PROGRESS", "RESOLVED"}


def _generate_ticket_ref(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"TKT-{year}-"
    existing = db.query(SupportTicket.ticket_ref).filter(SupportTicket.ticket_ref.like(f"{prefix}%")).all()
    max_seq = 0
    for (ref,) in existing:
        try:
            max_seq = max(max_seq, int(str(ref).rsplit("-", 1)[-1]))
        except ValueError:
            continue
    return f"{prefix}{max_seq + 1:04d}"


@router.post("/tickets", response_model=SupportTicketResponse, status_code=status.HTTP_201_CREATED)
def submit_ticket(
    payload: SupportTicketCreate,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    ticket = SupportTicket(
        ticket_ref=_generate_ticket_ref(db),
        user_id=current_user.id if current_user else None,
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone,
        subject=payload.subject.strip(),
        category=payload.category.strip(),
        message=payload.message.strip(),
        status="OPEN",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return serialize_ticket(ticket)


@router.get("/tickets/my", response_model=List[SupportTicketResponse])
@router.get("/tickets/me", response_model=List[SupportTicketResponse])
def list_my_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tickets = (
        db.query(SupportTicket)
        .filter(
            or_(
                SupportTicket.user_id == current_user.id,
                SupportTicket.email == current_user.email.lower(),
            )
        )
        .order_by(SupportTicket.created_at.desc())
        .all()
    )
    return [serialize_ticket(t) for t in tickets]


@router.get("/tickets", response_model=List[SupportTicketResponse])
def list_all_tickets(
    ticket_status: Optional[str] = Query(None, alias="status"),
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    query = db.query(SupportTicket)
    if ticket_status:
        query = query.filter(SupportTicket.status == ticket_status.strip().upper())
    tickets = query.order_by(SupportTicket.created_at.desc()).all()
    return [serialize_ticket(t) for t in tickets]


@router.patch("/tickets/{ticket_id}", response_model=SupportTicketResponse)
def update_ticket(
    ticket_id: int,
    payload: SupportTicketUpdate,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise AppException(404, "Support ticket not found.", "TICKET_NOT_FOUND")
    if payload.status is not None:
        st = payload.status.strip().upper()
        if st not in VALID_TICKET_STATUSES:
            raise AppException(400, f"Invalid ticket status: {st}", "INVALID_STATUS")
        ticket.status = st
    if payload.staff_reply is not None:
        ticket.staff_reply = payload.staff_reply.strip() or None
        ticket.replied_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ticket)
    return serialize_ticket(ticket)


@router.post("/tickets/{ticket_id}/reply", response_model=SupportTicketResponse)
def reply_ticket(
    ticket_id: int,
    payload: SupportTicketReply,
    _staff: User = Depends(require_role(["admin", "staff"])),
    db: Session = Depends(get_db),
):
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise AppException(404, "Support ticket not found.", "TICKET_NOT_FOUND")
    ticket.staff_reply = payload.reply.strip()
    ticket.replied_at = datetime.now(timezone.utc)
    if ticket.status == "OPEN":
        ticket.status = "IN_PROGRESS"
    db.commit()
    db.refresh(ticket)
    return serialize_ticket(ticket)
