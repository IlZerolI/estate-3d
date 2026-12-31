from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from urllib.parse import quote

from app.config import settings

logger = logging.getLogger("estate3d.email")


def send_email(to: str, subject: str, html: str, text: str | None = None) -> bool:
    """Send mail only when SMTP is configured.

    Returns False (and logs) when no provider is configured so callers never
    claim delivery that did not happen.
    """
    if not settings.email_enabled or not settings.smtp_host:
        logger.info("Email disabled; not delivered to %s: %s", to, subject)
        return False
    try:
        message = EmailMessage()
        message["From"] = settings.email_from
        message["To"] = to
        message["Subject"] = subject
        message.set_content(text or html)
        message.add_alternative(html, subtype="html")
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password or "")
            smtp.send_message(message)
        logger.info("Email delivered to %s", to)
        return True
    except Exception:  # pragma: no cover - depends on external mail provider
        logger.exception("Failed to send email to %s", to)
        return False


def reset_link(token: str) -> str:
    return f"{settings.public_api_url}/reset-password?token={quote(token)}"