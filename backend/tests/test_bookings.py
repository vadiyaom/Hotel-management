from datetime import date, timedelta


def test_double_booking_prevention_and_lifecycle(client, tokens):
    rooms = client.get("/api/v1/rooms").json()
    room_id = next(r["id"] for r in rooms if r["room_number"] == "101")

    d1 = date.today() + timedelta(days=5)
    d2 = date.today() + timedelta(days=8)

    # First booking succeeds (3 nights * 5000 = 15000, GST 12% = 1800, total = 16800)
    res1 = client.post(
        "/api/v1/bookings",
        json={"room_id": room_id, "check_in": str(d1), "check_out": str(d2), "guests_count": 2},
        headers=tokens["guest@test.com"],
    )
    assert res1.status_code == 201
    bk1 = res1.json()
    assert bk1["subtotal"] == 15000.0
    assert bk1["cgst"] == 900.0
    assert bk1["sgst"] == 900.0
    assert bk1["total_amount"] == 16800.0

    # Overlapping booking rejected with 409
    overlap = client.post(
        "/api/v1/bookings",
        json={
            "room_id": room_id,
            "check_in": str(d1 + timedelta(days=1)),
            "check_out": str(d2 + timedelta(days=1)),
            "guests_count": 1,
        },
        headers=tokens["other@test.com"],
    )
    assert overlap.status_code == 409

    # Back-to-back checkout==checkin ALLOWED
    adj = client.post(
        "/api/v1/bookings",
        json={
            "room_id": room_id,
            "check_in": str(d2),
            "check_out": str(d2 + timedelta(days=2)),
            "guests_count": 1,
        },
        headers=tokens["other@test.com"],
    )
    assert adj.status_code == 201

    # Cash payment confirms booking & generates invoice
    cash = client.post(
        f"/api/v1/bookings/{bk1['id']}/record-cash-payment",
        json={"method": "CASH"},
        headers=tokens["staff@test.com"],
    )
    assert cash.status_code == 200
    assert cash.json()["booking_status"] == "CONFIRMED"

    # Check-in -> Room OCCUPIED
    ci = client.post(f"/api/v1/bookings/{bk1['id']}/check-in", headers=tokens["staff@test.com"])
    assert ci.status_code == 200
    assert ci.json()["status"] == "CHECKED_IN"
    assert client.get(f"/api/v1/rooms/{room_id}").json()["status"] == "OCCUPIED"

    # Check-out with extra charges -> Room CLEANING & Invoice updated
    co = client.post(
        f"/api/v1/bookings/{bk1['id']}/check-out",
        json={"extra_charges": 750.0},
        headers=tokens["staff@test.com"],
    )
    assert co.status_code == 200
    assert co.json()["status"] == "CHECKED_OUT"
    assert co.json()["total_amount"] == 17550.0
    assert client.get(f"/api/v1/rooms/{room_id}").json()["status"] == "CLEANING"
