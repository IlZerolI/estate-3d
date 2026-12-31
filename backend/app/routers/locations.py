from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import ListingStatus, Location, Property
from app.schemas import LocationCreate, LocationRead, LocationUpdate
router = APIRouter(prefix="/locations", tags=["locations"])

PUBLIC_STATUSES = (ListingStatus.active, ListingStatus.reserved)



@router.get("/cities")
def cities(db: Session = Depends(get_db)):
    rows = db.execute(
        select(Location.city, func.count(Property.id))
        .join(Property, Property.location_id == Location.id)
        .where(Property.status.in_(PUBLIC_STATUSES))
        .group_by(Location.city)
        .order_by(Location.city)
    ).all()
    return [{"city": city, "property_count": count} for city, count in rows]


@router.get("/neighborhoods")
def neighborhoods(
    db: Session = Depends(get_db),
    city: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
):
    stmt = (
        select(Location.municipality, Location.neighborhood, func.count(Property.id))
        .join(Property, Property.location_id == Location.id)
        .where(Property.status.in_(PUBLIC_STATUSES))
        .group_by(Location.municipality, Location.neighborhood)
        .order_by(Location.municipality, Location.neighborhood)
        .limit(limit)
    )
    if city:
        stmt = stmt.where(Location.city.ilike(f"%{city}%"))
    rows = db.execute(stmt).all()
    return [
        {"municipality": municipality, "neighborhood": neighborhood, "property_count": count}
        for municipality, neighborhood, count in rows
    ]


@router.get("", response_model=list[LocationRead])
def list_locations(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, max_length=120),
    city: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
):
    stmt = select(Location).order_by(Location.city, Location.municipality, Location.neighborhood).limit(limit)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                Location.city.ilike(like),
                Location.municipality.ilike(like),
                Location.neighborhood.ilike(like),
            )
        )
    if city:
        stmt = stmt.where(Location.city.ilike(city))
    return db.execute(stmt).scalars().all()


@router.get("/{location_id}", response_model=LocationRead)
def get_location(location_id: int, db: Session = Depends(get_db)):
    location = db.get(Location, location_id)
    if location is None:
        raise HTTPException(status_code=404, detail="Location not found")
    return location