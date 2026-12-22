from datetime import date, timedelta
from io import BytesIO

from app.core.config import ROOM_UPLOADS_DIR

# Minimal valid 1x1 PNG bytes
VALID_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_room_filtering_and_admin_crud(client, tokens):
    all_rooms = client.get("/api/v1/rooms").json()
    assert len(all_rooms) == 3

    # Filter by guests & max_price
    filtered = client.get("/api/v1/rooms?guests=4&max_price=9500").json()
    assert len(filtered) == 2
    assert all(r["max_guests"] >= 4 for r in filtered)

    # Guest cannot create room
    r_types = client.get("/api/v1/rooms/types").json()
    assert client.post(
        "/api/v1/rooms",
        json={"room_number": "305", "room_type_id": r_types[0]["id"], "floor": 3, "price_per_night": 5500},
        headers=tokens["guest@test.com"],
    ).status_code == 403

    # Admin creates room
    created = client.post(
        "/api/v1/rooms",
        json={"room_number": "305", "room_type_id": r_types[0]["id"], "floor": 3, "price_per_night": 5500},
        headers=tokens["admin@test.com"],
    )
    assert created.status_code == 201
    room_id = created.json()["id"]

    # Date filter excludes booked room
    d1 = date.today() + timedelta(days=10)
    d2 = date.today() + timedelta(days=12)
    b = client.post(
        "/api/v1/bookings",
        json={"room_id": room_id, "check_in": str(d1), "check_out": str(d2), "guests_count": 1},
        headers=tokens["guest@test.com"],
    )
    assert b.status_code == 201

    avail = client.get(f"/api/v1/rooms?check_in={d1}&check_out={d2}").json()
    assert all(r["id"] != room_id for r in avail)


def test_room_photo_upload_replace_delete_and_validation(client, tokens):
    rooms = client.get("/api/v1/rooms").json()
    room_id = rooms[0]["id"]

    # Guest & staff forbidden
    assert client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("room.png", BytesIO(VALID_PNG), "image/png")},
        headers=tokens["guest@test.com"],
    ).status_code == 403
    assert client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("room.png", BytesIO(VALID_PNG), "image/png")},
        headers=tokens["staff@test.com"],
    ).status_code == 403

    # Reject non-image (.txt)
    txt_res = client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("notes.txt", BytesIO(b"not an image"), "text/plain")},
        headers=tokens["admin@test.com"],
    )
    assert txt_res.status_code == 400

    # Reject spoofed PNG magic bytes
    fake_res = client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("fake.png", BytesIO(b"plain text pretending to be png"), "image/png")},
        headers=tokens["admin@test.com"],
    )
    assert fake_res.status_code == 400

    # Reject oversized > 5MB
    oversized = client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("big.png", BytesIO(VALID_PNG + b"0" * (5 * 1024 * 1024)), "image/png")},
        headers=tokens["admin@test.com"],
    )
    assert oversized.status_code == 413

    # Valid PNG upload succeeds & served statically
    up1 = client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("cover.png", BytesIO(VALID_PNG), "image/png")},
        headers=tokens["admin@test.com"],
    )
    assert up1.status_code == 200
    url1 = up1.json()["image_url"]
    assert url1.startswith("/uploads/rooms/")
    assert up1.json()["has_custom_photo"] is True
    file1 = ROOM_UPLOADS_DIR / url1.removeprefix("/uploads/rooms/")
    assert file1.is_file()

    served = client.get(url1)
    assert served.status_code == 200
    assert served.content == VALID_PNG

    # Replace with second valid JPEG removes old file
    valid_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
    up2 = client.post(
        f"/api/v1/rooms/{room_id}/photo",
        files={"file": ("cover2.jpg", BytesIO(valid_jpeg), "image/jpeg")},
        headers=tokens["admin@test.com"],
    )
    assert up2.status_code == 200
    url2 = up2.json()["image_url"]
    file2 = ROOM_UPLOADS_DIR / url2.removeprefix("/uploads/rooms/")
    assert url2 != url1
    assert not file1.exists()
    assert file2.is_file()

    # Delete photo clears override & removes file from disk
    dl = client.delete(f"/api/v1/rooms/{room_id}/photo", headers=tokens["admin@test.com"])
    assert dl.status_code == 200
    assert dl.json()["has_custom_photo"] is False
    assert not file2.exists()
