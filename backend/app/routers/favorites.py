from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_current_user
from app.db import get_db
from app.models import Favorite, ListingStatus, Property, User
from app.schemas import FavoritePage, PropertySummary
from app.serializers import property_summary

router = APIRouter(prefix="/favorites", tags=["favorites"])

PUBLIC_STATUSES = (ListingStatus.active, ListingStatus.reserved)


def _load_visible(db: Session, user: User, property_id: int) -> Property:
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    if property_.status not in PUBLIC_STATUSES and not (
        property_.owner_user_id == user.id
        or (property_.agency_id is not None and _agency_ids(db, user) and property_.agency_id in _agency_ids(db, user))
        or user.role == "admin"
    ):
        raise HTTPException(status_code=404, detail="Property not found")
    return property_


def _agency_ids(db: Session, user: User) -> list[int]:
    from app.deps import user_agency_ids

    return user_agency_ids(user, db)


@router.get("", response_model=FavoritePage)
def list_favorites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    favorites = (
        db.execute(
            select(Favorite)
            .where(Favorite.user_id == user.id)
            .order_by(Favorite.created_at.desc())
        )
        .scalars()
        .all()
    )
    items = [property_summary(favorite.property) for favorite in favorites if favorite.property is not None]
    return FavoritePage(items=items, total=len(items))


@router.post("/{property_id}")
def add_favorite(property_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    property_ = _load_visible(db, user, property_id)
    existing = db.execute(
        select(Favorite).where(Favorite.user_id == user.id, Favorite.property_id == property_id)
    ).first()
    if existing is None:
        db.add(Favorite(user_id=user.id, property_id=property_id))
        db.commit()
    return {"is_favorite": True, "property_id": property_id}


@router.delete("/{property_id}")
def remove_favorite(property_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    favorite = db.execute(
        select(Favorite).where(Favorite.user_id == user.id, Favorite.property_id == property_id)
    ).scalars().first()
    if favorite is not None:
        db.delete(favorite)
        db.commit()
    return {"is_favorite": False, "property_id": property_id}