from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_number: str
    booking_id: int
    booking_reference: str
    payment_id: Optional[int] = None
    guest_name: str
    guest_email: str
    payment_method: str
    method_detail: Optional[str] = None
    issue_date: datetime
    issued_at: datetime
    subtotal: float
    discount_amount: float
    cgst: float
    sgst: float
    tax_amount: float
    extra_charges: float
    grand_total: float
    total_amount: float
    status: str
