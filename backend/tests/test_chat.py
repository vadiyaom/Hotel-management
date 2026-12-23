from datetime import date, timedelta


def test_ai_chat_fallback_persistence_and_admin_guard(client, tokens):
    # 1. Anonymous visitor asks about rooms & promo codes (fallback mode works without GEMINI_API_KEY)
    r1 = client.post("/api/v1/chat/message", json={"message": "What rooms and prices do you have?"})
    assert r1.status_code == 200
    d1 = r1.json()
    token = d1["session_token"]
    assert token
    assert d1["provider"] == "fallback"
    assert "Deluxe King" in d1["reply"]
    assert any(a["path"] == "/rooms" for a in d1["suggested_actions"])

    # Follow-up in same session reuses session_token
    r2 = client.post(
        "/api/v1/chat/message",
        json={"message": "Any active promo code?", "session_token": token},
    )
    assert r2.status_code == 200
    assert r2.json()["session_token"] == token
    assert "WELCOME15" in r2.json()["reply"]

    # History endpoint returns 4 messages (2 turns)
    hist = client.get(f"/api/v1/chat/sessions/{token}/history")
    assert hist.status_code == 200
    assert len(hist.json()) == 4

    # 2. Authenticated guest gets their own booking info (never other guests' data)
    rooms = client.get("/api/v1/rooms").json()
    d_in = date.today() + timedelta(days=4)
    d_out = date.today() + timedelta(days=6)
    bk = client.post(
        "/api/v1/bookings",
        json={"room_id": rooms[0]["id"], "check_in": str(d_in), "check_out": str(d_out), "guests_count": 1},
        headers=tokens["guest@test.com"],
    ).json()

    gr = client.post(
        "/api/v1/chat/message",
        json={"message": "Show my bookings"},
        headers=tokens["guest@test.com"],
    )
    assert gr.status_code == 200
    assert bk["booking_ref"] in gr.json()["reply"]
    g_token = gr.json()["session_token"]

    # Other guest cannot read first guest's session history
    assert client.get(
        f"/api/v1/chat/sessions/{g_token}/history",
        headers=tokens["other@test.com"],
    ).status_code == 403

    # 3. Admin-only chat logs guard (401 unauth, 403 guest & staff)
    assert client.get("/api/v1/chat/sessions").status_code == 401
    assert client.get("/api/v1/chat/sessions", headers=tokens["guest@test.com"]).status_code == 403
    assert client.get("/api/v1/chat/sessions", headers=tokens["staff@test.com"]).status_code == 403

    # Admin lists sessions, reads messages, and deletes a session
    sessions = client.get("/api/v1/chat/sessions", headers=tokens["admin@test.com"])
    assert sessions.status_code == 200
    s_list = sessions.json()
    assert len(s_list) == 2

    target_id = s_list[0]["id"]
    msgs = client.get(f"/api/v1/chat/sessions/{target_id}/messages", headers=tokens["admin@test.com"])
    assert msgs.status_code == 200
    assert len(msgs.json()) >= 2

    deleted = client.delete(f"/api/v1/chat/sessions/{target_id}", headers=tokens["admin@test.com"])
    assert deleted.status_code == 200
    assert client.get(
        f"/api/v1/chat/sessions/{target_id}/messages",
        headers=tokens["admin@test.com"],
    ).status_code == 404
