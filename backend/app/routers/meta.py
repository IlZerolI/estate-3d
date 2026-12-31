from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.config import settings
from app.db import get_db
from app.models import PlatformSetting

router = APIRouter(tags=["meta"])


@router.get("/health")
def health():
    return {"status": "ok", "app": "ESTATE 3D API", "environment": settings.environment}


@router.get("/meta/config")
def config(db: Session = Depends(get_db)):
    rate_setting = db.get(PlatformSetting, "eur_per_bam")
    rate_updated = db.get(PlatformSetting, "eur_rate_updated_at")
    rate = settings.eur_per_bam
    updated = settings.eur_rate_updated_at
    if rate_setting is not None:
        try:
            rate = float(rate_setting.value)
        except (TypeError, ValueError):
            rate = None
    if rate_updated is not None:
        updated = rate_updated.value
    return {
        "app_name": "ESTATE 3D",
        "primary_currency": "BAM",
        "eur_per_bam": rate,
        "eur_rate_updated_at": updated,
        "map_style_url": settings.map_style_url,
        "maplibre_token": settings.maplibre_token,
        "email_enabled": settings.email_enabled,
        "registration_enabled": settings.allow_registration,
    }