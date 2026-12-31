from __future__ import annotations

import hashlib
import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.deps import can_manage_property_db, get_current_user, require_admin, user_agency_ids
from app.config import settings
from app.db import get_db
from app.models import (
    Agency,
    AgencyAgent,
    Amenity,
    Appointment,
    AppointmentStatus,
    AssetKind,
    AuditEvent,
    Inquiry,
    InquiryStatus,
    Favorite,
    Location,
    PropertyView,
    ListingStatus,
    Property,
    PropertyAmenity,
    PropertyAsset,
    PropertyImage,
    RoomType,
    PropertyType,
    Room,
    TransactionType,
    User,
    UserRole,
)
from app.schemas import (
    AgencyAgentCreate,
    AgencyAgentRead,
    AgencyAgentUpdate,
    AgencyRead,
    AgencyUpdate,
    AppointmentRead,
    ActivityItem,
    AssetRead,
    DashboardPropertyRead,
    DashboardSummary,
    ImageRead,
    InquiryRead,
    InquiryResponseUpdate,
    InquiryStatusUpdate,
    PropertyDetail,
    PropertyUpdate,
    PropertyWrite,
)
from app.serializers import appointment_read, inquiry_read, property_detail
from app.utils import audit, next_reference, slugify, unique_slug, utcnow

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

IMAGE_DIR = settings.media_dir / "images"
ASSET_DIR = settings.media_dir / "assets"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MODEL_EXTENSIONS = {".glb", ".gltf"}
FLOOR_PLAN_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def _managed_property(db: Session, user: User, property_id: int) -> Property:
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    if not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    return property_


def _agency_for_user(db: Session, user: User) -> Agency | None:
    if user.role == UserRole.admin:
        return None
    if user.role == UserRole.agency:
        agency = db.execute(select(Agency).where(Agency.user_id == user.id)).scalars().first()
        if agency:
            return agency
    memberships = db.execute(
        select(AgencyAgent).where(AgencyAgent.user_id == user.id, AgencyAgent.is_active.is_(True))
    ).scalars().all()
    if memberships:
        return db.get(Agency, memberships[0].agency_id)
    return None


def _require_manager(user: User) -> None:
    if user.role not in (UserRole.owner, UserRole.agency, UserRole.admin):
        raise HTTPException(status_code=403, detail="Owners and agencies only")


def _agency_ids(db: Session, user: User) -> list[int]:
    return user_agency_ids(user, db)


def _owned_properties_query(db: Session, user: User):
    conditions = []
    if user.role == UserRole.admin:
        return select(Property)
    conditions.append(Property.owner_user_id == user.id)
    agency_ids = _agency_ids(db, user)
    if agency_ids:
        conditions.append(Property.agency_id.in_(agency_ids))
    return select(Property).where(or_(*conditions))


def _asset_metadata(raw: str | None) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=422, detail="Metadata must be valid JSON") from exc
    if not isinstance(data, dict):
        raise HTTPException(status_code=422, detail="Metadata must be a JSON object")
    rooms = data.get("rooms")
    cameras = data.get("cameras")
    if rooms is not None and not isinstance(rooms, list):
        raise HTTPException(status_code=422, detail="Metadata 'rooms' must be a list")
    if cameras is not None and not isinstance(cameras, list):
        raise HTTPException(status_code=422, detail="Metadata 'cameras' must be a list")
    if rooms:
        for room in rooms:
            if not isinstance(room, dict) or "id" not in room or "name" not in room:
                raise HTTPException(status_code=422, detail="Each room needs id and name")
    if cameras:
        for camera in cameras:
            if not isinstance(camera, dict) or "position" not in camera:
                raise HTTPException(status_code=422, detail="Each camera needs a position")
    return data


def _save_image(file: UploadFile) -> dict[str, Any]:
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    extension = Path(file.filename or "").suffix.lower()
    if extension not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Unsupported image type. Use JPG, PNG or WEBP.")
    data = file.file.read(settings.max_image_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_image_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds the maximum allowed size")
    if not data:
        raise HTTPException(status_code=422, detail="Empty file")
    try:
        with Image.open(__import__("io").BytesIO(data)) as probe:
            probe.verify()
        with Image.open(__import__("io").BytesIO(data)) as img:
            if img.format not in IMAGE_FORMATS:
                raise HTTPException(status_code=415, detail="Unsupported image format")
            img = img.convert("RGB")
            img.thumbnail((1800, 1800))
            width, height = img.size
            buffer = __import__("io").BytesIO()
            img.save(buffer, format="WEBP", quality=82, method=6)
            optimized = buffer.getvalue()
            thumb_img = img.copy()
            thumb_img.thumbnail((480, 480))
            thumb_buffer = __import__("io").BytesIO()
            thumb_img.save(thumb_buffer, format="WEBP", quality=80)
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=415, detail="File is not a valid image") from exc
    filename = f"{uuid.uuid4().hex}.webp"
    thumb_filename = f"{uuid.uuid4().hex}.webp"
    (IMAGE_DIR / filename).write_bytes(optimized)
    (IMAGE_DIR / thumb_filename).write_bytes(thumb_buffer.getvalue())
    return {
        "filename": filename,
        "thumb_filename": thumb_filename,
        "original_name": file.filename or filename,
        "mime_type": "image/webp",
        "size_bytes": len(optimized),
        "width": width,
        "height": height,
    }


def _save_asset(file: UploadFile, kind: AssetKind, metadata: dict[str, Any]) -> dict[str, Any]:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    extension = Path(file.filename or "").suffix.lower()
    if kind == AssetKind.model:
        if extension not in MODEL_EXTENSIONS:
            raise HTTPException(status_code=415, detail="3D model must be a .glb or .gltf file")
        limit = settings.max_model_mb * 1024 * 1024
    else:
        if extension not in FLOOR_PLAN_EXTENSIONS:
            raise HTTPException(status_code=415, detail="Floor plan must be a PNG or JPG/WEBP image")
        limit = settings.max_floor_plan_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail="File exceeds the maximum allowed size")
    if not data:
        raise HTTPException(status_code=422, detail="Empty file")
    if kind == AssetKind.model:
        if extension == ".glb":
            if data[:4] != b"glTF":
                raise HTTPException(status_code=422, detail="Invalid GLB file (missing magic header)")
            if len(data) < 20:
                raise HTTPException(status_code=422, detail="Truncated GLB file")
            json_length = int.from_bytes(data[12:16], "little")
            if 20 + json_length > len(data):
                raise HTTPException(status_code=422, detail="Truncated GLB JSON chunk")
            try:
                json.loads(data[20:20 + json_length])
            except json.JSONDecodeError as exc:
                raise HTTPException(status_code=422, detail="Invalid GLB JSON chunk") from exc
        else:
            try:
                parsed = json.loads(data[:200000].decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise HTTPException(status_code=422, detail="Invalid glTF JSON") from exc
            if not isinstance(parsed, dict) or "asset" not in parsed:
                raise HTTPException(status_code=422, detail="Invalid glTF file (missing asset)")
    filename = f"{uuid.uuid4().hex}{extension}"
    (ASSET_DIR / filename).write_bytes(data)
    return {
        "filename": filename,
        "original_name": file.filename or filename,
        "mime_type": (
            "model/gltf-binary"
            if extension == ".glb"
            else "model/gltf+json"
            if kind == AssetKind.model
            else "image/png"
            if extension == ".png"
            else "image/jpeg"
        ),
        "size_bytes": len(data),
        "checksum_sha256": hashlib.sha256(data).hexdigest(),
        "metadata": metadata,
    }


def _load_full_property(db: Session, property_id: int) -> Property:
    return db.execute(
        select(Property)
        .options(
            joinedload(Property.location),
            joinedload(Property.owner_user),
            joinedload(Property.agency),
            selectinload(Property.images),
            selectinload(Property.assets),
            selectinload(Property.rooms),
            selectinload(Property.amenities).selectinload(PropertyAmenity.amenity),
        )
        .where(Property.id == property_id)
    ).scalars().first()


def _sync_rooms(db: Session, property_: Property, asset: PropertyAsset, metadata: dict[str, Any]) -> None:
    existing = db.execute(select(Room).where(Room.asset_id == asset.id)).scalars().all()
    if existing:
        return
    for room in metadata.get("rooms", []):
        try:
            room_type = RoomType(room.get("type", "other"))
        except ValueError:
            room_type = RoomType.other
        db.add(
            Room(
                property_id=property_.id,
                asset_id=asset.id,
                name=room.get("name", "Soba"),
                name_en=room.get("name_en"),
                type=room_type,
                floor_index=int(room.get("floor", 0)),
                area_m2=room.get("area"),
                width_m=room.get("width"),
                depth_m=room.get("depth"),
                camera_position_json=json.dumps(room.get("camera_position")) if room.get("camera_position") else None,
                camera_target_json=json.dumps(room.get("camera_target")) if room.get("camera_target") else None,
            )
        )


def _counts(db: Session, property_: Property) -> dict[str, int]:
    images = db.execute(
        select(func.count()).select_from(PropertyImage).where(PropertyImage.property_id == property_.id)
    ).scalar() or 0
    favorites = db.execute(
        select(func.count()).select_from(Favorite).where(Favorite.property_id == property_.id)
    ).scalar() or 0
    inquiries = db.execute(
        select(func.count()).select_from(Inquiry).where(Inquiry.property_id == property_.id)
    ).scalar() or 0
    appointments = db.execute(
        select(func.count()).select_from(Appointment).where(Appointment.property_id == property_.id)
    ).scalar() or 0
    models = db.execute(
        select(func.count())
        .select_from(PropertyAsset)
        .where(PropertyAsset.property_id == property_.id, PropertyAsset.kind == AssetKind.model, PropertyAsset.is_active.is_(True))
    ).scalar() or 0
    return {
        "image_count": int(images),
        "favorite_count": int(favorites),
        "inquiry_count": int(inquiries),
        "appointment_count": int(appointments),
        "has_3d": bool(models),
    }


def _dashboard_property(db: Session, property_: Property) -> DashboardPropertyRead:
    counts = _counts(db, property_)
    location = property_.location
    return DashboardPropertyRead(
        id=property_.id,
        reference=property_.reference,
        slug=property_.slug,
        title=property_.title,
        status=property_.status,
        price=float(property_.price),
        currency=property_.currency,
        area_m2=float(property_.area_m2),
        city=location.city if location else "",
        neighborhood=location.neighborhood if location else "",
        property_type=property_.property_type,
        transaction_type=property_.transaction_type,
        is_demo=property_.is_demo,
        verified=property_.verified,
        has_3d=counts["has_3d"],
        image_count=counts["image_count"],
        view_count=property_.view_count,
        favorite_count=counts["favorite_count"],
        inquiry_count=counts["inquiry_count"],
        appointment_count=counts["appointment_count"],
        created_at=property_.created_at,
        updated_at=property_.updated_at,
    )


def _amenity_ids(db: Session, keys: list[str]) -> list[int]:
    keys = [key.strip().lower() for key in keys]
    if not keys:
        return []
    amenities = db.execute(select(Amenity).where(Amenity.key.in_(keys), Amenity.is_active.is_(True))).scalars().all()
    found = {amenity.key for amenity in amenities}
    missing = [key for key in keys if key not in found]
    if missing:
        raise HTTPException(status_code=422, detail=f"Unknown amenity keys: {', '.join(missing)}")
    return [amenity.id for amenity in amenities]


def _apply_amenities(db: Session, property_: Property, keys: list[str] | None) -> None:
    if keys is None:
        return
    ids = _amenity_ids(db, keys)
    for link in list(property_.amenities):
        db.delete(link)
    for amenity_id in ids:
        db.add(PropertyAmenity(property_id=property_.id, amenity_id=amenity_id))


def _set_details(property_: Property, payload: PropertyUpdate) -> None:
    values = payload.model_dump(exclude_unset=True)
    for field, value in values.items():
        if field == "amenity_keys":
            continue
        if field == "agent_id":
            continue
        setattr(property_, field, value)
    if "year_built" in payload.model_fields_set and payload.year_built is not None:
        property_.building_age_years = datetime.now(timezone.utc).year - payload.year_built
    elif "year_built" in payload.model_fields_set:
        property_.building_age_years = None


@router.get("/summary", response_model=DashboardSummary)
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    base = _owned_properties_query(db, user)
    total = db.execute(select(func.count()).select_from(base.subquery())).scalar() or 0

    def _count_status(status_value: ListingStatus) -> int:
        stmt = base.where(Property.status == status_value)
        return db.execute(select(func.count()).select_from(stmt.subquery())).scalar() or 0

    active = _count_status(ListingStatus.active)
    pending = _count_status(ListingStatus.pending)
    archived = _count_status(ListingStatus.archived)

    properties = db.execute(base).scalars().all()
    property_ids = [property_.id for property_ in properties]
    views_30 = 0
    inquiries = 0
    appointments = 0
    favorites = 0
    if property_ids:
        since = datetime.now(timezone.utc) - timedelta(days=30)
        views_30 = (
            db.execute(
                select(func.count())
                .select_from(PropertyView)
                .where(PropertyView.property_id.in_(property_ids), PropertyView.created_at >= since)
            ).scalar()
            or 0
        )
        inquiries = db.execute(select(func.count()).select_from(Inquiry).where(Inquiry.property_id.in_(property_ids))).scalar() or 0
        appointments = db.execute(
            select(func.count()).select_from(Appointment).where(Appointment.property_id.in_(property_ids))
        ).scalar() or 0
        favorites = db.execute(
            select(func.count())
            .select_from(Favorite)
            .where(Favorite.property_id.in_(property_ids))
        ).scalar() or 0

    activity: list[ActivityItem] = []
    if property_ids:
        recent_inquiries = db.execute(
            select(Inquiry)
            .where(Inquiry.property_id.in_(property_ids))
            .order_by(Inquiry.created_at.desc())
            .limit(5)
        ).scalars().all()
        recent_appointments = db.execute(
            select(Appointment)
            .where(Appointment.property_id.in_(property_ids))
            .order_by(Appointment.preferred_start.desc())
            .limit(5)
        ).scalars().all()
        for inquiry in recent_inquiries:
            activity.append(
                ActivityItem(
                    action="inquiry.received",
                    entity_type="inquiry",
                    entity_id=inquiry.id,
                    created_at=inquiry.created_at,
                    actor=None,
                )
            )
        for appointment in recent_appointments:
            activity.append(
                ActivityItem(
                    action="appointment.requested",
                    entity_type="appointment",
                    entity_id=appointment.id,
                    created_at=appointment.created_at,
                    actor=None,
                )
            )
    audit_rows = db.execute(
        select(AuditEvent)
        .where(AuditEvent.actor_user_id == user.id)
        .order_by(AuditEvent.created_at.desc())
        .limit(5)
    ).scalars().all()
    for row in audit_rows:
        activity.append(
            ActivityItem(
                action=row.action,
                entity_type=row.entity_type,
                entity_id=row.entity_id,
                created_at=row.created_at,
                actor=user.full_name,
            )
        )
    activity.sort(key=lambda item: item.created_at, reverse=True)
    return DashboardSummary(
        total_properties=int(total),
        active_properties=int(active),
        pending_properties=int(pending),
        archived_properties=int(archived),
        views_30_days=int(views_30),
        inquiries=int(inquiries),
        appointments=int(appointments),
        favorites_received=int(favorites),
        recent_activity=activity[:10],
    )


@router.get("/properties", response_model=list[DashboardPropertyRead])
def list_properties(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    properties = db.execute(_owned_properties_query(db, user).order_by(Property.created_at.desc())).scalars().all()
    return [_dashboard_property(db, property_) for property_ in properties]


@router.post("/properties", response_model=DashboardPropertyRead, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyWrite,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    location = db.get(Location, payload.location_id)
    if location is None or not location.is_active:
        raise HTTPException(status_code=422, detail="Unknown location")
    if user.role == UserRole.owner:
        owner_user_id = user.id
        agency_id = None
    elif user.role == UserRole.agency:
        agency = _agency_for_user(db, user)
        if agency is None:
            raise HTTPException(status_code=422, detail="Agency account has no agency")
        owner_user_id = None
        agency_id = agency.id
    else:
        raise HTTPException(status_code=403, detail="Owners and agencies only")
    agent_id = payload.agent_id
    if agent_id is not None:
        agent = db.get(AgencyAgent, agent_id)
        if agent is None or agent.agency_id != agency_id or not agent.is_active:
            raise HTTPException(status_code=422, detail="Agent does not belong to your agency")
    amenity_ids = _amenity_ids(db, payload.amenity_keys)
    property_ = Property(
        reference=next_reference(db),
        slug=unique_slug(db, Property, slugify(payload.title)),
        title=payload.title.strip(),
        description=payload.description.strip(),
        property_type=payload.property_type,
        transaction_type=payload.transaction_type,
        status=ListingStatus.pending,
        price=payload.price,
        currency=payload.currency.upper(),
        area_m2=payload.area_m2,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        floors_total=payload.floors_total,
        floor_level=payload.floor_level,
        year_built=payload.year_built,
        building_age_years=(
            datetime.now(timezone.utc).year - payload.year_built if payload.year_built else None
        ),
        energy_class=payload.energy_class,
        energy_consumption_wh_m2=payload.energy_consumption_wh_m2,
        heating=payload.heating,
        furnished=payload.furnished,
        parking=payload.parking,
        elevator=payload.elevator,
        balcony=payload.balcony,
        terrace=payload.terrace,
        new_construction=payload.new_construction,
        address_line=payload.address_line,
        location_id=payload.location_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        coordinates_approximate=payload.coordinates_approximate,
        owner_user_id=owner_user_id,
        agency_id=agency_id,
        agent_id=agent_id,
        is_demo=False,
    )
    db.add(property_)
    db.flush()
    for amenity_id in amenity_ids:
        db.add(PropertyAmenity(property_id=property_.id, amenity_id=amenity_id))
    audit(db, action="property.create", entity_type="property", entity_id=property_.id, actor=user, request=request)
    db.commit()
    db.refresh(property_)
    return _dashboard_property(db, property_)


@router.get("/properties/{property_id}", response_model=PropertyDetail)
def property_detail_dashboard(
    property_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    _managed_property(db, user, property_id)
    return property_detail(_load_full_property(db, property_id))


@router.get("/properties/{property_id}/preview", response_model=PropertyDetail)
def preview_property(
    property_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    _managed_property(db, user, property_id)
    return property_detail(_load_full_property(db, property_id))


@router.patch("/properties/{property_id}", response_model=DashboardPropertyRead)
def update_property(
    property_id: int,
    payload: PropertyUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    if payload.location_id is not None:
        location = db.get(Location, payload.location_id)
        if location is None or not location.is_active:
            raise HTTPException(status_code=422, detail="Unknown location")
    data = payload.model_dump(exclude_unset=True)
    if "status" in data:
        new_status = data["status"]
        if property_.status in (ListingStatus.draft, ListingStatus.pending):
            raise HTTPException(status_code=422, detail="Admins must approve or reject pending listings")
        if user.role != UserRole.admin and new_status not in (
            ListingStatus.active,
            ListingStatus.reserved,
            ListingStatus.unavailable,
        ):
            raise HTTPException(status_code=422, detail="Owners can only set active, reserved or unavailable")
    if "agent_id" in data:
        agent_id = data["agent_id"]
        if agent_id is not None:
            agent = db.get(AgencyAgent, agent_id)
            if agent is None or agent.agency_id != property_.agency_id or not agent.is_active:
                raise HTTPException(status_code=422, detail="Agent does not belong to the property agency")
        property_.agent_id = agent_id
    data.pop("agent_id", None)
    for field, value in data.items():
        setattr(property_, field, value)
    if "year_built" in payload.model_fields_set:
        property_.building_age_years = (
            datetime.now(timezone.utc).year - payload.year_built if payload.year_built is not None else None
        )
    if "amenity_keys" in payload.model_fields_set:
        _apply_amenities(db, property_, payload.amenity_keys)
    audit(db, action="property.update", entity_type="property", entity_id=property_.id, actor=user, request=request)
    db.commit()
    db.refresh(property_)
    return _dashboard_property(db, property_)


@router.post("/properties/{property_id}/archive", response_model=DashboardPropertyRead)
def archive_property(
    property_id: int,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    property_.status = ListingStatus.archived
    property_.archived_at = utcnow()
    audit(db, action="property.archive", entity_type="property", entity_id=property_.id, actor=user, request=request)
    db.commit()
    db.refresh(property_)
    return _dashboard_property(db, property_)


@router.delete("/properties/{property_id}")
def delete_property(
    property_id: int,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    reference = property_.reference
    media_files = [image.filename for image in property_.images] + [asset.filename for asset in property_.assets]
    audit(db, action="property.delete", entity_type="property", entity_id=property_.id, actor=user, details={"reference": reference}, request=request)
    db.delete(property_)
    db.commit()
    for filename in media_files:
        (IMAGE_DIR / filename).unlink(missing_ok=True)
        (ASSET_DIR / filename).unlink(missing_ok=True)
    return {"deleted": True, "reference": reference}


@router.post("/properties/{property_id}/images", response_model=list[ImageRead])
def upload_images(
    property_id: int,
    request: Request,
    files: list[UploadFile] = File(..., min_length=1, max_length=10),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    saved = []
    try:
        for file in files:
            image = _save_image(file)
            exists = db.execute(
                select(func.count()).select_from(PropertyImage).where(PropertyImage.property_id == property_id)
            ).scalar() or 0
            row = PropertyImage(
                property_id=property_.id,
                filename=image["filename"],
                original_name=image["original_name"],
                mime_type=image["mime_type"],
                size_bytes=image["size_bytes"],
                width=image["width"],
                height=image["height"],
                order_index=exists,
                is_primary=exists == 0,
            )
            db.add(row)
            saved.append(row)
        db.commit()
    except HTTPException:
        db.rollback()
        for item in saved:
            (IMAGE_DIR / item.filename).unlink(missing_ok=True)
            (IMAGE_DIR / item.filename.replace(".webp", "_thumb.webp")).unlink(missing_ok=True)
        raise
    for row in saved:
        db.refresh(row)
    return [
        ImageRead(id=row.id, url=row.url, order_index=row.order_index, is_primary=row.is_primary, width=row.width, height=row.height)
        for row in saved
    ]


@router.post("/images/{image_id}/primary")
def set_primary_image(image_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    image = db.get(PropertyImage, image_id)
    if image is None:
        raise HTTPException(status_code=404, detail="Image not found")
    property_ = _managed_property(db, user, image.property_id)
    for row in property_.images:
        row.is_primary = row.id == image.id
    db.commit()
    return {"ok": True}


@router.delete("/images/{image_id}")
def delete_image(image_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    image = db.get(PropertyImage, image_id)
    if image is None:
        raise HTTPException(status_code=404, detail="Image not found")
    _managed_property(db, user, image.property_id)
    (IMAGE_DIR / image.filename).unlink(missing_ok=True)
    db.delete(image)
    db.commit()
    return {"deleted": True}


@router.post("/properties/{property_id}/floor-plan", response_model=AssetRead)
def upload_floor_plan(
    property_id: int,
    request: Request,
    file: UploadFile = File(...),
    metadata: str | None = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    parsed = _asset_metadata(metadata)
    asset = _save_asset(file, AssetKind.floor_plan, parsed)
    row = PropertyAsset(
        property_id=property_.id,
        kind=AssetKind.floor_plan,
        filename=asset["filename"],
        original_name=asset["original_name"],
        mime_type=asset["mime_type"],
        size_bytes=asset["size_bytes"],
        checksum_sha256=asset["checksum_sha256"],
        metadata_json=json.dumps(parsed, ensure_ascii=False) if parsed else None,
    )
    db.add(row)
    audit(db, action="property.asset_upload", entity_type="property", entity_id=property_.id, actor=user, request=request)
    db.commit()
    db.refresh(row)
    _sync_rooms(db, property_, row, parsed)
    db.commit()
    return AssetRead(
        id=row.id,
        kind=row.kind,
        url=row.url,
        mime_type=row.mime_type,
        size_bytes=row.size_bytes,
        metadata=row.asset_metadata,
        width=None,
        height=None,
        created_at=row.created_at,
    )


@router.post("/properties/{property_id}/model", response_model=AssetRead)
def upload_model(
    property_id: int,
    request: Request,
    file: UploadFile = File(...),
    metadata: str | None = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    property_ = _managed_property(db, user, property_id)
    parsed = _asset_metadata(metadata)
    asset = _save_asset(file, AssetKind.model, parsed)
    row = PropertyAsset(
        property_id=property_.id,
        kind=AssetKind.model,
        filename=asset["filename"],
        original_name=asset["original_name"],
        mime_type=asset["mime_type"],
        size_bytes=asset["size_bytes"],
        checksum_sha256=asset["checksum_sha256"],
        metadata_json=json.dumps(parsed, ensure_ascii=False) if parsed else None,
    )
    db.add(row)
    audit(db, action="property.model_upload", entity_type="property", entity_id=property_.id, actor=user, request=request)
    db.commit()
    db.refresh(row)
    _sync_rooms(db, property_, row, parsed)
    db.commit()
    return AssetRead(
        id=row.id,
        kind=row.kind,
        url=row.url,
        mime_type=row.mime_type,
        size_bytes=row.size_bytes,
        metadata=row.asset_metadata,
        width=None,
        height=None,
        created_at=row.created_at,
    )


@router.delete("/assets/{asset_id}")
def delete_asset(asset_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    asset = db.get(PropertyAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    _managed_property(db, user, asset.property_id)
    (ASSET_DIR / asset.filename).unlink(missing_ok=True)
    db.delete(asset)
    db.commit()
    return {"deleted": True}


def _inquiry_response(inquiry: Inquiry, text: str, user: User, request: Request, db: Session) -> InquiryRead:
    inquiry.response_text = text.strip()
    inquiry.status = InquiryStatus.responded
    inquiry.responded_by_id = user.id
    inquiry.responded_at = utcnow()
    audit(db, action="inquiry.responded", entity_type="inquiry", entity_id=inquiry.id, actor=user, request=request)
    db.commit()
    db.refresh(inquiry)
    property_ = db.get(Property, inquiry.property_id)
    return inquiry_read(inquiry, property_.title if property_ else None)


@router.get("/inquiries", response_model=list[InquiryRead])
def dashboard_inquiries(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    conditions = [Property.owner_user_id == user.id]
    agency_ids = _agency_ids(db, user)
    if agency_ids:
        conditions.append(Property.agency_id.in_(agency_ids))
    if user.role == UserRole.admin:
        conditions = []
    inquiries = db.execute(
        select(Inquiry)
        .join(Property, Inquiry.property_id == Property.id)
        .where(or_(*conditions))
        .order_by(Inquiry.created_at.desc())
    ).scalars().all() if conditions else db.execute(select(Inquiry).order_by(Inquiry.created_at.desc())).scalars().all()
    result = []
    for inquiry in inquiries:
        property_ = db.get(Property, inquiry.property_id)
        result.append(inquiry_read(inquiry, property_.title if property_ else None))
    return result


@router.patch("/inquiries/{inquiry_id}/response", response_model=InquiryRead)
def dashboard_respond_inquiry(
    inquiry_id: int,
    payload: InquiryResponseUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    property_ = db.get(Property, inquiry.property_id)
    if property_ is None or not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    return _inquiry_response(inquiry, payload.response_text, user, request, db)


@router.patch("/inquiries/{inquiry_id}/status", response_model=InquiryRead)
def dashboard_update_inquiry_status(
    inquiry_id: int,
    payload: InquiryStatusUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    inquiry = db.get(Inquiry, inquiry_id)
    if inquiry is None:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    property_ = db.get(Property, inquiry.property_id)
    if property_ is None or not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    inquiry.status = payload.status
    if payload.response_text is not None:
        inquiry.response_text = payload.response_text.strip()
    if payload.status == InquiryStatus.responded and inquiry.responded_at is None:
        inquiry.responded_at = utcnow()
        inquiry.responded_by_id = user.id
    audit(db, action="inquiry.status_changed", entity_type="inquiry", entity_id=inquiry.id, actor=user, request=request)
    db.commit()
    db.refresh(inquiry)
    property_ = db.get(Property, inquiry.property_id)
    return inquiry_read(inquiry, property_.title if property_ else None)


@router.get("/appointments", response_model=list[AppointmentRead])
def dashboard_appointments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    conditions = [Property.owner_user_id == user.id]
    agency_ids = _agency_ids(db, user)
    if agency_ids:
        conditions.append(Property.agency_id.in_(agency_ids))
    if user.role == UserRole.admin:
        conditions = []
    stmt = select(Appointment)
    if conditions:
        stmt = stmt.join(Property, Appointment.property_id == Property.id).where(or_(*conditions))
    appointments = db.execute(stmt.order_by(Appointment.preferred_start.desc())).scalars().all()
    return [
        appointment_read(appointment, db.get(Property, appointment.property_id).title if db.get(Property, appointment.property_id) else None)
        for appointment in appointments
    ]


@router.patch("/appointments/{appointment_id}", response_model=AppointmentRead)
def dashboard_update_appointment(
    appointment_id: int,
    status: AppointmentStatus | None = None,
    viewing_outcome: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    appointment = db.get(Appointment, appointment_id)
    if appointment is None:
        raise HTTPException(status_code=404, detail="Appointment not found")
    property_ = db.get(Property, appointment.property_id)
    if property_ is None or not can_manage_property_db(user, property_, db):
        raise HTTPException(status_code=403, detail="Not authorized for this property")
    if status is not None:
        appointment.status = status
    if viewing_outcome is not None:
        appointment.viewing_outcome = viewing_outcome
    audit(db, action="appointment.updated", entity_type="appointment", entity_id=appointment.id, actor=user)
    db.commit()
    db.refresh(appointment)
    return appointment_read(appointment, property_.title)


@router.get("/agency", response_model=AgencyRead)
def get_agency(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_manager(user)
    if user.role == UserRole.admin:
        raise HTTPException(status_code=400, detail="Admin accounts are not agency accounts")
    agency = _agency_for_user(db, user)
    if agency is None:
        raise HTTPException(status_code=404, detail="Agency not found")
    return _agency_read(db, agency)


@router.patch("/agency", response_model=AgencyRead)
def update_agency(
    payload: AgencyUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    if user.role == UserRole.admin:
        raise HTTPException(status_code=400, detail="Admin accounts are not agency accounts")
    agency = _agency_for_user(db, user)
    if agency is None or agency.user_id != user.id:
        raise HTTPException(status_code=403, detail="Only the agency owner can update the agency")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(agency, field, value)
    audit(db, action="agency.update", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    return _agency_read(db, agency)


@router.post("/agency/agents", response_model=AgencyRead, status_code=status.HTTP_201_CREATED)
def add_agent(
    payload: AgencyAgentCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    if user.role == UserRole.admin:
        raise HTTPException(status_code=400, detail="Admin accounts cannot manage agencies here")
    agency = _agency_for_user(db, user)
    if agency is None or agency.user_id != user.id:
        raise HTTPException(status_code=403, detail="Only the agency owner can manage agents")
    agent_user = db.execute(select(User).where(User.email == payload.email.strip().lower())).first()
    if agent_user is None:
        raise HTTPException(status_code=404, detail="No user with that email. Ask them to register first.")
    existing = db.execute(
        select(AgencyAgent).where(AgencyAgent.agency_id == agency.id, AgencyAgent.user_id == agent_user.id)
    ).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="This user is already an agent of the agency")
    membership = AgencyAgent(agency_id=agency.id, user_id=agent_user.id, title=payload.title or "Agent")
    db.add(membership)
    audit(db, action="agency.agent_added", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    return _agency_read(db, agency)


@router.patch("/agency/agents/{agent_id}", response_model=AgencyRead)
def update_agent(
    agent_id: int,
    payload: AgencyAgentUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    agency = _agency_for_user(db, user)
    if agency is None or agency.user_id != user.id:
        raise HTTPException(status_code=403, detail="Only the agency owner can manage agents")
    agent = db.get(AgencyAgent, agent_id)
    if agent is None or agent.agency_id != agency.id:
        raise HTTPException(status_code=404, detail="Agent not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(agent, field, value)
    audit(db, action="agency.agent_updated", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    return _agency_read(db, agency)


@router.delete("/agency/agents/{agent_id}")
def remove_agent(
    agent_id: int,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_manager(user)
    agency = _agency_for_user(db, user)
    if agency is None or agency.user_id != user.id:
        raise HTTPException(status_code=403, detail="Only the agency owner can manage agents")
    agent = db.get(AgencyAgent, agent_id)
    if agent is None or agent.agency_id != agency.id:
        raise HTTPException(status_code=404, detail="Agent not found")
    db.delete(agent)
    audit(db, action="agency.agent_removed", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    return {"deleted": True}


def _agency_read(db: Session, agency: Agency) -> AgencyRead:
    memberships = db.execute(
        select(AgencyAgent)
        .where(AgencyAgent.agency_id == agency.id)
        .order_by(AgencyAgent.created_at)
    ).scalars().all()
    agents = []
    for membership in memberships:
        user = db.get(User, membership.user_id)
        if user is None:
            continue
        agents.append(
            AgencyAgentRead(
                id=membership.id,
                user_id=user.id,
                full_name=user.full_name,
                email=user.email,
                title=membership.title,
                is_active=membership.is_active,
                created_at=membership.created_at,
            )
        )
    return AgencyRead(
        id=agency.id,
        name=agency.name,
        slug=agency.slug,
        description=agency.description,
        phone=agency.phone,
        email=agency.email,
        website=agency.website,
        address=agency.address,
        primary_color=agency.primary_color,
        logo_url=agency.logo_url,
        verified_at=agency.verified_at,
        agents=agents,
    )