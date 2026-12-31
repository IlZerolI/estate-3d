from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import can_manage_property_db, get_current_user, get_optional_user
from app.db import get_db
from app.models import Appointment, AppointmentStatus, AgencyAgent, ListingStatus, Property, User
from app.schemas import AppointmentCreate, AppointmentRead, AppointmentUpdate
from app.security import throttle
from app.serializers import appointment_read
from app.utils import utcnow

router = APIRouter(prefix="/appointments", tags=["appointments"])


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


def _ensure_aware(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


@router.post("", response_model=AppointmentRead, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    throttle(request, "appointment", limit=5)
    property_ = _load_property_or_404(db, payload.property_id)
    if property_.status not in (ListingStatus.active, ListingStatus.reserved) and not (
        user is not None and can_manage_property_db(user, property_, db)
    ):
        raise HTTPException(status_code=404, detail="Property not found")
    start = _ensure_aware(payload.preferred_start)
    now = datetime.now(timezone.utc)
    if start < now + timedelta(minutes=60):
        raise HTTPException(status_code=422, detail="Preferred start must be at least one hour from now")
    if start > now + timedelta(days=90):
        raise HTTPException(status_code=422, detail="Preferred start must be within 90 days")
    appointment = Appointment(
        property_id=property_.id,
        user_id=user.id if user else None,
        name=payload.name.strip(),
        email=payload.email,
        phone=payload.phone,
        preferred_start=start,
        duration_minutes=payload.duration_minutes,
        message=payload.message.strip() if payload.message else None,
        status=AppointmentStatus.pending,
        assigned_agency_id=property_.agency_id,
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    return appointment_read(appointment, property_.title)


@router.get("/mine", response_model=list[AppointmentRead])
def my_appointments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    appointments = db.execute(
        select(Appointment).where(Appointment.user_id == user.id).order_by(Appointment.preferred_start.desc())
    ).scalars().all()
    return [
        appointment_read(appointment, db.get(Property, appointment.property_id).title if db.get(Property, appointment.property_id) else None)
        for appointment in appointments
    ]


@router.patch("/{appointment_id}", response_model=AppointmentRead)
def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.get(Appointment, appointment_id)
    if appointment is None:
        raise HTTPException(status_code=404, detail="Appointment not found")
    property_ = _load_property_or_404(db, appointment.property_id)
    if not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    if payload.status is not None:
        appointment.status = payload.status
    if payload.viewing_outcome is not None:
        appointment.viewing_outcome = payload.viewing_outcome
    if payload.assigned_agent_id is not None:
        agent = db.get(AgencyAgent, payload.assigned_agent_id)
        if agent is None or agent.agency_id != property_.agency_id:
            raise HTTPException(status_code=422, detail="Agent does not belong to the property agency")
        appointment.assigned_agent_id = agent.id
    from app.utils import audit

    audit(db, action="appointment.updated", entity_type="appointment", entity_id=appointment.id, actor=user, request=request)
    db.commit()
    db.refresh(appointment)
    return appointment_read(appointment, property_.title)