from __future__ import annotations

import json
from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import (
    AppointmentStatus,
    AssetKind,
    AssetKind,
    DevelopmentStatus,
    HeatingType,
    UnitStatus,
    InquiryStatus,
    ListingStatus,
    PropertyType,
    ReportReason,
    ReportStatus,
    RoomType,
    TransactionType,
    UserRole,
)


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ProfileRead(ORMModel):
    bio: str | None = None
    avatar_url: str | None = None
    preferred_language: str = "bs"
    preferred_currency: str = "BAM"
    default_city: str | None = None
    phone: str | None = None


class UserRead(ORMModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None = None
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime
    profile: ProfileRead | None = None


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    role: Literal["buyer", "owner", "agency"] = "buyer"
    agency_name: str | None = Field(default=None, max_length=160)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class Token(ORMModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserRead


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    bio: str | None = Field(default=None, max_length=2000)
    preferred_language: Literal["bs", "en", "sr", "hr"] = "bs"
    preferred_currency: Literal["BAM", "EUR"] = "BAM"
    default_city: str | None = Field(default=None, max_length=120)


class MessageResponse(BaseModel):
    message: str
    detail: dict[str, Any] | None = None


class LocationRead(ORMModel):
    id: int
    city: str
    municipality: str
    neighborhood: str
    country: str
    latitude: float | None = None
    longitude: float | None = None
    slug: str


class LocationCreate(BaseModel):
    city: str = Field(min_length=2, max_length=120)
    municipality: str = Field(min_length=1, max_length=120)
    neighborhood: str = Field(min_length=1, max_length=120)
    country: str = "Bosnia and Herzegovina"
    latitude: float | None = None
    longitude: float | None = None
    slug: str | None = None


class LocationUpdate(LocationCreate):
    slug: str | None = None


class AmenityRead(ORMModel):
    id: int
    key: str
    name_bs: str
    name_en: str
    name_sr: str | None = None
    name_hr: str | None = None
    category: str = "general"
    is_active: bool = True


class AmenityCreate(BaseModel):
    key: str = Field(min_length=2, max_length=60)
    name_bs: str
    name_en: str
    name_sr: str | None = None
    name_hr: str | None = None
    category: str = "general"
    is_active: bool = True


class AmenityUpdate(BaseModel):
    name_bs: str | None = None
    name_en: str | None = None
    name_sr: str | None = None
    name_hr: str | None = None
    category: str | None = None
    is_active: bool | None = None


class ImageRead(ORMModel):
    id: int
    url: str
    order_index: int
    is_primary: bool
    width: int | None = None
    height: int | None = None


class AssetRead(ORMModel):
    id: int
    kind: AssetKind
    url: str
    mime_type: str
    size_bytes: int
    metadata: dict[str, Any] = Field(default_factory=dict)
    width: int | None = None
    height: int | None = None
    created_at: datetime


class RoomRead(ORMModel):
    id: int
    name: str
    name_en: str | None = None
    type: RoomType
    floor_index: int
    area_m2: float | None = None
    width_m: float | None = None
    depth_m: float | None = None
    description: str | None = None
    camera_position: list[float] | None = None
    camera_target: list[float] | None = None

    @field_validator("camera_position", "camera_target", mode="before")
    @classmethod
    def _parse_json(cls, value: Any) -> Any:
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except json.JSONDecodeError:
                return None
        if isinstance(value, dict):
            value = [value.get("x"), value.get("y"), value.get("z")]
        return value


class AgencyBrief(ORMModel):
    id: int
    name: str
    slug: str
    logo_url: str | None = None
    phone: str | None = None
    email: str | None = None
    verified_at: datetime | None = None


class OwnerBrief(ORMModel):
    id: int
    full_name: str
    phone: str | None = None
    agency: AgencyBrief | None = None


class PropertySummary(ORMModel):
    id: int
    reference: str
    slug: str
    title: str
    property_type: PropertyType
    transaction_type: TransactionType
    status: ListingStatus
    price: float
    currency: str
    area_m2: float
    bedrooms: int
    bathrooms: float
    floor_level: int
    year_built: int | None = None
    city: str
    municipality: str
    neighborhood: str
    primary_image_url: str | None = None
    is_demo: bool
    verified: bool
    has_3d: bool
    price_per_m2: float | None = None
    latitude: float | None = None
    longitude: float | None = None
    price_eur: float | None = None
    exchange_rate: float | None = None
    exchange_rate_updated_at: str | None = None
    created_at: datetime


class PropertyDetail(PropertySummary):
    description: str
    address_line: str | None = None
    bathrooms_note: str | None = None
    floors_total: int = 1
    building_age_years: int | None = None
    heating: HeatingType = HeatingType.electric
    furnished: bool = False
    parking: bool = False
    elevator: bool = False
    balcony: bool = False
    terrace: bool = False
    new_construction: bool = False
    energy_class: str | None = None
    energy_consumption_wh_m2: int | None = None
    coordinates_approximate: bool = True
    owner: OwnerBrief | None = None
    amenities: list[AmenityRead] = Field(default_factory=list)
    images: list[ImageRead] = Field(default_factory=list)
    rooms: list[RoomRead] = Field(default_factory=list)
    assets: list[AssetRead] = Field(default_factory=list)
    view_count: int = 0
    favorite_count: int = 0
    inquiry_count: int = 0
    is_favorite: bool = False


class PropertyPage(BaseModel):
    items: list[PropertySummary]
    total: int
    page: int
    page_size: int
    pages: int
    has_next: bool


class DevelopmentUnitRead(ORMModel):
    id: int
    unit_number: str
    name: str
    unit_type: str
    area_m2: float
    price_bam: float
    currency: str
    bedrooms: int
    bathrooms: float
    floor_level: int
    floors_total: int
    status: UnitStatus
    description: str
    features: list[str]
    floor_plan: list[dict[str, Any]]
    x: float
    y: float
    z: float
    width_m: float
    depth_m: float
    rotation_y: float
    property_id: int | None = None
    is_demo: bool = True


class DevelopmentSummary(ORMModel):
    id: int
    slug: str
    name: str
    tagline: str | None = None
    city: str
    municipality: str
    neighborhood: str
    status: DevelopmentStatus
    unit_count: int
    available_units: int
    is_demo: bool = True


class DevelopmentDetail(DevelopmentSummary):
    description: str
    latitude: float | None = None
    longitude: float | None = None
    launch_date: date | None = None
    hero_image_url: str | None = None
    units: list[DevelopmentUnitRead] = Field(default_factory=list)


class ReportCreate(BaseModel):
    property_id: int
    reporter_name: str = Field(min_length=2, max_length=160)
    reporter_email: EmailStr
    reporter_phone: str | None = Field(default=None, max_length=32)
    reason: ReportReason
    description: str = Field(min_length=10, max_length=2000)
    website: str | None = Field(default=None, max_length=200, description="Honeypot; must remain empty")


class InquiryCreate(BaseModel):
    property_id: int
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=32)
    message: str = Field(min_length=10, max_length=4000)
    preferred_date: date | None = None
    preferred_time_slot: str | None = Field(default=None, max_length=40)
    website: str | None = Field(default=None, max_length=200, description="Honeypot; must remain empty")


class InquiryRead(ORMModel):
    id: int
    property_id: int
    property_title: str | None = None
    name: str
    email: EmailStr
    phone: str | None = None
    message: str
    preferred_date: date | None = None
    preferred_time_slot: str | None = None
    status: InquiryStatus
    response_text: str | None = None
    responded_at: datetime | None = None
    created_at: datetime


class InquiryStatusUpdate(BaseModel):
    status: InquiryStatus
    response_text: str | None = Field(default=None, max_length=4000)


class InquiryResponseUpdate(BaseModel):
    response_text: str = Field(min_length=1, max_length=4000)


class AppointmentCreate(BaseModel):
    property_id: int
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=32)
    preferred_start: datetime
    duration_minutes: int = Field(default=30, ge=15, le=240)
    message: str | None = Field(default=None, max_length=2000)


class AppointmentRead(ORMModel):
    id: int
    property_id: int
    property_title: str | None = None
    name: str
    email: EmailStr
    phone: str | None = None
    preferred_start: datetime
    duration_minutes: int
    message: str | None = None
    status: AppointmentStatus
    viewing_outcome: str | None = None
    created_at: datetime


class AppointmentUpdate(BaseModel):
    status: AppointmentStatus | None = None
    viewing_outcome: str | None = None
    assigned_agent_id: int | None = None


class ComparisonCreate(BaseModel):
    name: str = Field(default="Comparison", min_length=1, max_length=160)
    property_ids: list[int] = Field(min_length=2, max_length=4)


class ComparisonItemAdd(BaseModel):
    property_id: int


class ComparisonItemRead(ORMModel):
    id: int
    property_id: int
    added_at: datetime


class ComparisonRead(ORMModel):
    id: int
    name: str
    created_at: datetime
    items: list[ComparisonItemRead]
    properties: list[PropertySummary] = Field(default_factory=list)


class FavoritePage(BaseModel):
    items: list[PropertySummary]
    total: int


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None
    is_verified: bool | None = None


class PropertyStatusUpdate(BaseModel):
    status: ListingStatus
    notes: str | None = None


class ReportUpdateRequest(BaseModel):
    status: ReportStatus
    resolution_notes: str | None = Field(default=None, max_length=2000)


class SettingUpdate(BaseModel):
    value: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=8, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=10)





class PropertyWrite(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=20, max_length=8000)
    property_type: PropertyType
    transaction_type: TransactionType
    price: float = Field(gt=0, le=100_000_000)
    currency: str = "BAM"
    area_m2: float = Field(gt=0, le=1_000_000)
    bedrooms: int = Field(ge=0, le=50)
    bathrooms: float = Field(ge=0, le=100)
    floors_total: int = Field(ge=1, le=200)
    floor_level: int = Field(ge=-5, le=500)
    year_built: int | None = Field(default=None, ge=1800, le=2100)
    heating: HeatingType = HeatingType.electric
    furnished: bool = False
    parking: bool = False
    elevator: bool = False
    balcony: bool = False
    terrace: bool = False
    new_construction: bool = False
    energy_class: str | None = None
    energy_consumption_wh_m2: int | None = Field(default=None, ge=0, le=5000)
    address_line: str | None = Field(default=None, max_length=300)
    location_id: int
    latitude: float | None = None
    longitude: float | None = None
    coordinates_approximate: bool = True
    amenity_keys: list[str] = Field(default_factory=list)
    agent_id: int | None = None


class PropertyUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=20, max_length=8000)
    property_type: PropertyType | None = None
    transaction_type: TransactionType | None = None
    price: float | None = Field(default=None, gt=0, le=100_000_000)
    currency: str | None = None
    area_m2: float | None = Field(default=None, gt=0, le=1_000_000)
    bedrooms: int | None = Field(default=None, ge=0, le=50)
    bathrooms: float | None = Field(default=None, ge=0, le=100)
    floors_total: int | None = Field(default=None, ge=1, le=200)
    floor_level: int | None = Field(default=None, ge=-5, le=500)
    year_built: int | None = Field(default=None, ge=1800, le=2100)
    heating: HeatingType | None = None
    furnished: bool | None = None
    parking: bool | None = None
    elevator: bool | None = None
    balcony: bool | None = None
    terrace: bool | None = None
    new_construction: bool | None = None
    energy_class: str | None = None
    energy_consumption_wh_m2: int | None = None
    address_line: str | None = None
    location_id: int | None = None
    latitude: float | None = None
    longitude: float | None = None
    coordinates_approximate: bool | None = None
    amenity_keys: list[str] | None = None
    agent_id: int | None = None
    status: ListingStatus | None = None


class DashboardPropertyRead(ORMModel):
    id: int
    reference: str
    slug: str
    title: str
    status: ListingStatus
    price: float
    currency: str
    area_m2: float
    city: str
    neighborhood: str
    property_type: PropertyType
    transaction_type: TransactionType
    is_demo: bool
    verified: bool
    has_3d: bool
    image_count: int
    view_count: int
    favorite_count: int
    inquiry_count: int
    appointment_count: int
    created_at: datetime
    updated_at: datetime


class ActivityItem(BaseModel):
    action: str
    entity_type: str
    entity_id: int | None = None
    created_at: datetime
    actor: str | None = None


class DashboardSummary(ORMModel):
    total_properties: int
    active_properties: int
    pending_properties: int
    archived_properties: int
    views_30_days: int
    inquiries: int
    appointments: int
    favorites_received: int
    recent_activity: list[ActivityItem] = Field(default_factory=list)


class AgencyAgentRead(ORMModel):
    id: int
    user_id: int
    full_name: str
    email: EmailStr
    title: str | None = None
    is_active: bool
    created_at: datetime


class AgencyRead(ORMModel):
    id: int
    name: str
    slug: str
    description: str | None = None
    phone: str | None = None
    email: str | None = None
    website: str | None = None
    address: str | None = None
    primary_color: str = "#9a7b4f"
    logo_url: str | None = None
    verified_at: datetime | None = None
    agents: list[AgencyAgentRead] = Field(default_factory=list)


class AgencyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    phone: str | None = None
    email: str | None = None
    website: str | None = None
    address: str | None = None
    primary_color: str | None = None
    logo_url: str | None = None


class AgencyAgentCreate(BaseModel):
    email: EmailStr
    title: str | None = Field(default=None, max_length=120)


class AgencyAgentUpdate(BaseModel):
    title: str | None = None
    is_active: bool | None = None


class UploadResult(BaseModel):
    id: int
    url: str
    kind: str
    filename: str
    size_bytes: int
    width: int | None = None
    height: int | None = None
    metadata: dict = Field(default_factory=dict)




class PropertyAdminRead(ORMModel):
    id: int
    reference: str
    slug: str
    title: str
    status: ListingStatus
    property_type: PropertyType
    transaction_type: TransactionType
    price: float
    currency: str
    area_m2: float
    city: str
    neighborhood: str
    is_demo: bool
    verified: bool
    owner_name: str | None = None
    agency_name: str | None = None
    created_at: datetime


class AdminPropertyUpdate(BaseModel):
    status: ListingStatus | None = None
    verified: bool | None = None
    notes: str | None = Field(default=None, max_length=2000)


class AgencyAdminRead(ORMModel):
    id: int
    name: str
    slug: str
    user_id: int
    user_name: str | None = None
    property_count: int = 0
    verified_at: datetime | None = None


class AgencyCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    slug: str | None = None
    user_id: int
    description: str | None = None
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    primary_color: str = "#9a7b4f"


class ReportAdminRead(ORMModel):
    id: int
    property_id: int
    property_title: str | None = None
    reporter_name: str
    reporter_email: str
    reason: ReportReason
    description: str
    status: ReportStatus
    resolution_notes: str | None = None
    created_at: datetime
    resolved_at: datetime | None = None


class AssetAdminRead(ORMModel):
    id: int
    property_id: int
    property_reference: str | None = None
    kind: AssetKind
    filename: str
    original_name: str
    mime_type: str
    size_bytes: int
    created_at: datetime


class AuditEventRead(ORMModel):
    id: int
    actor_user_id: int | None = None
    action: str
    entity_type: str
    entity_id: int | None = None
    details_json: str | None = None
    ip_address: str | None = None
    created_at: datetime


class SettingRead(ORMModel):
    key: str
    value: str
    description: str | None = None
    updated_at: datetime


class StatsRead(BaseModel):
    users: int
    buyers: int
    owners: int
    agencies: int
    admins: int
    properties: int
    active_listings: int
    demo_properties: int
    inquiries: int
    appointments: int
    reports_open: int
    views_30_days: int
    favorites: int