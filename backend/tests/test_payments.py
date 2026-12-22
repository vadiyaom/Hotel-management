from datetime import date, timedelta


def test_mock_order_hmac_verification_and_invoice_pdf(client, tokens):
    rooms = client.get("/api/v1/rooms").json()
    room_id = next(r["id"] for r in rooms if r["room_number"] == "201")
    d1 = date.today() + timedelta(days=3)
    d2 = date.today() + timedelta(days=5)

    bk = client.post(
        "/api/v1/bookings",
        json={"room_id": room_id, "check_in": str(d1), "check_out": str(d2), "guests_count": 2},
        headers=tokens["guest@test.com"],
    ).json()

    # Create mock order with coupon WELCOME15:
    # subtotal = 18000, 15% = 2700 capped at 2000, taxable = 16000, GST 12% = 1920, total = 17920
    order_res = client.post(
        "/api/v1/payments/create-order",
        json={"booking_id": bk["id"], "coupon_code": "WELCOME15"},
        headers=tokens["guest@test.com"],
    )
    assert order_res.status_code == 200
    order = order_res.json()
    assert order["mock"] is True
    assert order["discount_amount"] == 2000.0
    assert order["amount"] == 17920.0

    # Tampered signature MUST fail with 400
    bad = client.post(
        "/api/v1/payments/verify",
        json={
            "booking_id": bk["id"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": order["mock_payment_id"],
            "razorpay_signature": "tampered_invalid_signature",
        },
        headers=tokens["guest@test.com"],
    )
    assert bad.status_code == 400

    # Valid signature with masked card metadata settles payment, confirms booking, creates invoice
    good = client.post(
        "/api/v1/payments/verify",
        json={
            "booking_id": bk["id"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": order["mock_payment_id"],
            "razorpay_signature": order["mock_signature"],
            "payment_method": "CARD",
            "method_detail": "Visa •••• 4242",
        },
        headers=tokens["guest@test.com"],
    )
    assert good.status_code == 200
    verified = good.json()
    assert verified["status"] == "PAID"
    assert verified["booking_status"] == "CONFIRMED"
    assert verified["payment_method"] == "CARD"
    assert verified["method_detail"] == "Visa •••• 4242"
    assert verified["invoice_number"].startswith("INV-")
    invoice_id = verified["invoice_id"]

    # Raw 16-digit PAN inside method_detail MUST be rejected by PCI guard (422)
    raw_pan = client.post(
        "/api/v1/payments/mock-simulate",
        json={
            "booking_id": bk["id"],
            "payment_method": "CARD",
            "method_detail": "4242 4242 4242 4242",
        },
        headers=tokens["guest@test.com"],
    )
    assert raw_pan.status_code == 422

    # Serialized invoice includes method metadata
    inv_json = client.get(f"/api/v1/invoices/{invoice_id}", headers=tokens["guest@test.com"]).json()
    assert inv_json["payment_method"] == "CARD"
    assert inv_json["method_detail"] == "Visa •••• 4242"

    # Another guest CANNOT download someone else's PDF invoice (403)
    forbidden = client.get(f"/api/v1/invoices/{invoice_id}/pdf", headers=tokens["other@test.com"])
    assert forbidden.status_code == 403

    # Owning guest downloads valid %PDF bytes
    pdf = client.get(f"/api/v1/invoices/{invoice_id}/pdf", headers=tokens["guest@test.com"])
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert "attachment" in pdf.headers["content-disposition"]
    assert pdf.content[:5] == b"%PDF-"
