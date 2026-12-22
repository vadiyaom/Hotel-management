from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

import app.models  # noqa: F401 - ensures all ORM models register with Base.metadata
from app.api.v1.router import api_router
from app.core.config import ROOM_UPLOADS_DIR, UPLOADS_DIR, settings
from app.core.database import Base, engine
from app.core.exceptions import AppException


def _ensure_schema_columns():
    inspector = inspect(engine)
    with engine.begin() as conn:
        if inspector.has_table("payments"):
            cols = {c["name"] for c in inspector.get_columns("payments")}
            if "method_detail" not in cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN method_detail VARCHAR(120)"))
        if inspector.has_table("rooms"):
            cols = {c["name"] for c in inspector.get_columns("rooms")}
            if "image_url" not in cols:
                conn.execute(text("ALTER TABLE rooms ADD COLUMN image_url VARCHAR(500)"))
        if inspector.has_table("room_types"):
            cols = {c["name"] for c in inspector.get_columns("room_types")}
            if "gallery_images_json" not in cols:
                conn.execute(
                    text("ALTER TABLE room_types ADD COLUMN gallery_images_json TEXT DEFAULT '[]'")
                )


ROOM_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ROOM_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _ensure_schema_columns()
    yield


app = FastAPI(
    title="Hotel Management System (HMS) API",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(AppException)
async def app_exception_handler(_request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "code": exc.code},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    code_map = {
        400: "BAD_REQUEST",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        409: "CONFLICT",
    }
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": str(exc.detail),
            "code": code_map.get(exc.status_code, "HTTP_ERROR"),
        },
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    messages = []
    for err in exc.errors():
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "body")
        msg = err.get("msg", "Invalid value")
        messages.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(
        status_code=422,
        content={
            "detail": "; ".join(messages) or "Validation error.",
            "code": "VALIDATION_ERROR",
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected internal server error occurred.",
            "code": "INTERNAL_ERROR",
        },
    )


@app.get("/api/v1/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.HOTEL_NAME,
        "mock_payments": settings.MOCK_PAYMENTS,
        "payment_provider": settings.PAYMENT_PROVIDER,
    }


app.include_router(api_router, prefix="/api/v1")
