from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.deps import get_current_user, get_optional_user, user_agency_ids
from app.db import get_db
from app.models import (
    AssetKind,
    Location,

    Favorite,
    Inquiry,
    ListingStatus,
    Property,
    PropertyAmenity,
    PropertyAsset,
    PropertyType,
    PropertyView,
    TransactionType,
    User,
)
from app.schemas import PropertyDetail, PropertyPage
from app.serializers import property_detail, property_summary

router = APIRouter(prefix="/properties", tags=["properties"])

PUBLIC_STATUSES = (ListingStatus.active, ListingStatus.reserved)


def _conditions(
    *,
    q: str | None,
    city: str | None,
    municipality: str | None,
    neighborhood: str | None,
    property_types: list[PropertyType] | None,
    transaction_types: list[TransactionType] | None,
    min_price: float | None,
    max_price: float | None,
    min_bedrooms: int | None,
    min_area: float | None,
    max_area: float | None,
    floor: int | None,
    min_floor: int | None,
    max_floor: int | None,
    max_age: int | None,
    furnished: bool | None,
    parking: bool | None,
    elevator: bool | None,
    balcony: bool | None,
    terrace: bool | None,
    heating: list[str] | None,
    new_construction: bool | None,
    verified: bool | None,
    has_3d: bool | None,
    status_: str | None,
    sw_lat: float | None,
    sw_lng: float | None,
    ne_lat: float | None,
    ne_lng: float | None,
    with_coordinates: bool | None,
) -> list:
    if status_ and status_ != "all":
        statuses = (ListingStatus(status_),)
    else:
        statuses = PUBLIC_STATUSES
    conditions = [Property.status.in_(statuses)]

    if q:
        like = f"%{q.strip()}%"
        conditions.append(
            or_(
                Property.title.ilike(like),
                Property.description.ilike(like),
                Property.address_line.ilike(like),
            )
        )
    if city:
        conditions.append(Location.city.ilike(city.strip()))
    if municipality:
        conditions.append(Location.municipality.ilike(municipality.strip()))
    if neighborhood:
        conditions.append(Location.neighborhood.ilike(neighborhood.strip()))
    if property_types:
        conditions.append(
            Property.property_type.in_([getattr(item, "value", item) for item in property_types])
        )
    if transaction_types:
        conditions.append(
            Property.transaction_type.in_([getattr(item, "value", item) for item in transaction_types])
        )
    if min_price is not None:
        conditions.append(Property.price >= min_price)
    if max_price is not None:
        conditions.append(Property.price <= max_price)
    if min_bedrooms is not None:
        conditions.append(Property.bedrooms >= min_bedrooms)
    if min_area is not None:
        conditions.append(Property.area_m2 >= min_area)
    if max_area is not None:
        conditions.append(Property.area_m2 <= max_area)
    if floor is not None:
        conditions.append(Property.floor_level == floor)
    if min_floor is not None:
        conditions.append(Property.floor_level >= min_floor)
    if max_floor is not None:
        conditions.append(Property.floor_level <= max_floor)
    if max_age is not None:
        conditions.append(Property.building_age_years <= max_age)
    if furnished is not None:
        conditions.append(Property.furnished == furnished)
    if parking is not None:
        conditions.append(Property.parking == parking)
    if elevator is not None:
        conditions.append(Property.elevator == elevator)
    if balcony is not None:
        conditions.append(Property.balcony == balcony)
    if terrace is not None:
        conditions.append(Property.terrace == terrace)
    if new_construction is not None:
        conditions.append(Property.new_construction == new_construction)
    if verified is not None:
        conditions.append(Property.verified == verified)
    if heating:
        conditions.append(Property.heating.in_([getattr(item, "value", item) for item in heating]))
    model_asset = and_(PropertyAsset.kind == AssetKind.model, PropertyAsset.is_active.is_(True))
    if has_3d is True:
        conditions.append(Property.assets.any(model_asset))
    elif has_3d is False:
        conditions.append(~Property.assets.any(model_asset))
    if sw_lat is not None and ne_lat is not None and sw_lng is not None and ne_lng is not None:
        conditions.append(Property.latitude.between(sw_lat, ne_lat))
        conditions.append(Property.longitude.between(sw_lng, ne_lng))
    if with_coordinates is True:
        conditions.append(Property.latitude.is_not(None))
        conditions.append(Property.longitude.is_not(None))
    elif with_coordinates is False:
        conditions.append(Property.latitude.is_(None))
        conditions.append(Property.longitude.is_(None))
    return conditions


def _base_query(conditions: list):
    return select(Property).join(Property.location).where(*conditions)


def _paginated(db: Session, conditions: list, *, page: int, page_size: int, sort: str, q: str | None) -> PropertyPage:
    base = _base_query(conditions)
    total = db.execute(select(func.count()).select_from(base.subquery())).scalar() or 0
    pages = max(1, (total + page_size - 1) // page_size)
    page = min(max(1, page), pages)
    if sort == "price_asc":
        order = [Property.price.asc()]
    elif sort == "price_desc":
        order = [Property.price.desc()]
    elif sort == "area_asc":
        order = [Property.area_m2.asc()]
    elif sort == "area_desc":
        order = [Property.area_m2.desc()]
    elif sort == "relevance" and q:
        order = [case((Property.title.ilike(f"%{q.strip()}%"), 0), else_=1), Property.created_at.desc()]
    else:
        order = [Property.created_at.desc()]
    rows = db.execute(
        base.options(
            selectinload(Property.images),
            selectinload(Property.assets),
        )
        .order_by(*order)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()
    return PropertyPage(
        items=[property_summary(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
        has_next=page < pages,
    )


@router.get("", response_model=PropertyPage)
def list_properties(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, max_length=120),
    city: str | None = None,
    municipality: str | None = None,
    neighborhood: str | None = None,
    property_types: list[PropertyType] | None = Query(default=None),
    transaction_types: list[TransactionType] | None = Query(default=None),
    min_price: float | None = None,
    max_price: float | None = None,
    min_bedrooms: int | None = None,
    min_area: float | None = None,
    max_area: float | None = None,
    floor: int | None = None,
    min_floor: int | None = None,
    max_floor: int | None = None,
    max_age: int | None = None,
    furnished: bool | None = None,
    parking: bool | None = None,
    elevator: bool | None = None,
    balcony: bool | None = None,
    terrace: bool | None = None,
    heating: list[str] | None = Query(default=None),
    new_construction: bool | None = None,
    verified: bool | None = None,
    has_3d: bool | None = None,
    status_: str | None = Query(default=None, alias="status"),
    sort: str = "newest",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=60),
    sw_lat: float | None = None,
    sw_lng: float | None = None,
    ne_lat: float | None = None,
    ne_lng: float | None = None,
    with_coordinates: bool | None = None,
):
    conditions = _conditions(
        q=q,
        city=city,
        municipality=municipality,
        neighborhood=neighborhood,
        property_types=property_types,
        transaction_types=transaction_types,
        min_price=min_price,
        max_price=max_price,
        min_bedrooms=min_bedrooms,
        min_area=min_area,
        max_area=max_area,
        floor=floor,
        min_floor=min_floor,
        max_floor=max_floor,
        max_age=max_age,
        furnished=furnished,
        parking=parking,
        elevator=elevator,
        balcony=balcony,
        terrace=terrace,
        heating=heating,
        new_construction=new_construction,
        verified=verified,
        has_3d=has_3d,
        status_=status_,
        sw_lat=sw_lat,
        sw_lng=sw_lng,
        ne_lat=ne_lat,
        ne_lng=ne_lng,
        with_coordinates=with_coordinates,
    )
    return _paginated(db, conditions, page=page, page_size=page_size, sort=sort, q=q)


_DETAIL_OPTIONS = (
    joinedload(Property.location),
    joinedload(Property.owner_user),
    joinedload(Property.agency),
    selectinload(Property.images),
    selectinload(Property.assets),
    selectinload(Property.rooms),
    selectinload(Property.amenities).selectinload(PropertyAmenity.amenity),
)


def _load_property(db: Session, slug_or_reference: str) -> Property | None:
    return db.execute(
        select(Property).options(*_DETAIL_OPTIONS).where(
            or_(Property.slug == slug_or_reference, Property.reference == slug_or_reference)
        )
    ).scalars().first()


def _can_view(user: User | None, property_: Property, db: Session) -> bool:
    if property_.status in PUBLIC_STATUSES:
        return True
    if user is None:
        return False
    if user.role == "admin":
        return True
    if property_.owner_user_id == user.id and user.role == "owner":
        return True
    if property_.agency_id is not None and property_.agency_id in user_agency_ids(user, db):
        return True
    return False



def _detail(db: Session, property_: Property, user: User | None = None) -> PropertyDetail:
    global db_session_stub
    db_session_stub = db
    favorite_count = db.execute(
        select(func.count()).select_from(Favorite).where(Favorite.property_id == property_.id)
    ).scalar() or 0
    inquiry_count = db.execute(
        select(func.count()).select_from(Inquiry).where(Inquiry.property_id == property_.id)
    ).scalar() or 0
    is_favorite = False
    if user is not None:
        is_favorite = (
            db.execute(
                select(Favorite.id).where(
                    Favorite.user_id == user.id, Favorite.property_id == property_.id
                )
            ).first()
            is not None
        )
    return property_detail(
        property_,
        is_favorite=is_favorite,
        favorite_count=int(favorite_count),
        inquiry_count=int(inquiry_count),
    )


@router.get("/by-reference/{reference}", response_model=PropertyDetail)
def get_by_reference(reference: str, db: Session = Depends(get_db)):
    property_ = _load_property(db, reference)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    return _detail(db, property_)


@router.get("/{slug}", response_model=PropertyDetail)
def get_property(slug: str, db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)):
    property_ = _load_property(db, slug)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    if not _can_view(user, property_, db):
        raise HTTPException(status_code=404, detail="Property not found")
    return _detail(db, property_, user=user)


@router.post("/{property_id}/view")
def record_view(property_id: int, payload: dict | None = None, db: Session = Depends(get_db)):
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    session_id = str((payload or {}).get("session_id") or "anonymous")[:64]
    existing = db.execute(
        select(PropertyView.id).where(
            PropertyView.property_id == property_id, PropertyView.session_id == session_id
        )
    ).first()
    if existing is None:
        db.add(PropertyView(property_id=property_id, session_id=session_id))
        property_.view_count += 1
        db.commit()
    return {"view_count": property_.view_count}