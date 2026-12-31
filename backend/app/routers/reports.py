from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Property, Report, ReportStatus
from app.schemas import ReportCreate
from app.security import throttle
from app.utils import audit

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_report(payload: ReportCreate, request: Request, db: Session = Depends(get_db)):
    throttle(request, "report", limit=5)
    if payload.website:
        raise HTTPException(status_code=422, detail="Submission rejected")
    property_ = db.get(Property, payload.property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    report = Report(
        property_id=property_.id,
        reporter_name=payload.reporter_name.strip(),
        reporter_email=payload.reporter_email,
        reporter_phone=payload.reporter_phone,
        reason=payload.reason,
        description=payload.description.strip(),
        status=ReportStatus.open,
    )
    db.add(report)
    audit(db, action="report.create", entity_type="report", entity_id=report.id, actor=None, request=request)
    db.commit()
    db.refresh(report)
    return {"id": report.id, "status": getattr(report.status, "value", report.status)}