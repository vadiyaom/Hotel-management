import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import settings
from app.models.invoice import Invoice


def _fmt_rs(value: float) -> str:
    return f"Rs. {float(value or 0.0):,.2f}"


def generate_invoice_pdf(invoice: Invoice) -> io.BytesIO:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Invoice {invoice.invoice_number}",
    )

    styles = getSampleStyleSheet()
    heading_style = ParagraphStyle(
        "HotelTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.HexColor("#1E1B4B"),
        spaceAfter=2,
    )
    sub_style = ParagraphStyle(
        "SubText",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        leading=13,
    )
    label_style = ParagraphStyle(
        "SectionLabel",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        textColor=colors.HexColor("#4F46E5"),
        spaceAfter=3,
    )
    badge_color = colors.HexColor("#059669") if invoice.status == "PAID" else colors.HexColor("#D97706")
    badge_bg = colors.HexColor("#ECFDF5") if invoice.status == "PAID" else colors.HexColor("#FFFBEB")

    booking = invoice.booking
    user = booking.user if booking else None
    room = booking.room if booking else None
    room_type = room.room_type if room else None
    payment = invoice.payment
    nights = max(1, (booking.check_out - booking.check_in).days) if booking else 1

    elements = []

    # Header band
    header_table = Table(
        [
            [
                [
                    Paragraph(settings.HOTEL_NAME, heading_style),
                    Paragraph(
                        f"{settings.HOTEL_ADDRESS}<br/>"
                        f"Phone: {settings.HOTEL_PHONE} | Email: {settings.HOTEL_EMAIL}<br/>"
                        f"<b>GSTIN:</b> {settings.HOTEL_GSTIN}",
                        sub_style,
                    ),
                ],
                Paragraph(
                    f"<b>TAX INVOICE</b><br/>"
                    f"<font size='11' color='#0F172A'><b>{invoice.invoice_number}</b></font><br/>"
                    f"Date: {invoice.issue_date.strftime('%d %b %Y') if invoice.issue_date else '—'}<br/><br/>"
                    f"<font size='12' color='{badge_color.hexval()}'><b>[ {invoice.status} ]</b></font>",
                    ParagraphStyle(
                        "RightHeader",
                        parent=styles["Normal"],
                        alignment=2,
                        fontSize=9,
                        textColor=colors.HexColor("#334155"),
                        leading=14,
                    ),
                ),
            ]
        ],
        colWidths=[115 * mm, 59 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, 0), 1.5, colors.HexColor("#4F46E5")),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 10),
                ("BACKGROUND", (1, 0), (1, 0), badge_bg),
                ("BOX", (1, 0), (1, 0), 0.75, badge_color),
                ("LEFTPADDING", (1, 0), (1, 0), 8),
                ("RIGHTPADDING", (1, 0), (1, 0), 8),
                ("TOPPADDING", (1, 0), (1, 0), 6),
            ]
        )
    )
    elements.append(header_table)
    elements.append(Spacer(1, 8 * mm))

    # Guest & Stay Metadata
    guest_gstin = f"<br/><b>GSTIN:</b> {user.gstin}" if (user and user.gstin) else ""
    guest_phone = user.phone if (user and user.phone) else "N/A"
    info_table = Table(
        [
            [
                [
                    Paragraph("BILLED TO", label_style),
                    Paragraph(
                        f"<b>{user.full_name if user else 'Guest'}</b><br/>"
                        f"{user.email if user else ''}<br/>"
                        f"Phone: {guest_phone}{guest_gstin}",
                        sub_style,
                    ),
                ],
                [
                    Paragraph("STAY DETAILS", label_style),
                    Paragraph(
                        f"<b>Booking Ref:</b> {booking.booking_ref if booking else '—'}<br/>"
                        f"<b>Room:</b> {room_type.name if room_type else 'Room'} (#{room.room_number if room else '—'})<br/>"
                        f"<b>Dates:</b> {booking.check_in.strftime('%d %b %Y') if booking else '—'} "
                        f"to {booking.check_out.strftime('%d %b %Y') if booking else '—'} ({nights} nights)",
                        sub_style,
                    ),
                ],
            ]
        ],
        colWidths=[87 * mm, 87 * mm],
    )
    info_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(info_table)
    elements.append(Spacer(1, 8 * mm))

    # Itemized Table
    rate = float(booking.price_per_night_snapshot) if booking else float(invoice.subtotal)
    taxable = max(0.0, float(invoice.subtotal) - float(invoice.discount_amount))
    half_tax_pct = float(settings.TAX_RATE) / 2.0

    rows = [
        ["Description", "Qty / Nights", "Rate", "Amount"],
        [
            f"Room Accommodation ({room_type.name if room_type else 'Suite'})",
            str(nights),
            _fmt_rs(rate),
            _fmt_rs(invoice.subtotal),
        ],
    ]
    if float(invoice.discount_amount) > 0:
        rows.append(["Promo Code / Coupon Discount", "1", "—", f"-{_fmt_rs(invoice.discount_amount)}"])

    rows.append(["Taxable Amount", "", "", _fmt_rs(taxable)])
    rows.append([f"CGST ({half_tax_pct:g}%)", "", "", _fmt_rs(invoice.cgst)])
    rows.append([f"SGST ({half_tax_pct:g}%)", "", "", _fmt_rs(invoice.sgst)])
    if float(invoice.extra_charges) > 0:
        rows.append(["Extra Room Service / Check-Out Charges", "1", "—", _fmt_rs(invoice.extra_charges)])
    rows.append(["GRAND TOTAL", "", "", _fmt_rs(invoice.grand_total)])

    item_table = Table(rows, colWidths=[86 * mm, 24 * mm, 30 * mm, 34 * mm])
    item_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E1B4B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#F8FAFC")]),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#EEF2FF")),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, -1), (-1, -1), 10),
                ("TEXTCOLOR", (0, -1), (-1, -1), colors.HexColor("#312E81")),
                ("LINEABOVE", (0, -1), (-1, -1), 1.2, colors.HexColor("#4F46E5")),
            ]
        )
    )
    elements.append(item_table)
    elements.append(Spacer(1, 8 * mm))

    # Payment Summary Footer
    method = payment.method if payment else ("OFFLINE" if invoice.status == "PAID" else "PENDING")
    detail = (payment.method_detail if (payment and payment.method_detail) else None)
    # Replace bullet glyph with ASCII safe separator for built-in Helvetica PDF font
    safe_detail = detail.replace("•", "*").replace("₹", "Rs. ") if detail else None
    paid_via_map = {
        "CARD": f"Card ({safe_detail})" if safe_detail else "Card",
        "UPI_QR": safe_detail or "UPI QR Code",
        "UPI_ID": safe_detail or "UPI ID",
        "NETBANKING": safe_detail or "NetBanking",
        "WALLET": safe_detail or "Wallet",
        "CASH": safe_detail or "Cash",
    }
    if invoice.status == "PAID":
        paid_phrase = f"Paid via {paid_via_map.get(method, safe_detail or method)}"
    else:
        paid_phrase = "Payment Pending"
    tx_id = (payment.payment_id or payment.order_id) if payment else "N/A"
    provider = payment.provider.upper() if payment else "N/A"
    elements.append(
        Paragraph(
            f"<b>{paid_phrase}</b> &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"<b>Provider:</b> {provider} &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"<b>Transaction ID:</b> {tx_id}",
            sub_style,
        )
    )
    elements.append(Spacer(1, 10 * mm))
    elements.append(
        Paragraph(
            "This is a computer-generated GST tax invoice and does not require a physical signature. "
            f"Thank you for choosing {settings.HOTEL_NAME}.",
            ParagraphStyle(
                "FooterNote",
                parent=styles["Normal"],
                fontSize=8,
                alignment=1,
                textColor=colors.HexColor("#64748B"),
            ),
        )
    )

    doc.build(elements)
    buffer.seek(0)
    return buffer
