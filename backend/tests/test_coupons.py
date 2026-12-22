def test_coupon_validation_and_caps(client):
    # Public list excludes expired coupon
    pub = client.get("/api/v1/coupons/public").json()
    codes = [c["code"] for c in pub]
    assert "WELCOME15" in codes
    assert "EXPIRED10" not in codes

    # Valid with max_discount cap (15% of 20000 = 3000 -> capped at 2000)
    ok = client.post("/api/v1/coupons/validate", json={"code": "welcome15", "subtotal": 20000})
    assert ok.status_code == 200
    assert ok.json()["discount_amount"] == 2000.0

    # Below min_amount
    low = client.post("/api/v1/coupons/validate", json={"code": "WELCOME15", "subtotal": 1000})
    assert low.status_code == 400

    # Expired
    exp = client.post("/api/v1/coupons/validate", json={"code": "EXPIRED10", "subtotal": 5000})
    assert exp.status_code == 400
