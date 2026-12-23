import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def smtp_configured() -> bool:
    return bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD)


def send_password_reset_email(to_email: str, full_name: str, reset_url: str) -> str:
    """Send password reset email via SMTP when configured; otherwise log link server-side."""
    if not smtp_configured():
        logger.warning(
            "SMTP not configured — password reset link generated for %s: %s",
            to_email,
            reset_url,
        )
        return "log"

    sender = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg = EmailMessage()
    msg["Subject"] = f"Reset your {settings.HOTEL_NAME} password"
    msg["From"] = sender
    msg["To"] = to_email

    plain = (
        f"Hi {full_name},\n\n"
        f"We received a request to reset your password for {settings.HOTEL_NAME}.\n"
        f"Open this link within {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes to choose a new password:\n\n"
        f"{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )
    html = f"""
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#1e1b4b;margin:0 0 12px;">{settings.HOTEL_NAME}</h2>
      <p style="color:#334155;font-size:14px;">Hi {full_name},</p>
      <p style="color:#334155;font-size:14px;line-height:1.5;">
        We received a request to reset your password. Click the button below within
        <strong>{settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes</strong> to set a new password.
      </p>
      <p style="margin:24px 0;">
        <a href="{reset_url}" style="background:#4f46e5;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Reset Password
        </a>
      </p>
      <p style="color:#64748b;font-size:12px;">
        Or copy this link into your browser:<br/>
        <span style="word-break:break-all;">{reset_url}</span>
      </p>
      <p style="color:#94a3b8;font-size:12px;margin-top:20px;">
        If you did not request this change, you can safely ignore this email.
      </p>
    </div>
    """
    msg.set_content(plain)
    msg.add_alternative(html, subtype="html")

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)
    return "smtp"
