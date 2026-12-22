from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_current_user
from app.models.booking import Booking
from app.models.invoice import Invoice
from app.models.room import Room
from app.models.user import User
from app.repositories.serializers import serialize_invoice
from app.schemas.invoice import InvoiceResponse
from app.services.invoice_service import generate_invoice_pdf

router = APIRouter(prefix="/invoices", tags=["Invoices"])


def _load_invoice(db: Session, invoice_id: int) -> Invoice:
    inv = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.booking).joinedload(Booking.user),
            joinedload(Invoice.booking).joinedload(Booking.room).joinedload(Room.room_type),
            joinedload(Invoice.payment),
        )
        .filter(Invoice.id == invoice_id)
        .first()
    )
    if not inv:
        raise AppException(404, "Invoice not found.", "INVOICE_NOT_FOUND")
    return inv


@router.get("/my", response_model=List[InvoiceResponse])
def list_my_invoices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invoices = (
        db.query(Invoice)
        .join(Invoice.booking)
        .options(
            joinedload(Invoice.booking).joinedload(Booking.user),
            joinedload(Invoice.payment),
        )
        .filter(Booking.user_id == current_user.id)
        .order_by(Invoice.issue_date.desc())
        .all()
    )
    return [serialize_invoice(inv) for inv in invoices]


@router.get("", response_model=List[InvoiceResponse])
@router.get("/", response_model=List[InvoiceResponse], include_in_schema=False)
def list_invoices(
    inv_status: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Invoice).join(Invoice.booking).options(
        joinedload(Invoice.booking).joinedload(Booking.user),
        joinedload(Invoice.payment),
    )
    if current_user.role not in ("admin", "staff"):
        query = query.filter(Booking.user_id == current_user.id)
    if inv_status:
        query = query.filter(Invoice.status == inv_status.strip().upper())
    invoices = query.order_by(Invoice.issue_date.desc()).all()
    return [serialize_invoice(inv) for inv in invoices]


@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = _load_invoice(db, invoice_id)
    if current_user.role not in ("admin", "staff") and inv.booking.user_id != current_user.id:
        raise AppException(403, "You do not have access to this invoice.", "FORBIDDEN")
    return serialize_invoice(inv)


@router.get("/{invoice_id}/pdf")
def download_invoice_pdf(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = _load_invoice(db, invoice_id)
    if current_user.role not in ("admin", "staff") and inv.booking.user_id != current_user.id:
        raise AppException(403, "You do not have permission to download this invoice.", "FORBIDDEN")

    pdf_buffer = generate_invoice_pdf(inv)
    filename = f"invoice-{inv.invoice_number}.pdf"
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
