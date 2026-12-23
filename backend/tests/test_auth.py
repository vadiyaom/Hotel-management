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


def test_forgot_and_reset_password_flow(client, monkeypatch):
    from datetime import datetime, timedelta, timezone
    from urllib.parse import parse_qs, urlparse

    from app.api.v1 import auth as auth_module
    from app.core.config import settings
    from app.models.password_reset import PasswordResetToken
    from tests.conftest import TestingSessionLocal

    # 1. Unknown email returns identical 200 generic message (no user enumeration)
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown.status_code == 200
    assert unknown.json()["dev_reset_url"] is None

    # 2. Default config NEVER leaks reset link in API response
    captured = {}

    def spy_email(to_email, full_name, reset_url):
        captured["to"] = to_email
        captured["url"] = reset_url
        return "log"

    monkeypatch.setattr(auth_module, "send_password_reset_email", spy_email)
    monkeypatch.setattr(settings, "EXPOSE_RESET_LINK_IN_DEV", False)

    req = client.post("/api/v1/auth/forgot-password", json={"email": "guest@test.com"})
    assert req.status_code == 200
    assert req.json()["message"] == unknown.json()["message"]
    assert req.json()["dev_reset_url"] is None
    assert captured["to"] == "guest@test.com"

    token = parse_qs(urlparse(captured["url"]).query)["token"][0]

    # 3. Reset succeeds -> old password fails, new password works
    rst = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "NewStrongPassword@99"},
    )
    assert rst.status_code == 200

    assert client.post(
        "/api/v1/auth/login",
        json={"email": "guest@test.com", "password": "Password@123"},
    ).status_code == 401
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "guest@test.com", "password": "NewStrongPassword@99"},
    ).status_code == 200

    # 4. Reusing the same token MUST fail (single-use)
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "AnotherPassword@123"},
    )
    assert reuse.status_code == 400

    # 5. Expired token fails
    client.post("/api/v1/auth/forgot-password", json={"email": "guest@test.com"})
    exp_token = parse_qs(urlparse(captured["url"]).query)["token"][0]
    db = TestingSessionLocal()
    try:
        rec = db.query(PasswordResetToken).order_by(PasswordResetToken.id.desc()).first()
        rec.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
    finally:
        db.close()

    expired = client.post(
        "/api/v1/auth/reset-password",
        json={"token": exp_token, "new_password": "ExpiredTryPassword@123"},
    )
    assert expired.status_code == 400

    # 6. Invalid token fails
    bad = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "nonexistent-random-token-value", "new_password": "ValidPassword@123"},
    )
    assert bad.status_code == 400
