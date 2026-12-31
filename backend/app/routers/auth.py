from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import get_current_user
from app.emailer import reset_link, send_email
from app.models import (
    Agency,
    AgencyAgent,
    EmailVerificationToken,
    PasswordResetToken,
    Profile,
    Property,
    User,
    UserRole,
)
from app.schemas import (
    LoginRequest,
    MessageResponse,
    ProfileUpdate,
    RegisterRequest,
    ResetPasswordRequest,
    Token,
    UserRead,
    VerifyEmailRequest,
)
from app.security import create_access_token, hash_token, hash_password, new_token, throttle, verify_password
from app.utils import audit, utcnow, validate_bh_phone

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_token(user: User, db: Session) -> Token:
    db.refresh(user)
    return Token(
        access_token=create_access_token(user.id, getattr(user.role, "value", user.role)),
        expires_in=settings.jwt_expiry_minutes * 60,
        user=UserRead.model_validate(user),
    )


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    throttle(request, "register", limit=10)
    email = payload.email.strip().lower()
    if not settings.allow_registration:
        raise HTTPException(status_code=403, detail="Registration is disabled")
    if db.execute(select(User).where(User.email == email)).scalars().first():
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    try:
        phone = validate_bh_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=phone,
        role=(
            UserRole.agency
            if payload.role == "agency"
            else UserRole.owner
            if payload.role == "owner"
            else UserRole.buyer
        ),
    )
    db.add(user)
    db.flush()

    if payload.role == "agency":
        if not payload.agency_name:
            raise HTTPException(status_code=422, detail="Agency name is required for agency accounts")
        base_slug = "".join(ch if ch.isalnum() else "-" for ch in payload.agency_name).strip("-").lower() or "agency"
        slug = base_slug
        counter = 2
        while db.execute(select(Agency).where(Agency.slug == slug)).first():
            slug = f"{base_slug}-{counter}"
            counter += 1
        agency = Agency(
            name=payload.agency_name.strip(),
            slug=slug,
            user_id=user.id,
            description="Registered on ESTATE 3D",
        )
        db.add(agency)
        db.flush()
        db.add(AgencyAgent(agency_id=agency.id, user_id=user.id, title="Agent"))

    db.add(Profile(user_id=user.id))
    db.flush()

    if settings.email_enabled:
        raw = new_token()
        db.add(
            EmailVerificationToken(
                user_id=user.id,
                token_hash=hash_token(raw),
                expires_at=utcnow() + timedelta(hours=24),
            )
        )
        audit(db, action="auth.register", entity_type="user", entity_id=user.id, actor=user, request=request)
        db.commit()
        send_email(
            user.email,
            "Verify your ESTATE 3D account",
            f"<p>Confirm your email address for your ESTATE 3D account.</p><p><a href='{settings.public_api_url}/verify-email?token={raw}'>Verify email</a></p>",
            f"Verify your email: {settings.public_api_url}/verify-email?token={raw}",
        )
        return Token(
            access_token="",
            token_type="bearer",
            expires_in=0,
            user=UserRead.model_validate(user),
        )

    # Development mode: verification is immediate so the demo is usable without SMTP.
    user.is_verified = True
    user.email_verified_at = utcnow()
    audit(db, action="auth.register", entity_type="user", entity_id=user.id, actor=user, details={"dev_mode": True}, request=request)
    db.commit()
    return _user_token(user, db)


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    throttle(request, "login", limit=15)
    user = db.execute(select(User).where(User.email == payload.email.strip().lower())).scalars().first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")
    if settings.email_enabled and not user.is_verified:
        raise HTTPException(status_code=403, detail="Please verify your email address before signing in")
    audit(db, action="auth.login", entity_type="user", entity_id=user.id, actor=user, request=request)
    db.commit()
    return _user_token(user, db)


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)):
    return UserRead.model_validate(user)


@router.patch("/profile", response_model=UserRead)
def update_profile(
    payload: ProfileUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        try:
            user.phone = validate_bh_phone(payload.phone)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    if user.profile is None:
        user.profile = __import__("app.models", fromlist=["Profile"]).Profile(user_id=user.id)
    for field in ("bio", "preferred_language", "preferred_currency", "default_city"):
        value = getattr(payload, field)
        if value is not None:
            setattr(user.profile, field, value)
    audit(db, action="auth.profile_update", entity_type="user", entity_id=user.id, actor=user, request=request)
    db.commit()
    db.refresh(user)
    return UserRead.model_validate(user)


@router.post("/forgot-password")
def forgot_password(payload: __import__("app.schemas", fromlist=["ForgotPasswordRequest"]).ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    throttle(request, "forgot-password", limit=5)
    user = db.execute(select(User).where(User.email == payload.email.strip().lower())).scalars().first()
    if user is None:
        return MessageResponse(message="If an account exists, reset instructions have been sent.")
    raw = new_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(raw),
            expires_at=utcnow() + timedelta(hours=1),
        )
    )
    sent = False
    dev_token = None
    if settings.email_enabled:
        sent = send_email(
            user.email,
            "Reset your ESTATE 3D password",
            f"<p>Reset your password. This link expires in one hour.</p><p><a href='{settings.public_api_url}/reset-password?token={raw}'>Reset password</a></p>",
            f"Reset your password: {settings.public_api_url}/reset-password?token={raw}",
        )
    else:
        dev_token = raw
    audit(db, action="auth.password_reset_request", entity_type="user", entity_id=user.id, actor=user, request=request)
    db.commit()
    return MessageResponse(
        message=(
            "If an account exists, reset instructions have been sent."
            if settings.email_enabled
            else "Development mode: no email provider configured, so a reset token is returned."
        ),
        detail={
            "email_sent": sent,
            "delivery_mode": "smtp" if settings.email_enabled else "development",
            "dev_reset_token": dev_token,
            "dev_reset_url": f"{settings.public_api_url}/reset-password?token={dev_token}" if dev_token else None,
        },
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    token_hash = hash_token(payload.token)
    record = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    ).first()
    if record is None or record.used_at is not None or record.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="Reset link is invalid or has expired")
    user = db.get(User, record.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=400, detail="Reset link is invalid or has expired")
    user.password_hash = hash_password(payload.new_password)
    record.used_at = utcnow()
    for other in db.execute(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None)
        )
    ).all():
        other.used_at = utcnow()
    audit(db, action="auth.password_reset", entity_type="user", entity_id=user.id, actor=None, request=request)
    db.commit()
    return MessageResponse(message="Password updated. You can sign in with your new password.")


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(payload: VerifyEmailRequest, request: Request, db: Session = Depends(get_db)):
    record = db.execute(
        select(EmailVerificationToken).where(EmailVerificationToken.token_hash == hash_token(payload.token))
    ).first()
    if record is None or record.used_at is not None or record.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="Verification link is invalid or has expired")
    user = db.get(User, record.user_id)
    if user is None:
        raise HTTPException(status_code=400, detail="Verification link is invalid or has expired")
    user.is_verified = True
    user.email_verified_at = utcnow()
    record.used_at = utcnow()
    audit(db, action="auth.email_verified", entity_type="user", entity_id=user.id, actor=user, request=request)
    db.commit()
    return MessageResponse(message="Email verified. You can sign in now.")


@router.post("/logout", response_model=MessageResponse)
def logout(user: User = Depends(__import__("app.deps", fromlist=["get_current_user"]).get_current_user)):
    """Stateless JWT: the client discards the token. Kept for explicit UX."""
    return MessageResponse(message="Signed out.")