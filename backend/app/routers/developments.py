from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Development
from app.schemas import DevelopmentDetail, DevelopmentSummary
from app.serializers import development_detail, development_summary

router = APIRouter(prefix="/developments", tags=["developments"])


@router.get("", response_model=list[DevelopmentSummary])
def list_developments(db: Session = Depends(get_db)):
    developments = db.execute(select(Development).order_by(Development.created_at.desc())).scalars().all()
    return [development_summary(item) for item in developments]


@router.get("/{slug}", response_model=DevelopmentDetail)
def get_development(slug: str, db: Session = Depends(get_db)):
    development = db.execute(select(Development).where(Development.slug == slug)).scalars().first()
    if development is None:
        raise HTTPException(status_code=404, detail="Development not found")
    return development_detail(development)