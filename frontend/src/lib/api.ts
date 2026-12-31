export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : JSON.stringify(detail));
    this.status = status;
    this.detail = detail;
  }
}

let token: string | null = localStorage.getItem("estate3d_token");

export function setToken(next: string | null) {
  token = next;
  if (next) localStorage.setItem("estate3d_token", next);
  else localStorage.removeItem("estate3d_token");
}

export function getToken() {
  return token;
}

async function parse(response: Response): Promise<any> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await parse(response);
  if (!response.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail)
        : `Request failed (${response.status})`;
    throw new ApiError(response.status, detail);
  }
  return data as T;
}

function buildQuery(params: Record<string, unknown>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, String(item)));
    } else if (typeof value === "boolean") {
      search.set(key, value ? "true" : "false");
    } else {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface MetaConfig {
  app_name: string;
  primary_currency: string;
  eur_per_bam: number | null;
  eur_rate_updated_at: string | null;
  map_style_url: string;
  maplibre_token: string | null;
  email_enabled: boolean;
  registration_enabled: boolean;
}

export interface LocationRead {
  id: number;
  city: string;
  municipality: string;
  neighborhood: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  slug: string;
}

export interface PropertySummary {
  id: number;
  reference: string;
  slug: string;
  title: string;
  property_type: "apartment" | "house" | "villa" | "land" | "commercial" | "new_development" | "luxury";
  transaction_type: "sale" | "rent";
  status: "draft" | "pending" | "active" | "reserved" | "unavailable" | "archived";
  price: number;
  currency: string;
  area_m2: number;
  bedrooms: number;
  bathrooms: number;
  floor_level: number;
  year_built: number | null;
  city: string;
  municipality: string;
  neighborhood: string;
  primary_image_url: string | null;
  is_demo: boolean;
  verified: boolean;
  has_3d: boolean;
  price_per_m2: number | null;
  latitude: number | null;
  longitude: number | null;
  is_favorite?: boolean;
  price_eur: number | null;
  exchange_rate: number | null;
  exchange_rate_updated_at: string | null;
  created_at: string;
  amenities?: { id: number; name_bs: string; name_en: string }[];
}

export interface PropertyPage {
  items: PropertySummary[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  has_next: boolean;
}

export interface DevelopmentUnit {
  id: number;
  unit_number: string;
  name: string;
  unit_type: string;
  area_m2: number;
  price_bam: number;
  currency: string;
  bedrooms: number;
  bathrooms: number;
  floor_level: number;
  floors_total: number;
  status: "available" | "reserved" | "sold";
  description: string;
  features: string[];
  floor_plan: Array<{
    id: string;
    name: string;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    area_m2: number | null;
  }>;
  x: number;
  y: number;
  z: number;
  width_m: number;
  depth_m: number;
  rotation_y: number;
  property_id: number | null;
  is_demo: boolean;
}

export interface DevelopmentSummary {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  city: string;
  municipality: string;
  neighborhood: string;
  status: "planning" | "under_construction" | "available" | "completed";
  unit_count: number;
  available_units: number;
  is_demo: boolean;
}

export interface DevelopmentDetail extends DevelopmentSummary {
  description: string;
  latitude: number | null;
  longitude: number | null;
  launch_date: string | null;
  hero_image_url: string | null;
  units: DevelopmentUnit[];
}

export interface Room {
  id: number;
  name: string;
  name_en: string | null;
  type: "living" | "kitchen" | "bedroom" | "bathroom" | "hallway" | "balcony" | "other";
  floor_index: number;
  area_m2: number | null;
  width_m: number | null;
  depth_m: number | null;
  description: string | null;
  camera_position: [number, number, number] | null;
  camera_target: [number, number, number] | null;
}

export interface Asset {
  id: number;
  kind: "model" | "floor_plan";
  url: string;
  mime_type: string;
  size_bytes: number;
  metadata: {
    label?: string;
    rooms?: Room[];
    cameras?: { id: string; room: string; position: [number, number, number]; target: [number, number, number] }[];
    width?: number;
    depth?: number;
    [key: string]: unknown;
  };
  width: number | null;
  height: number | null;
  created_at: string;
}

export interface Amenity {
  id: number;
  key: string;
  name_bs: string;
  name_en: string;
  name_sr: string | null;
  name_hr: string | null;
  category: string;
  is_active: boolean;
}

export interface OwnerBrief {
  id: number;
  full_name: string;
  phone: string | null;
  agency: {
    id: number;
    name: string;
    slug: string;
    logo_url: string | null;
    phone: string | null;
    email: string | null;
    verified_at: string | null;
  } | null;
}

export interface PropertyDetail extends PropertySummary {
  description: string;
  address_line: string | null;
  floors_total: number;
  building_age_years: number | null;
  heating: string;
  furnished: boolean;
  parking: boolean;
  elevator: boolean;
  balcony: boolean;
  terrace: boolean;
  new_construction: boolean;
  energy_class: string | null;
  energy_consumption_wh_m2: number | null;
  coordinates_approximate: boolean;
  owner: OwnerBrief | null;
  amenities: Amenity[];
  images: { id: number; url: string; order_index: number; is_primary: boolean; width: number | null; height: number | null }[];
  rooms: Room[];
  assets: Asset[];
  view_count: number;
  favorite_count: number;
  inquiry_count: number;
  is_favorite: boolean;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  role: "buyer" | "owner" | "agency" | "admin";
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  profile: {
    bio: string | null;
    avatar_url: string | null;
    preferred_language: string;
    preferred_currency: string;
    default_city: string | null;
    phone: string | null;
  } | null;
}

export interface Inquiry {
  id: number;
  property_id: number;
  property_title: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  preferred_date: string | null;
  preferred_time_slot: string | null;
  status: "new" | "responded" | "closed" | "spam";
  response_text: string | null;
  responded_at: string | null;
  created_at: string;
}

export interface Appointment {
  id: number;
  property_id: number;
  property_title: string | null;
  name: string;
  email: string;
  phone: string | null;
  preferred_start: string;
  duration_minutes: number;
  message: string | null;
  status: "pending" | "confirmed" | "declined" | "completed" | "cancelled";
  viewing_outcome: string | null;
  created_at: string;
}

export interface ComparisonProperty {
  id: number;
  property_id: number;
  added_at: string;
}

export interface Comparison {
  id: number;
  name: string;
  created_at: string;
  items: ComparisonProperty[];
  properties: PropertySummary[];
}

export const api = {
  meta: () => request<MetaConfig>("/meta/config"),
  health: () => request<{ status: string }>("/health"),

  properties: (params: Record<string, unknown> = {}) =>
    request<PropertyPage>(`/properties${buildQuery(params)}`),
    developments: () => request<DevelopmentSummary[]>("/developments"),
    development: (slug: string) => request<DevelopmentDetail>(`/developments/${encodeURIComponent(slug)}`),
    propertyByReference: (reference: string) => request<PropertyDetail>(`/properties/by-reference/${reference}`),
    property: (slug: string) => request<PropertyDetail>(`/properties/${slug}`),
    recordView: (propertyId: number, sessionId: string) =>
      request<{ view_count: number }>(`/properties/${propertyId}/view`, { method: "POST", body: JSON.stringify({ sessionId }) }),

    cities: () => request<{ city: string; property_count: number }[]>("/locations/cities"),
    neighborhoods: (city?: string) => request<{ municipality: string; neighborhood: string; property_count: number }[]>(`/locations/neighborhoods${city ? `?city=${encodeURIComponent(city)}` : ""}`),
    locations: (q?: string) => request<LocationRead[]>(`/locations${q ? `?q=${encodeURIComponent(q)}` : ""}`),
    amenities: () => request<Amenity[]>("/amenities"),

    login: (email: string, password: string) =>
      request<{ access_token: string; token_type: string; expires_in: number; user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    register: (payload: Record<string, unknown>) =>
      request<{ access_token: string; token_type: string; expires_in: number; user: User }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    me: () => request<User>("/auth/me"),
    updateProfile: (payload: Record<string, unknown>) => request<User>("/auth/profile", { method: "PATCH", body: JSON.stringify(payload) }),
    forgotPassword: (email: string) => request<{ message: string; detail?: Record<string, unknown> }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
    resetPassword: (token: string, newPassword: string) => request<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, new_password: newPassword }) }),
    logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),

    favorites: () => request<{ items: PropertySummary[]; total: number }>("/favorites"),
    addFavorite: (propertyId: number) => request<{ is_favorite: boolean; property_id: number }>(`/favorites/${propertyId}`, { method: "POST" }),
    removeFavorite: (propertyId: number) => request<{ is_favorite: boolean; property_id: number }>(`/favorites/${propertyId}`, { method: "DELETE" }),

    comparisons: () => request<Comparison[]>("/comparisons"),
    createComparison: (payload: { name: string; property_ids: number[] }) => request<Comparison>("/comparisons", { method: "POST", body: JSON.stringify(payload) }),
    deleteComparison: (id: number) => request<{ deleted: boolean }>(`/comparisons/${id}`, { method: "DELETE" }),

    createInquiry: (payload: Record<string, unknown>) => request<Inquiry>("/inquiries", { method: "POST", body: JSON.stringify(payload) }),
    myInquiries: () => request<Inquiry[]>("/inquiries/mine"),
    respondInquiry: (id: number, responseText: string) =>
      request<Inquiry>(`/inquiries/${id}/response`, { method: "PATCH", body: JSON.stringify({ response_text: responseText }) }),
    updateInquiryStatus: (id: number, status: Inquiry["status"], responseText?: string) =>
      request<Inquiry>(`/inquiries/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, response_text: responseText }) }),

    createAppointment: (payload: Record<string, unknown>) => request<Appointment>("/appointments", { method: "POST", body: JSON.stringify(payload) }),
    myAppointments: () => request<Appointment[]>("/appointments/mine"),
    updateAppointment: (id: number, payload: Record<string, unknown>) =>
      request<Appointment>(`/appointments/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),

    createReport: (payload: Record<string, unknown>) => request<{ id: number; status: string }>("/reports", { method: "POST", body: JSON.stringify(payload) }),

    dashboard: {
      summary: () => request<DashboardSummary>("/dashboard/summary"),
      properties: () => request<DashboardProperty[]>("/dashboard/properties"),
      createProperty: (payload: Record<string, unknown>) => request<DashboardProperty>("/dashboard/properties", { method: "POST", body: JSON.stringify(payload) }),
      updateProperty: (id: number, payload: Record<string, unknown>) => request<DashboardProperty>(`/dashboard/properties/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      archiveProperty: (id: number) => request<DashboardProperty>(`/dashboard/properties/${id}/archive`, { method: "POST" }),
      deleteProperty: (id: number) => request<{ deleted: boolean; reference: string }>(`/dashboard/properties/${id}`, { method: "DELETE" }),
      uploadImages: (propertyId: number, files: File[]) => {
        const form = new FormData();
        files.forEach((file) => form.append("files", file));
        return request<{ id: number; url: string; order_index: number; is_primary: boolean; width: number | null; height: number | null }[]>(
          `/dashboard/properties/${propertyId}/images`,
          { method: "POST", body: form },
        );
      },
      uploadModel: (propertyId: number, file: File, metadata?: string) => {
        const form = new FormData();
        form.append("file", file);
        if (metadata) form.append("metadata", metadata);
        return request<Asset>(`/dashboard/properties/${propertyId}/model`, { method: "POST", body: form });
      },
      uploadFloorPlan: (propertyId: number, file: File, metadata?: string) => {
        const form = new FormData();
        form.append("file", file);
        if (metadata) form.append("metadata", metadata);
        return request<Asset>(`/dashboard/properties/${propertyId}/floor-plan`, { method: "POST", body: form });
      },
      inquiries: () => request<Inquiry[]>("/dashboard/inquiries"),
      respondInquiry: (id: number, responseText: string) => request<Inquiry>(`/dashboard/inquiries/${id}/response`, { method: "PATCH", body: JSON.stringify({ response_text: responseText }) }),
      updateInquiryStatus: (id: number, status: Inquiry["status"], responseText?: string) =>
        request<Inquiry>(`/dashboard/inquiries/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, response_text: responseText }) }),
      appointments: () => request<Appointment[]>("/dashboard/appointments"),
      updateAppointment: (id: number, payload: Record<string, unknown>) => request<Appointment>(`/dashboard/appointments/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      agency: () => request<Agency>("/dashboard/agency"),
      updateAgency: (payload: Record<string, unknown>) => request<Agency>("/dashboard/agency", { method: "PATCH", body: JSON.stringify(payload) }),
      addAgent: (email: string, title?: string) => request<Agency>("/dashboard/agency/agents", { method: "POST", body: JSON.stringify({ email, title }) }),
      updateAgent: (id: number, payload: Record<string, unknown>) => request<Agency>(`/dashboard/agency/agents/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      removeAgent: (id: number) => request<{ deleted: boolean }>(`/dashboard/agency/agents/${id}`, { method: "DELETE" }),
    },

    admin: {
      stats: () => request<AdminStats>("/admin/stats"),
      users: () => request<User[]>("/admin/users"),
      updateUser: (id: number, payload: Record<string, unknown>) => request<User>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      agencies: () => request<AgencyAdmin[]>("/admin/agencies"),
      createAgency: (payload: Record<string, unknown>) => request<AgencyAdmin>("/admin/agencies", { method: "POST", body: JSON.stringify(payload) }),
      properties: (params: Record<string, unknown> = {}) => request<PropertyAdmin[]>(`/admin/properties${buildQuery(params)}`),
      updateProperty: (id: number, payload: Record<string, unknown>) => request<{ ok: boolean; status: string; verified: boolean }>(`/admin/properties/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      reports: () => request<ReportAdmin[]>("/admin/reports"),
      updateReport: (id: number, payload: Record<string, unknown>) => request<ReportAdmin>(`/admin/reports/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      locations: () => request<LocationRead[]>("/admin/locations"),
      createLocation: (payload: Record<string, unknown>) => request<LocationRead>("/admin/locations", { method: "POST", body: JSON.stringify(payload) }),
      updateLocation: (id: number, payload: Record<string, unknown>) => request<LocationRead>(`/admin/locations/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      deleteLocation: (id: number) => request<{ deleted: boolean }>(`/admin/locations/${id}`, { method: "DELETE" }),
      amenities: () => request<Amenity[]>("/admin/amenities"),
      createAmenity: (payload: Record<string, unknown>) => request<Amenity>("/admin/amenities", { method: "POST", body: JSON.stringify(payload) }),
      updateAmenity: (id: number, payload: Record<string, unknown>) => request<Amenity>(`/admin/amenities/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      deleteAmenity: (id: number) => request<{ deleted: boolean }>(`/admin/amenities/${id}`, { method: "DELETE" }),
      assets: () => request<AssetAdmin[]>("/admin/assets"),
      deleteAsset: (id: number) => request<{ deleted: boolean }>(`/admin/assets/${id}`, { method: "DELETE" }),
      audit: (limit = 100) => request<AuditEvent[]>(`/admin/audit?limit=${limit}`),
      settings: () => request<{ key: string; value: string; description: string | null; updated_at: string }[]>("/admin/settings"),
      updateSetting: (key: string, value: string) => request<{ key: string; value: string }>(`/admin/settings/${key}`, { method: "PATCH", body: JSON.stringify({ value }) }),
    },
};

export interface DashboardSummary {
  total_properties: number;
  active_properties: number;
  pending_properties: number;
  archived_properties: number;
  views_30_days: number;
  inquiries: number;
  appointments: number;
  favorites_received: number;
  recent_activity: { id: number; action: string; entity_type: string; entity_id: number | null; created_at: string; actor: string | null; }[];
}

export interface DashboardProperty {
  id: number;
  reference: string;
  slug: string;
  title: string;
  status: "draft" | "pending" | "active" | "reserved" | "unavailable" | "archived";
  price: number;
  currency: string;
  area_m2: number;
  city: string;
  neighborhood: string;
  property_type: string;
  transaction_type: "sale" | "rent";
  is_demo: boolean;
  verified: boolean;
  has_3d: boolean;
  image_count: number;
  view_count: number;
  favorite_count: number;
  inquiry_count: number;
  appointment_count: number;
  created_at: string;
  updated_at: string;
}

export interface AgencyAgent {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  title: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Agency {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  primary_color: string;
  logo_url: string | null;
  verified_at: string | null;
  agents: AgencyAgent[];
}

export interface AgencyAdmin {
  id: number;
  name: string;
  slug: string;
  user_id: number;
  user_name: string | null;
  property_count: number;
  verified_at: string | null;
}

export interface PropertyAdmin {
  id: number;
  reference: string;
  slug: string;
  title: string;
  status: string;
  property_type: string;
  transaction_type: string;
  price: number;
  currency: string;
  area_m2: number;
  city: string;
  neighborhood: string;
  is_demo: boolean;
  verified: boolean;
  owner_name: string | null;
  agency_name: string | null;
  created_at: string;
}

export interface ReportAdmin {
  id: number;
  property_id: number;
  property_title: string | null;
  reporter_name: string;
  reporter_email: string;
  reason: string;
  description: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AssetAdmin {
  id: number;
  property_id: number;
  property_reference: string | null;
  kind: "model" | "floor_plan";
  filename: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface AuditEvent {
  id: number;
  actor_user_id: number | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  details_json: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface AdminStats {
  users: number;
  buyers: number;
  owners: number;
  agencies: number;
  admins: number;
  properties: number;
  active_listings: number;
  demo_properties: number;
  inquiries: number;
  appointments: number;
  reports_open: number;
  views_30_days: number;
  favorites: number;
}