import json
import os
from datetime import date, timedelta

# Configure isolated test environment BEFORE importing app modules
os.environ["DATABASE_URL"] = "sqlite:///./test_hms.db"
os.environ["MOCK_PAYMENTS"] = "true"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-hmac-verification"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.coupon import Coupon
from app.models.room import Room, RoomType
from app.models.user import User

TEST_DB_URL = "sqlite:///./test_hms.db"
engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        admin = User(
            full_name="Test Admin",
            email="admin@test.com",
            password_hash=hash_password("Password@123"),
            role="admin",
        )
        staff = User(
            full_name="Test Staff",
            email="staff@test.com",
            password_hash=hash_password("Password@123"),
            role="staff",
        )
        guest = User(
            full_name="Test Guest",
            email="guest@test.com",
            gstin="29ABCDE1234F1Z5",
            password_hash=hash_password("Password@123"),
            role="guest",
        )
        other_guest = User(
            full_name="Other Guest",
            email="other@test.com",
            password_hash=hash_password("Password@123"),
            role="guest",
        )
        db.add_all([admin, staff, guest, other_guest])
        db.flush()

        rt_deluxe = RoomType(
            name="Deluxe King",
            description="Test deluxe room",
            base_price=5000.0,
            max_guests=2,
            amenities_json=json.dumps(["Wi-Fi", "AC"]),
        )
        rt_suite = RoomType(
            name="Family Suite",
            description="Test family suite",
            base_price=9000.0,
            max_guests=4,
            amenities_json=json.dumps(["Wi-Fi", "Breakfast"]),
        )
        db.add_all([rt_deluxe, rt_suite])
        db.flush()

        db.add_all(
            [
                Room(room_number="101", room_type_id=rt_deluxe.id, floor=1, price_per_night=5000.0, status="AVAILABLE"),
                Room(room_number="201", room_type_id=rt_suite.id, floor=2, price_per_night=9000.0, status="AVAILABLE"),
                Room(room_number="202", room_type_id=rt_suite.id, floor=2, price_per_night=9000.0, status="CLEANING"),
            ]
        )

        db.add_all(
            [
                Coupon(
                    code="WELCOME15",
                    description="15% off up to 2000",
                    discount_type="PERCENT",
                    discount_value=15.0,
                    min_amount=3000.0,
                    max_discount=2000.0,
                    valid_until=date.today() + timedelta(days=30),
                    usage_limit=50,
                    used_count=0,
                    is_active=True,
                ),
                Coupon(
                    code="EXPIRED10",
                    description="Expired",
                    discount_type="PERCENT",
                    discount_value=10.0,
                    min_amount=0.0,
                    valid_until=date.today() - timedelta(days=2),
                    is_active=True,
                ),
            ]
        )
        db.commit()
    finally:
        db.close()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def auth_headers(email: str, role: str, user_id: int):
    token = create_access_token(user_id, role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def tokens():
    db = TestingSessionLocal()
    try:
        mapping = {}
        for u in db.query(User).all():
            mapping[u.email] = {"Authorization": f"Bearer {create_access_token(u.id, u.role)}"}
        return mapping
    finally:
        db.close()
