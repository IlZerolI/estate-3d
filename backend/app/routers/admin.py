from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app.deps import require_admin
from app.models import (
    Agency,
    AgencyAgent,
    Appointment,
    Favorite,
    PropertyView,
    Amenity,
    AssetKind,
    AuditEvent,
    Inquiry,
    ListingStatus,
    Location,
    ModerationAction,
    ModerationRecord,
    PlatformSetting,
    Property,
    PropertyAsset,
    Report,
    ReportStatus,
    Room,
    User,
    UserRole,
)
from app.schemas import (
    AdminPropertyUpdate,
    LocationCreate,
    LocationRead,
    LocationUpdate,
    UserRead,
    AmenityRead,
    AgencyAdminRead,
    LocationCreate,
    LocationRead,
    LocationUpdate,
    AgencyCreate,
    AmenityCreate,
    AmenityRead,
    AmenityUpdate,
    AuditEventRead,
    AssetAdminRead,
    PropertyAdminRead,
    ReportAdminRead,
    ReportUpdateRequest,
    SettingUpdate,
    StatsRead,
    UserRead,
    UserUpdateRequest,
)
from app.utils import audit, slugify, unique_slug, utcnow

router = APIRouter(prefix="/admin", tags=["admin"])


def _stats(db: Session) -> StatsRead:
    users = db.execute(select(User)).scalars().all()
    properties = db.execute(select(Property)).scalars().all()
    since = datetime.now(timezone.utc) - timedelta(days=30)
    return StatsRead(
        users=len(users),
        buyers=sum(1 for user in users if user.role == UserRole.buyer),
        owners=sum(1 for user in users if user.role == UserRole.owner),
        agencies=sum(1 for user in users if user.role == UserRole.agency),
        admins=sum(1 for user in users if user.role == UserRole.admin),
        properties=len(properties),
        active_listings=sum(1 for property_ in properties if property_.status == ListingStatus.active),
        demo_properties=sum(1 for property_ in properties if property_.is_demo),
        inquiries=db.execute(select(func.count()).select_from(Inquiry)).scalar() or 0,
        appointments=db.execute(select(func.count()).select_from(Appointment)).scalar() or 0,
        reports_open=db.execute(
            select(func.count()).select_from(Report).where(Report.status.in_([ReportStatus.open, ReportStatus.reviewing]))
        ).scalar() or 0,
        views_30_days=db.execute(
            select(func.count()).select_from(PropertyView).where(PropertyView.created_at >= since)
        ).scalar() or 0,
        favorites=db.execute(select(func.count()).select_from(Favorite)).scalar() or 0,
    )


@router.get("/stats", response_model=StatsRead)
def stats(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return _stats(db)


@router.get("/users", response_model=list[UserRead])
def list_users(
    db: Session = Depends(get_db),
    role: str | None = None,
    is_active: bool | None = None,
    q: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    stmt = select(User).order_by(User.created_at.desc()).limit(limit).offset(offset)
    if role:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or__strings(User, like))
    return db.execute(stmt).scalars().all()


def or__strings(model, like):
    return or_(User.full_name.ilike(like), User.email.ilike(like), User.phone.ilike(like))


@router.patch("/users/{user_id}", response_model=UserRead)
def update_user(
    user_id: int,
    payload: UserUpdateRequest,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == user.id and payload.is_active is False:
        raise HTTPException(status_code=422, detail="You cannot deactivate your own account")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(target, field, value)
    audit(db, action="admin.user_update", entity_type="user", entity_id=target.id, actor=user, request=request, details=payload.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(target)
    return UserRead.model_validate(target)


@router.get("/agencies", response_model=list[AgencyAdminRead])
def list_agencies(db: Session = Depends(get_db), limit: int = Query(default=100, ge=1, le=500)):
    agencies = db.execute(select(Agency).order_by(Agency.created_at.desc()).limit(limit)).scalars().all()
    result = []
    for agency in agencies:
        owner = db.get(User, agency.user_id)
        count = db.execute(select(func.count()).select_from(Property).where(Property.agency_id == agency.id)).scalar() or 0
        result.append(
            AgencyAdminRead(
                id=agency.id,
                name=agency.name,
                slug=agency.slug,
                user_id=agency.user_id,
                user_name=owner.full_name if owner else None,
                property_count=int(count),
                verified_at=agency.verified_at,
            )
        )
    return result


@router.post("/agencies", response_model=AgencyAdminRead, status_code=status.HTTP_201_CREATED)
def create_agency(
    payload: AgencyCreate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    owner = db.get(User, payload.user_id)
    if owner is None:
        raise HTTPException(status_code=422, detail="Owner user not found")
    slug = payload.slug or unique_slug(db, Agency, slugify(payload.name))
    if db.execute(select(Agency).where(Agency.slug == slug)).first():
        raise HTTPException(status_code=409, detail="Agency slug already exists")
    agency = Agency(
        name=payload.name.strip(),
        slug=slug,
        user_id=payload.user_id,
        description=payload.description,
        phone=payload.phone,
        email=payload.email,
        address=payload.address,
        primary_color=payload.primary_color,
    )
    db.add(agency)
    db.flush()
    if not db.execute(select(AgencyAgent).where(AgencyAgent.agency_id == agency.id, AgencyAgent.user_id == owner.id)).first():
        db.add(AgencyAgent(agency_id=agency.id, user_id=owner.id, title="Agency owner"))
    audit(db, action="admin.agency_create", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    db.refresh(agency)
    count = db.execute(select(func.count()).select_from(Property).where(Property.agency_id == agency.id)).scalar() or 0
    return AgencyAdminRead(
        id=agency.id,
        name=agency.name,
        slug=agency.slug,
        user_id=agency.user_id,
        user_name=owner.full_name,
        property_count=int(count),
        verified_at=agency.verified_at,
    )


@router.patch("/agencies/{agency_id}")
def update_agency(
    agency_id: int,
    payload: dict,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    agency = db.get(Agency, agency_id)
    if agency is None:
        raise HTTPException(status_code=404, detail="Agency not found")
    allowed = {"name", "description", "phone", "email", "website", "address", "primary_color", "logo_url"}
    for field, value in payload.items():
        if field in allowed:
            setattr(agency, field, value)
    audit(db, action="admin.agency_update", entity_type="agency", entity_id=agency.id, actor=user, request=request)
    db.commit()
    return {"ok": True}


@router.get("/properties", response_model=list[PropertyAdminRead])
def admin_properties(
    db: Session = Depends(get_db),
    status_: str | None = Query(default=None, alias="status"),
    demo: bool | None = None,
    verified: bool | None = None,
    q: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    stmt = select(Property).order_by(Property.created_at.desc()).limit(limit).offset(offset)
    if status_ and status_ != "all":
        stmt = stmt.where(Property.status == ListingStatus(status_))
    if demo is not None:
        stmt = stmt.where(Property.is_demo.is_(demo))
    if verified is not None:
        stmt = stmt.where(Property.verified.is_(verified))
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_title_description(Property, like))
    rows = db.execute(stmt).scalars().all()
    result = []
    for property_ in rows:
        owner = db.get(User, property_.owner_user_id) if property_.owner_user_id else None
        agency = db.get(Agency, property_.agency_id) if property_.agency_id else None
        result.append(
            PropertyAdminRead(
                id=property_.id,
                reference=property_.reference,
                slug=property_.slug,
                title=property_.title,
                status=property_.status,
                property_type=property_.property_type,
                transaction_type=property_.transaction_type,
                price=float(property_.price),
                currency=property_.currency,
                area_m2=float(property_.area_m2),
                city=property_.location.city if property_.location else "",
                neighborhood=property_.location.neighborhood if property_.location else "",
                is_demo=property_.is_demo,
                verified=property_.verified,
                owner_name=owner.full_name if owner else None,
                agency_name=agency.name if agency else None,
                created_at=property_.created_at,
            )
        )
    return result


def or_title_description(model, like):
    return or_(model.title.ilike(like), model.description.ilike(like))


@router.patch("/properties/{property_id}")
def admin_update_property(
    property_id: int,
    payload: AdminPropertyUpdate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    property_ = db.get(Property, property_id)
    if property_ is None:
        raise HTTPException(status_code=404, detail="Property not found")
    changes = payload.model_dump(exclude_unset=True)
    notes = changes.pop("notes", None)
    old_status = property_.status
    for field, value in changes.items():
        setattr(property_, field, value)
    action = "admin.property_update"
    if "status" in changes:
        action = f"admin.property_{changes['status'].value}"
        property_.status = changes["status"]
        if changes["status"] == ListingStatus.active and old_status != ListingStatus.active:
            property_.verified = True if payload.verified is None else property_.verified
    if "verified" in changes:
        property_.verified = changes["verified"]
    db.add(
        ModerationRecord(
            property_id=property_.id,
            admin_user_id=user.id,
            action=(
                ModerationAction.approve
                if changes.get("status") == ListingStatus.active
                else ModerationAction.reject
                if changes.get("status") == ListingStatus.unavailable
                else ModerationAction.verify
                if "verified" in changes and changes["verified"]
                else ModerationAction.archive
                if changes.get("status") == ListingStatus.archived
                else ModerationAction.submit
            ),
            notes=notes or ("Moderation update" if not notes else notes),
        )
    )
    audit(db, action=action, entity_type="property", entity_id=property_.id, actor=user, request=request, details=changes)
    db.commit()
    db.refresh(property_)
    return {"ok": True, "status": getattr(property_.status, "value", property_.status), "verified": property_.verified}


@router.get("/reports", response_model=list[ReportAdminRead])
def list_reports(db: Session = Depends(get_db), status_: str | None = None):
    stmt = select(Report).order_by(Report.created_at.desc())
    if status_ and status_ != "all":
        stmt = stmt.where(Report.status == ReportStatus(status_))
    reports = db.execute(stmt).scalars().all()
    result = []
    for report in reports:
        property_ = db.get(Property, report.property_id)
        result.append(
            ReportAdminRead(
                id=report.id,
                property_id=report.property_id,
                property_title=property_.title if property_ else None,
                reporter_name=report.reporter_name,
                reporter_email=report.reporter_email,
                reason=report.reason,
                description=report.description,
                status=report.status,
                resolution_notes=report.resolution_notes,
                created_at=report.created_at,
                resolved_at=report.resolved_at,
            )
        )
    return result


@router.patch("/reports/{report_id}", response_model=ReportAdminRead)
def update_report(
    report_id: int,
    payload: ReportUpdateRequest,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.get(Report, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    report.status = payload.status
    report.resolution_notes = payload.resolution_notes
    report.resolved_by_id = user.id
    report.resolved_at = utcnow()
    audit(db, action="admin.report_update", entity_type="report", entity_id=report.id, actor=user, request=request)
    db.commit()
    db.refresh(report)
    property_ = db.get(Property, report.property_id)
    return ReportAdminRead(
        id=report.id,
        property_id=report.property_id,
        property_title=property_.title if property_ else None,
        reporter_name=report.reporter_name,
        reporter_email=report.reporter_email,
        reason=report.reason,
        description=report.description,
        status=report.status,
        resolution_notes=report.resolution_notes,
        created_at=report.created_at,
        resolved_at=report.resolved_at,
    )


@router.get("/locations", response_model=list[LocationRead])
def list_locations(db: Session = Depends(get_db), limit: int = Query(default=500, ge=1, le=1000)):
    return db.execute(select(Location).order_by(Location.city, Location.municipality, Location.neighborhood).limit(limit)).scalars().all()


@router.post("/locations", response_model=LocationRead, status_code=status.HTTP_201_CREATED)
def create_location(
    payload: LocationCreate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = payload.slug or unique_slug(db, Location, slugify(f"{payload.city}-{payload.municipality}-{payload.neighborhood}"))
    if db.execute(select(Location).where(Location.slug == slug)).first():
        raise HTTPException(status_code=409, detail="Location slug already exists")
    location = Location(
        city=payload.city.strip(),
        municipality=payload.municipality.strip(),
        neighborhood=payload.neighborhood.strip(),
        country=payload.country,
        latitude=payload.latitude,
        longitude=payload.longitude,
        slug=slug,
    )
    db.add(location)
    audit(db, action="admin.location_create", entity_type="location", entity_id=location.id, actor=user, request=request)
    db.commit()
    db.refresh(location)
    return location


@router.patch("/locations/{location_id}", response_model=LocationRead)
def update_location(
    location_id: int,
    payload: LocationUpdate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    location = db.get(Location, location_id)
    if location is None:
        raise HTTPException(status_code=404, detail="Location not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(location, field, value)
    audit(db, action="admin.location_update", entity_type="location", entity_id=location.id, actor=user, request=request)
    db.commit()
    db.refresh(location)
    return location


@router.delete("/locations/{location_id}")
def delete_location(
    location_id: int,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    location = db.get(Location, location_id)
    if location is None:
        raise HTTPException(status_code=404, detail="Location not found")
    count = db.execute(select(func.count()).select_from(Property).where(Property.location_id == location_id)).scalar() or 0
    if count:
        raise HTTPException(status_code=422, detail=f"Location has {count} properties; reassign or delete them first")
    db.delete(location)
    audit(db, action="admin.location_delete", entity_type="location", entity_id=location.id, actor=user, request=request)
    db.commit()
    return {"deleted": True}


@router.get("/amenities", response_model=list[AmenityRead])
def list_amenities(db: Session = Depends(get_db)):
    return db.execute(select(Amenity).order_by(Amenity.category, Amenity.name_bs)).scalars().all()


@router.post("/amenities", response_model=AmenityRead, status_code=status.HTTP_201_CREATED)
def create_amenity(
    payload: AmenityCreate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    key = payload.key.strip().lower().replace(" ", "_")
    if db.execute(select(Amenity).where(Amenity.key == key)).first():
        raise HTTPException(status_code=409, detail="Amenity key already exists")
    amenity = Amenity(**{**payload.model_dump(), "key": key})
    db.add(amenity)
    audit(db, action="admin.amenity_create", entity_type="amenity", entity_id=amenity.id, actor=user, request=request)
    db.commit()
    db.refresh(amenity)
    return amenity


@router.patch("/amenities/{amenity_id}", response_model=AmenityRead)
def update_amenity(
    amenity_id: int,
    payload: AmenityUpdate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    amenity = db.get(Amenity, amenity_id)
    if amenity is None:
        raise HTTPException(status_code=404, detail="Amenity not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(amenity, field, value)
    audit(db, action="admin.amenity_update", entity_type="amenity", entity_id=amenity.id, actor=user, request=request)
    db.commit()
    db.refresh(amenity)
    return amenity


@router.delete("/amenities/{amenity_id}")
def delete_amenity(
    amenity_id: int,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    amenity = db.get(Amenity, amenity_id)
    if amenity is None:
        raise HTTPException(status_code=404, detail="Amenity not found")
    db.delete(amenity)
    audit(db, action="admin.amenity_delete", entity_type="amenity", entity_id=amenity.id, actor=user, request=request)
    db.commit()
    return {"deleted": True}


@router.get("/assets", response_model=list[AssetAdminRead])
def list_assets(db: Session = Depends(get_db), limit: int = Query(default=200, ge=1, le=1000)):
    assets = db.execute(select(PropertyAsset).order_by(PropertyAsset.created_at.desc()).limit(limit)).scalars().all()
    result = []
    for asset in assets:
        property_ = db.get(Property, asset.property_id)
        result.append(
            AssetAdminRead(
                id=asset.id,
                property_id=asset.property_id,
                property_reference=property_.reference if property_ else None,
                kind=asset.kind,
                filename=asset.filename,
                original_name=asset.original_name,
                mime_type=asset.mime_type,
                size_bytes=asset.size_bytes,
                created_at=asset.created_at,
            )
        )
    return result


@router.delete("/assets/{asset_id}")
def admin_delete_asset(
    asset_id: int,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    asset = db.get(PropertyAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    from app.config import settings

    (settings.media_dir / "assets" / asset.filename).unlink(missing_ok=True)
    db.delete(asset)
    audit(db, action="admin.asset_delete", entity_type="asset", entity_id=asset.id, actor=user, request=request)
    db.commit()
    return {"deleted": True}


@router.get("/audit", response_model=list[AuditEventRead])
def audit_log(
    db: Session = Depends(get_db),
    limit: int = Query(default=100, ge=1, le=1000),
    action: str | None = None,
):
    stmt = select(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(limit)
    if action:
        stmt = stmt.where(AuditEvent.action == action)
    return db.execute(stmt).scalars().all()


@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    settings_rows = db.execute(select(PlatformSetting).order_by(PlatformSetting.key)).scalars().all()
    return [
        {"key": row.key, "value": row.value, "description": row.description, "updated_at": row.updated_at}
        for row in settings_rows
    ]


@router.patch("/settings/{key}")
def update_setting(
    key: str,
    payload: SettingUpdate,
    request: Request,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    setting = db.get(PlatformSetting, key)
    if setting is None:
        setting = PlatformSetting(key=key, value=payload.value)
        db.add(setting)
    else:
        setting.value = payload.value
        setting.updated_by_id = user.id
    audit(db, action="admin.setting_update", entity_type="setting", entity_id=None, actor=user, request=request, details={"key": key, "value": payload.value})
    db.commit()
    db.refresh(setting)
    return {"key": setting.key, "value": setting.value}