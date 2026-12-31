from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AuditEvent, Property, User


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def validate_bh_phone(phone: str | None) -> str | None:
    """Normalize and validate a Bosnia and Herzegovina phone number.

    Accepts +387 / 00387 / 0 local prefixes and requires a 9-digit national
    number. Returns the canonical +387 form or raises ValueError.
    """
    if phone is None:
        return None
    raw = phone.strip()
    if not raw:
        return None
    digits = re.sub(r"[^\d+]", "", raw)
    if digits.startswith("00387"):
        digits = "387" + digits[5:]
    elif digits.startswith("+387"):
        digits = "387" + digits[4:]
    if digits.startswith("387"):
        national = digits[3:]
    elif digits.startswith("0"):
        national = digits[1:]
    else:
        national = digits
    if not re.fullmatch(r"\d{9}", national):
        raise ValueError("Enter a valid Bosnia and Herzegovina phone number (9 digits after +387).")
    return f"+387{national}"


def slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    ascii_only = normalized.encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_only).strip("-").lower()
    return slug or "item"


def unique_slug(db: Session, model: Any, base: str, column: str = "slug") -> str:
    candidate = base[:200]
    exists = db.execute(select(model).where(getattr(model, column) == candidate)).first()
    if not exists:
        return candidate
    counter = 2
    while True:
        candidate = f"{base[:190]}-{counter}"
        exists = db.execute(select(model).where(getattr(model, column) == candidate)).first()
        if not exists:
            return candidate
        counter += 1


def next_reference(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"E3D-{year}-"
    last = db.execute(
        select(func.max(Property.reference)).where(Property.reference.like(prefix + "%"))
    ).scalar()
    if last and "-" in last:
        try:
            sequence = int(last.split("-")[-1]) + 1
        except ValueError:
            sequence = 1
    else:
        sequence = 1
    return f"{prefix}{sequence:04d}"


def audit(
    db: Session,
    *,
    action: str,
    entity_type: str,
    entity_id: int | None,
    actor: User | None,
    details: dict[str, Any] | None = None,
    request: Request | None = None,
) -> None:
    db.add(
        AuditEvent(
            actor_user_id=actor.id if actor else None,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details_json=_dumps(details),
            ip_address=request.client.host if request and request.client else None,
            user_agent=request.headers.get("user-agent") if request else None,
        )
    )


def _dumps(value: Any) -> str | None:
    import json

    if value is None:
        return None
    return json.dumps(value, default=str, ensure_ascii=False)


def require_owner_or_admin(user: User) -> None:
    if user.role not in (UserRole.owner, UserRole.admin):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owners only")