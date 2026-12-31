from __future__ import annotations

import builtins
import enum
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Index,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, enum.Enum):
    buyer = "buyer"
    owner = "owner"
    agency = "agency"
    admin = "admin"


class PropertyType(str, enum.Enum):
    apartment = "apartment"
    house = "house"
    villa = "villa"
    land = "land"
    commercial = "commercial"
    new_development = "new_development"
    luxury = "luxury"


class TransactionType(str, enum.Enum):
    sale = "sale"
    rent = "rent"


class ListingStatus(str, enum.Enum):
    draft = "draft"
    pending = "pending"
    active = "active"
    reserved = "reserved"
    unavailable = "unavailable"
    archived = "archived"


class DevelopmentStatus(str, enum.Enum):
    planning = "planning"
    under_construction = "under_construction"
    available = "available"
    completed = "completed"


class UnitStatus(str, enum.Enum):
    available = "available"
    reserved = "reserved"
    sold = "sold"


class HeatingType(str, enum.Enum):
    district = "district"
    gas = "gas"
    electric = "electric"
    oil = "oil"
    heat_pump = "heat_pump"
    wood = "wood"
    other = "other"


class RoomType(str, enum.Enum):
    living = "living"
    kitchen = "kitchen"
    bedroom = "bedroom"
    bathroom = "bathroom"
    hallway = "hallway"
    balcony = "balcony"
    other = "other"


class AssetKind(str, enum.Enum):
    model = "model"
    floor_plan = "floor_plan"


class InquiryStatus(str, enum.Enum):
    new = "new"
    responded = "responded"
    closed = "closed"
    spam = "spam"


class AppointmentStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    declined = "declined"
    completed = "completed"
    cancelled = "cancelled"


class ViewingOutcome(str, enum.Enum):
    interested = "interested"
    not_interested = "not_interested"
    no_show = "no_show"


class ReportReason(str, enum.Enum):
    inaccurate = "inaccurate"
    spam = "spam"
    fraud = "fraud"
    copyright = "copyright"
    other = "other"


class ReportStatus(str, enum.Enum):
    open = "open"
    reviewing = "reviewing"
    resolved = "resolved"
    dismissed = "dismissed"


class ModerationAction(str, enum.Enum):
    submit = "submit"
    approve = "approve"
    reject = "reject"
    verify = "verify"
    unverify = "unverify"
    archive = "archive"
    restore = "restore"
    delete = "delete"


class BaseEntity(Base):
    __abstract__ = True

    id: Mapped[int] = mapped_column(primary_key=True)


class User(BaseEntity):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(160))
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    role: Mapped[UserRole] = mapped_column(String(20), default=UserRole.buyer, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    profile: Mapped["Profile | None"] = relationship(back_populates="user", uselist=False)
    agency_memberships: Mapped[list["AgencyAgent"]] = relationship(back_populates="user")
    owned_properties: Mapped[list["Property"]] = relationship(back_populates="owner_user")
    favorites: Mapped[list["Favorite"]] = relationship(back_populates="user")
    inquiries: Mapped[list["Inquiry"]] = relationship(
        back_populates="user", foreign_keys="[Inquiry.user_id]"
    )
    appointments: Mapped[list["Appointment"]] = relationship(back_populates="user")
    property_views: Mapped[list["PropertyView"]] = relationship(back_populates="user")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User {self.id} {self.email} {self.role.value}>"


class Profile(BaseEntity):
    __tablename__ = "profiles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(10), default="bs")
    preferred_currency: Mapped[str] = mapped_column(String(3), default="BAM")
    default_city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user: Mapped[User] = relationship(back_populates="profile")


class Agency(BaseEntity):
    __tablename__ = "agencies"

    name: Mapped[str] = mapped_column(String(160))
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    website: Mapped[str | None] = mapped_column(String(300), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    address: Mapped[str | None] = mapped_column(String(300), nullable=True)
    primary_color: Mapped[str] = mapped_column(String(20), default="#9a7b4f")
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User] = relationship()
    agents: Mapped[list["AgencyAgent"]] = relationship(
        back_populates="agency", cascade="all, delete-orphan"
    )
    properties: Mapped[list["Property"]] = relationship(back_populates="agency")


class AgencyAgent(BaseEntity):
    __tablename__ = "agency_agents"
    __table_args__ = (UniqueConstraint("agency_id", "user_id", name="uq_agency_agent"),)

    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    agency: Mapped[Agency] = relationship(back_populates="agents")
    user: Mapped[User] = relationship(back_populates="agency_memberships")


class Location(BaseEntity):
    __tablename__ = "locations"
    __table_args__ = (
        UniqueConstraint("city", "municipality", "neighborhood", name="uq_location_triple"),
    )

    city: Mapped[str] = mapped_column(String(120), index=True)
    municipality: Mapped[str] = mapped_column(String(120))
    neighborhood: Mapped[str] = mapped_column(String(120))
    country: Mapped[str] = mapped_column(String(120), default="Bosnia and Herzegovina")
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    properties: Mapped[list["Property"]] = relationship(back_populates="location")


class Property(BaseEntity):
    __tablename__ = "properties"
    __table_args__ = (
        Index("ix_properties_status_created", "status", "created_at"),
        Index("ix_properties_type_tx", "property_type", "transaction_type"),
        Index("ix_properties_price", "price"),
        Index("ix_properties_location", "location_id"),
        Index("ix_properties_demo", "is_demo"),
    )

    reference: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)

    property_type: Mapped[PropertyType] = mapped_column(String(40), index=True)
    transaction_type: Mapped[TransactionType] = mapped_column(String(20), index=True)
    status: Mapped[ListingStatus] = mapped_column(String(20), default=ListingStatus.active, index=True)

    price: Mapped[float] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), default="BAM")
    area_m2: Mapped[float] = mapped_column(Numeric(10, 2))
    bedrooms: Mapped[int] = mapped_column(Integer, default=0)
    bathrooms: Mapped[float] = mapped_column(Numeric(4, 1), default=1.0)
    floors_total: Mapped[int] = mapped_column(Integer, default=1)
    floor_level: Mapped[int] = mapped_column(Integer, default=0)
    year_built: Mapped[int | None] = mapped_column(Integer, nullable=True)
    building_age_years: Mapped[int | None] = mapped_column(Integer, nullable=True)
    energy_class: Mapped[str | None] = mapped_column(String(8), nullable=True)
    energy_consumption_wh_m2: Mapped[int | None] = mapped_column(Integer, nullable=True)

    heating: Mapped[HeatingType] = mapped_column(String(24), default=HeatingType.electric)
    furnished: Mapped[bool] = mapped_column(Boolean, default=False)
    parking: Mapped[bool] = mapped_column(Boolean, default=False)
    elevator: Mapped[bool] = mapped_column(Boolean, default=False)
    balcony: Mapped[bool] = mapped_column(Boolean, default=False)
    terrace: Mapped[bool] = mapped_column(Boolean, default=False)
    new_construction: Mapped[bool] = mapped_column(Boolean, default=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    demo_note: Mapped[str | None] = mapped_column(String(240), nullable=True)

    address_line: Mapped[str | None] = mapped_column(String(300), nullable=True)
    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id"), index=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    coordinates_approximate: Mapped[bool] = mapped_column(Boolean, default=True)

    owner_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    agency_id: Mapped[int | None] = mapped_column(ForeignKey("agencies.id"), nullable=True, index=True)
    agent_id: Mapped[int | None] = mapped_column(ForeignKey("agency_agents.id"), nullable=True, index=True)

    view_count: Mapped[int] = mapped_column(Integer, default=0)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    location: Mapped[Location] = relationship(back_populates="properties")
    owner_user: Mapped[User | None] = relationship(back_populates="owned_properties")
    agency: Mapped[Agency | None] = relationship(back_populates="properties")
    images: Mapped[list["PropertyImage"]] = relationship(
        back_populates="property", cascade="all, delete-orphan", order_by="PropertyImage.order_index"
    )
    assets: Mapped[list["PropertyAsset"]] = relationship(
        back_populates="property", cascade="all, delete-orphan"
    )
    rooms: Mapped[list["Room"]] = relationship(back_populates="property", cascade="all, delete-orphan")
    amenities: Mapped[list["PropertyAmenity"]] = relationship(
        back_populates="property", cascade="all, delete-orphan"
    )
    inquiries: Mapped[list["Inquiry"]] = relationship(back_populates="property")
    appointments: Mapped[list["Appointment"]] = relationship(back_populates="property")
    views: Mapped[list["PropertyView"]] = relationship(back_populates="property")
    reports: Mapped[list["Report"]] = relationship(back_populates="property")
    favorites: Mapped[list["Favorite"]] = relationship(back_populates="property")

    @property
    def price_per_m2(self) -> float | None:
        if not self.area_m2 or float(self.area_m2) <= 0:
            return None
        return round(float(self.price) / float(self.area_m2), 2)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Property {self.reference} {self.title}>"


class PropertyImage(BaseEntity):
    __tablename__ = "property_images"

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(300))
    original_name: Mapped[str] = mapped_column(String(300))
    mime_type: Mapped[str] = mapped_column(String(80))
    size_bytes: Mapped[int] = mapped_column(Integer)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    property: Mapped[Property] = relationship(back_populates="images")

    @builtins.property
    def url(self) -> str:
        return f"/media/images/{self.filename}"


class PropertyAsset(BaseEntity):
    __tablename__ = "property_assets"
    __table_args__ = (Index("ix_assets_property_kind", "property_id", "kind"),)

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    kind: Mapped[AssetKind] = mapped_column(String(20), index=True)
    filename: Mapped[str] = mapped_column(String(300))
    original_name: Mapped[str] = mapped_column(String(300))
    mime_type: Mapped[str] = mapped_column(String(80))
    size_bytes: Mapped[int] = mapped_column(Integer)
    checksum_sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    metadata_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    property: Mapped[Property] = relationship(back_populates="assets")

    @builtins.property
    def url(self) -> str:
        return f"/media/assets/{self.filename}"

    @builtins.property
    def asset_metadata(self) -> dict[str, Any]:
        if not self.metadata_json:
            return {}
        import json

        try:
            return json.loads(self.metadata_json)
        except json.JSONDecodeError:
            return {}


class Room(BaseEntity):
    __tablename__ = "rooms"
    __table_args__ = (Index("ix_rooms_property", "property_id"), Index("ix_rooms_asset", "asset_id"))

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    asset_id: Mapped[int | None] = mapped_column(
        ForeignKey("property_assets.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str | None] = mapped_column(String(120), nullable=True)
    type: Mapped[RoomType] = mapped_column(String(24), default=RoomType.other, index=True)
    floor_index: Mapped[int] = mapped_column(Integer, default=0)
    area_m2: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    width_m: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    depth_m: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    camera_position_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    camera_target_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    property: Mapped[Property] = relationship(back_populates="rooms")


class Amenity(BaseEntity):
    __tablename__ = "amenities"
    __table_args__ = (UniqueConstraint("key", name="uq_amenity_key"),)

    key: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    name_bs: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str] = mapped_column(String(120))
    name_sr: Mapped[str | None] = mapped_column(String(120), nullable=True)
    name_hr: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category: Mapped[str] = mapped_column(String(60), default="general")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class PropertyAmenity(BaseEntity):
    __tablename__ = "property_amenities"
    __table_args__ = (UniqueConstraint("property_id", "amenity_id", name="uq_property_amenity"),)

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    amenity_id: Mapped[int] = mapped_column(ForeignKey("amenities.id", ondelete="CASCADE"), index=True)

    property: Mapped[Property] = relationship(back_populates="amenities")
    amenity: Mapped[Amenity] = relationship()


class Favorite(BaseEntity):
    __tablename__ = "favorites"
    __table_args__ = (UniqueConstraint("user_id", "property_id", name="uq_favorite_user_property"),)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User] = relationship(back_populates="favorites")
    property: Mapped[Property] = relationship(back_populates="favorites")


class Comparison(BaseEntity):
    __tablename__ = "comparisons"
    __table_args__ = (Index("ix_comparisons_user", "user_id"),)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(160), default="Comparison")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    items: Mapped[list["ComparisonItem"]] = relationship(
        back_populates="comparison", cascade="all, delete-orphan"
    )


class ComparisonItem(BaseEntity):
    __tablename__ = "comparison_items"
    __table_args__ = (
        UniqueConstraint("comparison_id", "property_id", name="uq_comparison_item"),
        Index("ix_comparison_items_property", "property_id"),
    )

    comparison_id: Mapped[int] = mapped_column(
        ForeignKey("comparisons.id", ondelete="CASCADE"), index=True
    )
    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    comparison: Mapped[Comparison] = relationship(back_populates="items")
    property: Mapped[Property] = relationship()


class Inquiry(BaseEntity):
    __tablename__ = "inquiries"
    __table_args__ = (
        Index("ix_inquiries_property_status", "property_id", "status"),
        Index("ix_inquiries_created", "created_at"),
    )

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(320))
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    message: Mapped[str] = mapped_column(Text)
    preferred_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    preferred_time_slot: Mapped[str | None] = mapped_column(String(40), nullable=True)
    status: Mapped[InquiryStatus] = mapped_column(String(20), default=InquiryStatus.new, index=True)
    is_spam: Mapped[bool] = mapped_column(Boolean, default=False)
    response_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    responded_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    property: Mapped[Property] = relationship(back_populates="inquiries")
    user: Mapped[User | None] = relationship(
        back_populates="inquiries", foreign_keys="[Inquiry.user_id]"
    )


class Appointment(BaseEntity):
    __tablename__ = "appointments"
    __table_args__ = (
        Index("ix_appointments_property", "property_id", "preferred_start"),
    )

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(320))
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    preferred_start: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[AppointmentStatus] = mapped_column(String(20), default=AppointmentStatus.pending, index=True)
    viewing_outcome: Mapped[ViewingOutcome | None] = mapped_column(String(24), nullable=True)
    assigned_agency_id: Mapped[int | None] = mapped_column(ForeignKey("agencies.id"), nullable=True)
    assigned_agent_id: Mapped[int | None] = mapped_column(ForeignKey("agency_agents.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    property: Mapped[Property] = relationship(back_populates="appointments")
    user: Mapped[User | None] = relationship(back_populates="appointments")


class PropertyView(BaseEntity):
    __tablename__ = "property_views"
    __table_args__ = (
        Index("ix_views_property_created", "property_id", "created_at"),
        Index("ix_views_session", "session_id"),
    )

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    property: Mapped[Property] = relationship(back_populates="views")
    user: Mapped[User | None] = relationship(back_populates="property_views")


class Report(BaseEntity):
    __tablename__ = "reports"
    __table_args__ = (Index("ix_reports_status_created", "status", "created_at"),)

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    reporter_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reporter_name: Mapped[str] = mapped_column(String(160))
    reporter_email: Mapped[str] = mapped_column(String(320))
    reporter_phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reason: Mapped[ReportReason] = mapped_column(String(24), index=True)
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[ReportStatus] = mapped_column(String(20), default=ReportStatus.open, index=True)
    resolution_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    resolved_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    property: Mapped[Property] = relationship(back_populates="reports")


class ModerationRecord(BaseEntity):
    __tablename__ = "moderation_records"
    __table_args__ = (Index("ix_moderation_property", "property_id", "created_at"),)

    property_id: Mapped[int] = mapped_column(ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    admin_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[ModerationAction] = mapped_column(String(24), index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class AuditEvent(BaseEntity):
    __tablename__ = "audit_events"
    __table_args__ = (Index("ix_audit_created", "created_at"), Index("ix_audit_actor", "actor_user_id"))

    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(120), index=True)
    entity_type: Mapped[str] = mapped_column(String(80))
    entity_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    details_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class PasswordResetToken(BaseEntity):
    __tablename__ = "password_reset_tokens"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class EmailVerificationToken(BaseEntity):
    __tablename__ = "email_verification_tokens"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Development(BaseEntity):
    __tablename__ = "developments"
    __table_args__ = (Index("ix_developments_status", "status"),)

    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    tagline: Mapped[str | None] = mapped_column(String(240), nullable=True)
    description: Mapped[str] = mapped_column(Text)
    city: Mapped[str] = mapped_column(String(120), index=True)
    municipality: Mapped[str] = mapped_column(String(120))
    neighborhood: Mapped[str] = mapped_column(String(120))
    country: Mapped[str] = mapped_column(String(120), default="Bosnia and Herzegovina")
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[DevelopmentStatus] = mapped_column(String(40), default=DevelopmentStatus.available, index=True)
    launch_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    hero_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    units: Mapped[list["Unit"]] = relationship(back_populates="development", cascade="all, delete-orphan")


class Unit(BaseEntity):
    __tablename__ = "units"
    __table_args__ = (
        UniqueConstraint("development_id", "unit_number", name="uq_unit_development_number"),
        Index("ix_units_development", "development_id"),
        Index("ix_units_status", "status"),
    )

    development_id: Mapped[int] = mapped_column(ForeignKey("developments.id", ondelete="CASCADE"), index=True)
    unit_number: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(160))
    unit_type: Mapped[str] = mapped_column(String(60), default="apartment")
    area_m2: Mapped[float] = mapped_column(Numeric(10, 2))
    price_bam: Mapped[float] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), default="BAM")
    bedrooms: Mapped[int] = mapped_column(Integer, default=0)
    bathrooms: Mapped[float] = mapped_column(Numeric(4, 1), default=1.0)
    floor_level: Mapped[int] = mapped_column(Integer, default=0)
    floors_total: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[UnitStatus] = mapped_column(String(20), default=UnitStatus.available, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    features: Mapped[list[str]] = mapped_column(JSON, default=list)
    floor_plan: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    x: Mapped[float] = mapped_column(Float, default=0.0)
    y: Mapped[float] = mapped_column(Float, default=0.0)
    z: Mapped[float] = mapped_column(Float, default=0.0)
    width_m: Mapped[float] = mapped_column(Float, default=8.0)
    depth_m: Mapped[float] = mapped_column(Float, default=5.0)
    rotation_y: Mapped[float] = mapped_column(Float, default=0.0)
    property_id: Mapped[int | None] = mapped_column(ForeignKey("properties.id", ondelete="SET NULL"), nullable=True, index=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    development: Mapped[Development] = relationship(back_populates="units")
    property: Mapped[Property | None] = relationship()


class PlatformSetting(Base):
    __tablename__ = "platform_settings"

    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    value: Mapped[str] = mapped_column(Text, default="null")
    description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)