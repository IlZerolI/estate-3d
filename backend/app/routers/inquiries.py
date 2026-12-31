from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import can_manage_property_db, get_current_user, get_optional_user, user_agency_ids
from app.db import get_db
from app.models import Inquiry, InquiryStatus, ListingStatus, Property, User
from app.schemas import InquiryCreate, InquiryRead, InquiryResponseUpdate, InquiryStatusUpdate
from app.security import throttle
from app.serializers import inquiry_read
from app.utils import utcnow

router = APIRouter(prefix="/inquiries", tags=["inquiries"])


def _load_property_or_404(db: Session, property_id: int) -> Property:
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    return property_


def _managed_property_or_403(db: Session, user: User, property_id: int) -> Property:
    property_ = _load_property_or_404(db, property_id)
    if not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    return property_


@router.post("", response_model=InquiryRead, status_code=status.HTTP_201_CREATED)
def create_inquiry(
    payload: InquiryCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    throttle(request, "inquiry", limit=5)
    if payload.website:
        raise HTTPException(status_code=422, detail="Submission rejected")
    property_ = _load_property_or_404(db, payload.property_id)
    if property_.status not in (ListingStatus.active, ListingStatus.reserved) and not (
        user is not None and can_manage_property_db(user, property_, db)
    ):
        raise HTTPException(status_code=404, detail="Property not found")
    inquiry = Inquiry(
        property_id=property_.id,
        user_id=user.id if user else None,
        name=payload.name.strip(),
        email=payload.email,
        phone=payload.phone,
        message=payload.message.strip(),
        preferred_date=payload.preferred_date,
        preferred_time_slot=payload.preferred_time_slot,
        status=InquiryStatus.new,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")[:300] if request.headers.get("user-agent") else None,
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return inquiry_read(inquiry, property_.title)


@router.get("/mine", response_model=list[InquiryRead])
def my_inquiries(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inquiries = db.execute(
        select(Inquiry).where(Inquiry.user_id == user.id).order_by(Inquiry.created_at.desc())
    ).scalars().all()
    return [inquiry_read(inquiry, db.get(Property, inquiry.property_id).title if db.get(Property, inquiry.property_id) else None) for inquiry in inquiries]


@router.patch("/{inquiry_id}/response", response_model=InquiryRead)
def respond_to_inquiry(
    inquiry_id: int,
    payload: InquiryResponseUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    if not can_manage_property_db(user, _load_property_or_404(db, inquiry.property_id), db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    inquiry.response_text = payload.response_text.strip()
    inquiry.status = InquiryStatus.responded
    inquiry.responded_by_id = user.id
    inquiry.responded_at = utcnow()
    from app.utils import audit

    audit(db, action="inquiry.responded", entity_type="inquiry", entity_id=inquiry.id, actor=user, request=request)
    db.commit()
    db.refresh(inquiry)
    property_ = db.get(Property, inquiry.property_id)
    return inquiry_read(inquiry, property_.title if property_ else None)


@router.patch("/{inquiry_id}/status", response_model=InquiryRead)
def update_inquiry_status(
    inquiry_id: int,
    payload: InquiryStatusUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    if not can_manage_property_db(user, _load_property_or_404(db, inquiry.property_id), db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    inquiry.status = payload.status
    if payload.response_text is not None:
        inquiry.response_text = payload.response_text.strip()
    if payload.status == InquiryStatus.responded and inquiry.responded_at is None:
        inquiry.responded_at = utcnow()
        inquiry.responded_by_id = user.id
    from app.utils import audit

    audit(db, action="inquiry.status_changed", entity_type="inquiry", entity_id=inquiry.id, actor=user, request=request)
    db.commit()
    db.refresh(inquiry)
    property_ = db.get(Property, inquiry.property_id)
    return inquiry_read(inquiry, property_.title if property_ else None)