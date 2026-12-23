from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
UPLOADS_DIR = BACKEND_ROOT / "uploads"
ROOM_UPLOADS_DIR = UPLOADS_DIR / "rooms"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DATABASE_URL: str = "sqlite:///./hms.db"

    SECRET_KEY: str = "change-this-to-a-strong-random-64-char-secret-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,https://hms-frontend-fz3h.onrender.com"

    TAX_RATE: float = 12.0

    PAYMENT_PROVIDER: str = "razorpay"
    MOCK_PAYMENTS: bool = True
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""

    HOTEL_NAME: str = "Aurelia Grand Hotel"
    HOTEL_ADDRESS: str = "42 MG Road, Indiranagar, Bengaluru, Karnataka 560038"
    HOTEL_GSTIN: str = "29AABCA1234F1Z5"
    HOTEL_EMAIL: str = "concierge@aureliagrand.in"
    HOTEL_PHONE: str = "+91 80 4123 9900"

    # Password Reset & Optional SMTP Email Settings
    FRONTEND_URL: str = "http://localhost:5173"
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True
    EXPOSE_RESET_LINK_IN_DEV: bool = False

    # AI Concierge Chatbot (Google Gemini via google-genai SDK)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    @field_validator("DATABASE_URL")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        url = (value or "sqlite:///./hms.db").strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg2://" + url[len("postgresql://") :]
        return url

    @field_validator("PAYMENT_PROVIDER")
    @classmethod
    def normalize_provider(cls, value: str) -> str:
        val = (value or "razorpay").strip().lower()
        return val if val in {"razorpay", "stripe", "mock"} else "razorpay"

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [item.strip().rstrip("/") for item in self.CORS_ORIGINS.split(",") if item.strip()]
        # Always allow this project's deployed Render frontend origin alongside configured origins
        render_frontend = "https://hms-frontend-fz3h.onrender.com"
        if render_frontend not in origins:
            origins.append(render_frontend)
        return origins or ["http://localhost:5173"]

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.lower().startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
