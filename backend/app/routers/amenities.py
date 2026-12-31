from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Amenity
from app.schemas import AmenityRead

router = APIRouter(prefix="/amenities", tags=["amenities"])


@router.get("", response_model=list[AmenityRead])
def list_amenities(db: Session = Depends(get_db)):
    return (
        db.query(Amenity)
        .filter(Amenity.is_active.is_(True))
        .order_by(Amenity.category, Amenity.name_bs)
        .all()
    )