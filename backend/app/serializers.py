from __future__ import annotations

import json
from typing import Any

from app.config import settings
from app.models import (
    Amenity,
    Appointment,
    Comparison,
    Development,
    Inquiry,
    Property,
    PropertyAsset,
    PropertyImage,
    Room,
    Unit,
    User,
)
from app.schemas import (
    AgencyBrief,
    AppointmentRead,
    ComparisonRead,
    ImageRead,
    InquiryRead,
    OwnerBrief,
    PropertyDetail,
    PropertySummary,
    DevelopmentDetail,
    DevelopmentSummary,
    DevelopmentUnitRead,
    RoomRead,
    AssetRead,
    AmenityRead,
)


def _eur(price: float) -> tuple[float | None, float | None, str | None]:
    if settings.eur_per_bam is None:
        return None, None, None
    return round(price * settings.eur_per_bam, 2), settings.eur_per_bam, settings.eur_rate_updated_at


def _primary_image(property_: Property) -> PropertyImage | None:
    for image in property_.images:
        if image.is_primary:
            return image
    return property_.images[0] if property_.images else None


def _has_3d(property_: Property) -> bool:
    return any(getattr(asset.kind, "value", asset.kind) == "model" and asset.is_active for asset in property_.assets)


def property_summary(property_: Property) -> PropertySummary:
    location = property_.location
    price_eur, rate, updated = _eur(float(property_.price))
    return PropertySummary(
        id=property_.id,
        reference=property_.reference,
        slug=property_.slug,
        title=property_.title,
        property_type=property_.property_type,
        transaction_type=property_.transaction_type,
        status=property_.status,
        price=float(property_.price),
        currency=property_.currency,
        area_m2=float(property_.area_m2),
        bedrooms=property_.bedrooms,
        bathrooms=float(property_.bathrooms),
        floor_level=property_.floor_level,
        year_built=property_.year_built,
        city=location.city if location else "",
        municipality=location.municipality if location else "",
        neighborhood=location.neighborhood if location else "",
        primary_image_url=_primary_image(property_).url if _primary_image(property_) else None,
        is_demo=property_.is_demo,
        verified=property_.verified,
        has_3d=_has_3d(property_),
        price_per_m2=property_.price_per_m2,
        latitude=property_.latitude,
        longitude=property_.longitude,
        price_eur=price_eur,
        exchange_rate=rate,
        exchange_rate_updated_at=updated,
        created_at=property_.created_at,
    )


def owner_brief(user: User | None, agency=None) -> OwnerBrief | None:
    if user is None:
        return None
    return OwnerBrief(
        id=user.id,
        full_name=user.full_name,
        phone=user.phone,
        agency=AgencyBrief(
            id=agency.id,
            name=agency.name,
            slug=agency.slug,
            logo_url=agency.logo_url,
            phone=agency.phone,
            email=agency.email,
            verified_at=agency.verified_at,
        )
        if agency
        else None,
    )


def property_detail(
    property_: Property,
    *,
    is_favorite: bool = False,
    favorite_count: int = 0,
    inquiry_count: int = 0,
) -> PropertyDetail:
    price_eur, rate, updated = _eur(float(property_.price))
    images = [
        ImageRead(
            id=image.id,
            url=image.url,
            order_index=image.order_index,
            is_primary=image.is_primary,
            width=image.width,
            height=image.height,
        )
        for image in property_.images
    ]
    assets = [
        AssetRead(
            id=asset.id,
            kind=asset.kind,
            url=asset.url,
            mime_type=asset.mime_type,
            size_bytes=asset.size_bytes,
            metadata=_asset_metadata(asset),
            width=asset.width,
            height=asset.height,
            created_at=asset.created_at,
        )
        for asset in property_.assets
        if asset.is_active
    ]
    rooms = [
        RoomRead(
            id=room.id,
            name=room.name,
            name_en=room.name_en,
            type=room.type,
            floor_index=room.floor_index,
            area_m2=float(room.area_m2) if room.area_m2 is not None else None,
            width_m=float(room.width_m) if room.width_m is not None else None,
            depth_m=float(room.depth_m) if room.depth_m is not None else None,
            description=room.description,
            camera_position=_json_or_none(room.camera_position_json),
            camera_target=_json_or_none(room.camera_target_json),
        )
        for room in property_.rooms
    ]
    amenities = [AmenityRead(**_amenity_read_values(item.amenity)) for item in property_.amenities]
    owner = owner_brief(property_.owner_user, property_.agency)
    location = property_.location
    return PropertyDetail(
        id=property_.id,
        reference=property_.reference,
        slug=property_.slug,
        title=property_.title,
        property_type=property_.property_type,
        transaction_type=property_.transaction_type,
        status=property_.status,
        price=float(property_.price),
        currency=property_.currency,
        area_m2=float(property_.area_m2),
        bedrooms=property_.bedrooms,
        bathrooms=float(property_.bathrooms),
        floor_level=property_.floor_level,
        year_built=property_.year_built,
        city=location.city if location else "",
        municipality=location.municipality if location else "",
        neighborhood=location.neighborhood if location else "",
        primary_image_url=_primary_image(property_).url if _primary_image(property_) else None,
        is_demo=property_.is_demo,
        verified=property_.verified,
        has_3d=_has_3d(property_),
        price_per_m2=property_.price_per_m2,
        latitude=property_.latitude,
        longitude=property_.longitude,
        price_eur=price_eur,
        exchange_rate=rate,
        exchange_rate_updated_at=updated,
        created_at=property_.created_at,
        description=property_.description,
        address_line=property_.address_line,
        floors_total=property_.floors_total,
        building_age_years=property_.building_age_years,
        heating=property_.heating,
        furnished=property_.furnished,
        parking=property_.parking,
        elevator=property_.elevator,
        balcony=property_.balcony,
        terrace=property_.terrace,
        new_construction=property_.new_construction,
        energy_class=property_.energy_class,
        energy_consumption_wh_m2=property_.energy_consumption_wh_m2,
        coordinates_approximate=property_.coordinates_approximate,
        owner=owner,
        amenities=amenities,
        images=images,
        rooms=rooms,
        assets=assets,
        view_count=property_.view_count,
        favorite_count=favorite_count,
        inquiry_count=inquiry_count,
        is_favorite=is_favorite,
    )


def _asset_metadata(asset: PropertyAsset) -> dict[str, Any]:
    if not asset.metadata_json:
        return {}
    try:
        return json.loads(asset.metadata_json)
    except json.JSONDecodeError:
        return {}


def _json_or_none(value: str | None) -> Any:
    if not value:
        return None
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return None


def _amenity_read_values(amenity: Amenity) -> dict[str, Any]:
    return {
        "id": amenity.id,
        "key": amenity.key,
        "name_bs": amenity.name_bs,
        "name_en": amenity.name_en,
        "name_sr": amenity.name_sr,
        "name_hr": amenity.name_hr,
        "category": amenity.category,
        "is_active": amenity.is_active,
    }


def inquiry_read(inquiry: Inquiry, property_title: str | None = None) -> InquiryRead:
    return InquiryRead(
        id=inquiry.id,
        property_id=inquiry.property_id,
        property_title=property_title,
        name=inquiry.name,
        email=inquiry.email,
        phone=inquiry.phone,
        message=inquiry.message,
        preferred_date=inquiry.preferred_date,
        preferred_time_slot=inquiry.preferred_time_slot,
        status=inquiry.status,
        response_text=inquiry.response_text,
        responded_at=inquiry.responded_at,
        created_at=inquiry.created_at,
    )


def appointment_read(appointment: Appointment, property_title: str | None = None) -> AppointmentRead:
    return AppointmentRead(
        id=appointment.id,
        property_id=appointment.property_id,
        property_title=property_title,
        name=appointment.name,
        email=appointment.email,
        phone=appointment.phone,
        preferred_start=appointment.preferred_start,
        duration_minutes=appointment.duration_minutes,
        message=appointment.message,
        status=appointment.status,
        viewing_outcome=(getattr(appointment.viewing_outcome, "value", appointment.viewing_outcome)) if appointment.viewing_outcome else None,
        created_at=appointment.created_at,
    )


def comparison_read(comparison: Comparison, properties: list[Property]) -> ComparisonRead:
    from app.schemas import ComparisonItemRead

    return ComparisonRead(
        id=comparison.id,
        name=comparison.name,
        created_at=comparison.created_at,
        items=[ComparisonItemRead(id=item.id, property_id=item.property_id, added_at=item.created_at) for item in comparison.items],
        properties=[property_summary(property_) for property_ in properties],
    )


def unit_read(unit: Unit) -> DevelopmentUnitRead:
    return DevelopmentUnitRead(
        id=unit.id,
        unit_number=unit.unit_number,
        name=unit.name,
        unit_type=unit.unit_type,
        area_m2=float(unit.area_m2),
        price_bam=float(unit.price_bam),
        currency=unit.currency,
        bedrooms=unit.bedrooms,
        bathrooms=float(unit.bathrooms),
        floor_level=unit.floor_level,
        floors_total=unit.floors_total,
        status=unit.status,
        description=unit.description,
        features=list(unit.features or []),
        floor_plan=list(unit.floor_plan or []),
        x=float(unit.x),
        y=float(unit.y),
        z=float(unit.z),
        width_m=float(unit.width_m),
        depth_m=float(unit.depth_m),
        rotation_y=float(unit.rotation_y),
        property_id=unit.property_id,
        is_demo=unit.is_demo,
    )


def development_summary(development: Development) -> DevelopmentSummary:
    units = development.units
    return DevelopmentSummary(
        id=development.id,
        slug=development.slug,
        name=development.name,
        tagline=development.tagline,
        city=development.city,
        municipality=development.municipality,
        neighborhood=development.neighborhood,
        status=development.status,
        unit_count=len(units),
        available_units=sum(
            1 for unit in units if getattr(unit.status, "value", unit.status) == "available"
        ),
        is_demo=development.is_demo,
    )


def development_detail(development: Development) -> DevelopmentDetail:
    summary = development_summary(development)
    return DevelopmentDetail(
        **summary.model_dump(),
        description=development.description,
        latitude=development.latitude,
        longitude=development.longitude,
        launch_date=development.launch_date,
        hero_image_url=development.hero_image_url,
        units=[unit_read(unit) for unit in sorted(development.units, key=lambda item: item.unit_number)],
    )