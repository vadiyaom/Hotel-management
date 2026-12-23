import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_role,
    verify_password,
)
from app.models.password_reset import PasswordResetToken
from app.models.user import User
from app.schemas.user import (
    AdminUserUpdate,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    MessageResponse,
    ResetPasswordRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
    UserUpdate,
)
from app.services.email_service import send_password_reset_email

auth_router = APIRouter(prefix="/auth", tags=["Auth"])
guests_router = APIRouter(prefix="/guests", tags=["Guests"])
users_router = APIRouter(prefix="/users", tags=["Users"])


@auth_router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise AppException(409, "An account with this email already exists.", "EMAIL_EXISTS")

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone,
        address=payload.address,
        gstin=payload.gstin.upper() if payload.gstin else None,
        password_hash=hash_password(payload.password),
        role="guest",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.role)
    return TokenResponse(access_token=token, user=user)


@auth_router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise AppException(401, "Invalid email or password.", "INVALID_CREDENTIALS")
    if not user.is_active:
        raise AppException(403, "This account has been deactivated.", "ACCOUNT_DISABLED")

    token = create_access_token(user.id, user.role)
    return TokenResponse(access_token=token, user=user)


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _resolve_frontend_base(request: Request) -> str:
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    if origin and origin in settings.cors_origins_list:
        return origin
    return settings.FRONTEND_URL.strip().rstrip("/")


@auth_router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    generic_msg = "If an account exists for that email, a password reset link has been sent."
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
    if not user:
        return ForgotPasswordResponse(message=generic_msg)

    now = datetime.now(timezone.utc)
    # Invalidate any previously issued unused tokens for this user
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({PasswordResetToken.used_at: now}, synchronize_session=False)

    raw_token = secrets.token_urlsafe(32)
    expires_at = now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_reset_token(raw_token),
            expires_at=expires_at,
        )
    )
    db.commit()

    reset_url = f"{_resolve_frontend_base(request)}/reset-password?token={raw_token}"
    try:
        send_password_reset_email(user.email, user.full_name, reset_url)
    except Exception:
        # Do not leak mail-transport errors or account existence to callers
        pass

    return ForgotPasswordResponse(
        message=generic_msg,
        dev_reset_url=reset_url if settings.EXPOSE_RESET_LINK_IN_DEV else None,
    )


@auth_router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    token_hash = _hash_reset_token(payload.token.strip())
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )
    if not record or record.used_at is not None:
        raise AppException(400, "Invalid or already used password reset link.", "INVALID_RESET_TOKEN")

    now = datetime.now(timezone.utc)
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise AppException(400, "This password reset link has expired. Please request a new one.", "EXPIRED_RESET_TOKEN")

    user = db.query(User).filter(User.id == record.user_id, User.is_active.is_(True)).first()
    if not user:
        raise AppException(400, "Invalid password reset request.", "INVALID_RESET_TOKEN")

    user.password_hash = hash_password(payload.new_password)
    record.used_at = now
    db.commit()
    return MessageResponse(message="Password has been reset successfully. You can now sign in.")


@auth_router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


def _apply_profile_update(user: User, payload: UserUpdate, db: Session) -> User:
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.address is not None:
        user.address = payload.address
    if payload.gstin is not None:
        user.gstin = payload.gstin.strip().upper() or None
    db.commit()
    db.refresh(user)
    return user


@auth_router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _apply_profile_update(current_user, payload, db)


# Compatibility alias used by frontend GuestProfilePage
@guests_router.patch("/me", response_model=UserResponse)
def update_guest_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _apply_profile_update(current_user, payload, db)


@guests_router.get("/me", response_model=UserResponse)
def get_guest_me(current_user: User = Depends(get_current_user)):
    return current_user


@users_router.get("", response_model=List[UserResponse])
@users_router.get("/", response_model=List[UserResponse], include_in_schema=False)
def list_users(
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    return db.query(User).order_by(User.created_at.desc()).all()


@users_router.patch("/{user_id}", response_model=UserResponse)
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdate,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppException(404, "User not found.", "USER_NOT_FOUND")
    if payload.role is not None:
        norm = payload.role.strip().lower()
        if norm not in {"admin", "staff", "guest"}:
            raise AppException(400, "Invalid role. Must be admin, staff, or guest.", "INVALID_ROLE")
        user.role = norm
    if payload.is_active is not None:
        user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return user
