def test_register_login_and_me(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "New Visitor",
            "email": "new@test.com",
            "phone": "+91 90000 00001",
            "password": "Password@123",
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]

    # Duplicate rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Dup", "email": "new@test.com", "password": "Password@123"},
    )
    assert dup.status_code == 409

    # Login succeeds
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "new@test.com", "password": "Password@123"},
    )
    assert login.status_code == 200

    # /me returns profile
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "new@test.com"
    assert me.json()["role"] == "guest"


def test_role_protection(client, tokens):
    # Unauthenticated
    assert client.get("/api/v1/analytics/dashboard").status_code == 401
    # Guest blocked from admin/staff endpoints
    assert client.get("/api/v1/analytics/dashboard", headers=tokens["guest@test.com"]).status_code == 403
    assert client.get("/api/v1/users", headers=tokens["staff@test.com"]).status_code == 403
    # Admin allowed
    assert client.get("/api/v1/users", headers=tokens["admin@test.com"]).status_code == 200
