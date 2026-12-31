from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_current_user, user_agency_ids
from app.db import get_db
from app.models import Comparison, ComparisonItem, ListingStatus, Property, User
from app.schemas import ComparisonCreate, ComparisonItemAdd, ComparisonRead
from app.serializers import comparison_read, property_summary

router = APIRouter(prefix="/comparisons", tags=["comparisons"])

PUBLIC_STATUSES = (ListingStatus.active, ListingStatus.reserved)
MAX_ITEMS = 4


def _load_comparable(db: Session, user: User, property_id: int) -> Property:
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    if property_.status not in PUBLIC_STATUSES and not (
        property_.owner_user_id == user.id
        or (property_.agency_id is not None and property_.agency_id in user_agency_ids(user, db))
        or user.role == "admin"
    ):
        raise HTTPException(status_code=404, detail="Property not found")
    return property_


def _owned_comparison(db: Session, user: User, comparison_id: int) -> Comparison:
    comparison = db.get(Comparison, comparison_id)
    if comparison is None or comparison.user_id != user.id:
        raise HTTPException(status_code=404, detail="Comparison not found")
    return comparison


def _with_properties(db: Session, comparison: Comparison) -> ComparisonRead:
    items = db.execute(
        select(ComparisonItem).where(ComparisonItem.comparison_id == comparison.id)
    ).scalars().all()
    properties = [db.get(Property, item.property_id) for item in items if db.get(Property, item.property_id)]
    return comparison_read(comparison, properties)


@router.get("", response_model=list[ComparisonRead])
def list_comparisons(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    comparisons = db.execute(
        select(Comparison).where(Comparison.user_id == user.id).order_by(Comparison.created_at.desc())
    ).scalars().all()
    return [_with_properties(db, comparison) for comparison in comparisons]


@router.post("", response_model=ComparisonRead, status_code=status.HTTP_201_CREATED)
def create_comparison(payload: ComparisonCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    unique_ids = list(dict.fromkeys(payload.property_ids))
    if len(unique_ids) < 2:
        raise HTTPException(status_code=422, detail="Select at least two properties to compare")
    if len(unique_ids) > MAX_ITEMS:
        raise HTTPException(status_code=422, detail="You can compare at most four properties")
    properties = [_load_comparable(db, user, property_id) for property_id in unique_ids]
    comparison = Comparison(user_id=user.id, name=payload.name.strip() or "Comparison")
    db.add(comparison)
    db.flush()
    for property_ in properties:
        db.add(ComparisonItem(comparison_id=comparison.id, property_id=property_.id))
    db.commit()
    db.refresh(comparison)
    return _with_properties(db, comparison)


@router.get("/{comparison_id}", response_model=ComparisonRead)
def get_comparison(comparison_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _with_properties(db, _owned_comparison(db, user, comparison_id))


@router.post("/{comparison_id}/properties", response_model=ComparisonRead)
def add_item(
    comparison_id: int,
    payload: ComparisonItemAdd,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comparison = _owned_comparison(db, user, comparison_id)
    count = db.execute(
        select(ComparisonItem).where(ComparisonItem.comparison_id == comparison.id)
    ).scalars().all()
    if len(count) >= MAX_ITEMS:
        raise HTTPException(status_code=422, detail=f"You can compare at most {MAX_ITEMS} properties")
    property_ = _load_comparable(db, user, payload.property_id)
    exists = db.execute(
        select(ComparisonItem).where(
            ComparisonItem.comparison_id == comparison.id, ComparisonItem.property_id == property_.id
        )
    ).first()
    if exists is None:
        db.add(ComparisonItem(comparison_id=comparison.id, property_id=property_.id))
        db.commit()
    return _with_properties(db, comparison)


@router.delete("/{comparison_id}/properties/{property_id}")
def remove_item(
    comparison_id: int,
    property_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comparison = _owned_comparison(db, user, comparison_id)
    item = db.execute(
        select(ComparisonItem).where(
            ComparisonItem.comparison_id == comparison.id, ComparisonItem.property_id == property_id
        )
    ).first()
    if item is not None:
        db.delete(item)
        db.commit()
    return _with_properties(db, comparison)


@router.delete("/{comparison_id}")
def delete_comparison(comparison_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    comparison = _owned_comparison(db, user, comparison_id)
    db.delete(comparison)
    db.commit()
    return {"deleted": True}