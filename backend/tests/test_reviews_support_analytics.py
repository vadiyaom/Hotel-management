from datetime import date, timedelta


def test_reviews_and_support_and_analytics(client, tokens):
    # Create -> pay -> check-in -> check-out so guest can review
    rooms = client.get("/api/v1/rooms").json()
    room_id = rooms[0]["id"]
    d1 = date.today() + timedelta(days=1)
    d2 = date.today() + timedelta(days=2)

    bk = client.post(
        "/api/v1/bookings",
        json={"room_id": room_id, "check_in": str(d1), "check_out": str(d2), "guests_count": 1},
        headers=tokens["guest@test.com"],
    ).json()

    # Reviewing PENDING booking fails
    assert client.post(
        "/api/v1/reviews",
        json={"booking_id": bk["id"], "rating": 5, "comment": "Trying before checkout!"},
        headers=tokens["guest@test.com"],
    ).status_code == 400

    # Complete lifecycle
    sim = client.post(
        "/api/v1/payments/mock-simulate",
        json={"booking_id": bk["id"], "success": True},
        headers=tokens["guest@test.com"],
    )
    assert sim.status_code == 200
    client.post(f"/api/v1/bookings/{bk['id']}/check-in", headers=tokens["staff@test.com"])
    client.post(f"/api/v1/bookings/{bk['id']}/check-out", json={"extra_charges": 0}, headers=tokens["staff@test.com"])

    # Other guest cannot review someone else's booking
    assert client.post(
        "/api/v1/reviews",
        json={"booking_id": bk["id"], "rating": 1, "comment": "Not my stay"},
        headers=tokens["other@test.com"],
    ).status_code == 403

    # Owner reviews CHECKED_OUT stay
    rev = client.post(
        "/api/v1/reviews",
        json={"booking_id": bk["id"], "rating": 5, "title": "Superb", "comment": "Spotless rooms and fast checkout."},
        headers=tokens["guest@test.com"],
    )
    assert rev.status_code == 201
    rev_id = rev.json()["id"]

    # Admin replies and hides
    mod = client.patch(
        f"/api/v1/reviews/{rev_id}/moderate",
        json={"is_approved": False, "hotel_reply": "Thank you for visiting!"},
        headers=tokens["admin@test.com"],
    )
    assert mod.status_code == 200
    assert mod.json()["is_approved"] is False
    assert mod.json()["hotel_reply"] == "Thank you for visiting!"

    # Public visitor submits support ticket
    tkt = client.post(
        "/api/v1/support/tickets",
        json={
            "name": "Walk-in Visitor",
            "email": "visitor@example.com",
            "subject": "Airport transfer inquiry",
            "category": "Room Service & Amenities",
            "message": "Do you offer midnight pickup from Kempegowda airport?",
        },
    )
    assert tkt.status_code == 201
    tkt_id = tkt.json()["id"]

    # Staff replies and resolves
    upd = client.patch(
        f"/api/v1/support/tickets/{tkt_id}",
        json={"status": "RESOLVED", "staff_reply": "Yes, 24/7 chauffeur pickup is available!"},
        headers=tokens["staff@test.com"],
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "RESOLVED"

    # Dashboard analytics accessible to admin/staff
    dash = client.get("/api/v1/analytics/dashboard", headers=tokens["admin@test.com"])
    assert dash.status_code == 200
    assert "occupancy_rate" in dash.json()
    assert len(dash.json()["revenue_trend"]) == 30
