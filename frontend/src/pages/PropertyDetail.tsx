import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  MapPin,
  Ruler,
  BedDouble,
  Bath,
  Layers,
  Calendar,
  Phone,
  Mail,
  Building2,
  Share2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RotateCcw,
} from "lucide-react";
import { api, type PropertyDetail } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import {
  formatBAM,
  formatEUR,
  formatNumber,
  heatingLabel,
  pricePerM2,
  propertyTypeLabel,
  roomTypeLabel,
  statusLabel,
  statusTone,
  transactionLabel,
  validateBhPhone,
} from "../lib/utils";
import { getCompareIds, toggleCompareId } from "../lib/compare";
import { MapView } from "../components/MapView";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Price, Select, StatusBadge, Textarea } from "../components/ui";
import { PropertyCard } from "../components/PropertyCard";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function assetUrl(url: string) {
  return url.startsWith("http") ? url : `${API}${url}`;
}

function SessionId() {
  const [id] = useState(() => {
    const existing = localStorage.getItem("estate3d_session");
    if (existing) return existing;
    const generated = crypto.randomUUID();
    localStorage.setItem("estate3d_session", generated);
    return generated;
  });
  return <span className="hidden">{id}</span>;
}

export default function PropertyDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const propertyQuery = useQuery({
    queryKey: ["property", slug],
    queryFn: () => api.property(slug!),
    enabled: Boolean(slug),
  });
  const property = propertyQuery.data;

  const similarQuery = useQuery({
    queryKey: ["similar", property?.id],
    enabled: Boolean(property),
    queryFn: () =>
      api.properties({
        city: property?.city,
        property_type: property?.property_type,
        transaction_type: property?.transaction_type,
        page_size: 9,
        sort: "newest",
      }),
  });

  const [galleryIndex, setGalleryIndex] = useState(0);
  const [compareTick, setCompareTick] = useState(0);
  const compareIds = useMemo(() => {
    void compareTick;
    return getCompareIds();
  }, [compareTick]);
  const inCompare = compareIds.includes(property?.id ?? -1);
  const [favoriteState, setFavoriteState] = useState<boolean | null>(null);
  const [shareState, setShareState] = useState<"idle" | "copied">("idle");
  const [submittedInquiry, setSubmittedInquiry] = useState(false);
  const [submittedAppointment, setSubmittedAppointment] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!property) return;
    void api.recordView(property.id, localStorage.getItem("estate3d_session") ?? crypto.randomUUID()).catch(() => {});
  }, [property?.id]);

  useEffect(() => {
    setGalleryIndex(0);
    setSubmittedInquiry(false);
    setSubmittedAppointment(false);
    setFormError(null);
  }, [slug]);

  const images = property?.images ?? [];
  const primary = images[galleryIndex] ?? images[0];
  const modelAsset = property?.assets.find((asset) => asset.kind === "model");
  const planAsset = property?.assets.find((asset) => asset.kind === "floor_plan");
  const metadataRooms = modelAsset?.metadata?.rooms ?? [];
  const eur = property?.price_eur ?? (property ? property.price * (property.exchange_rate ?? 0) : null);

  const favoriteMutation = useMutation({
    mutationFn: (id: number) => (favoriteState ? api.removeFavorite(id) : api.addFavorite(id)),
    onSuccess: (result) => {
      setFavoriteState(result.is_favorite);
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const inquiryMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.createInquiry(payload),
    onSuccess: () => setSubmittedInquiry(true),
    onError: (error) => setFormError((error as Error).message),
  });

  const appointmentMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.createAppointment(payload),
    onSuccess: () => setSubmittedAppointment(true),
    onError: (error) => setFormError((error as Error).message),
  });

  const [inquiry, setInquiry] = useState({ name: "", email: "", phone: "", message: "", preferred_date: "" });
  const [appointment, setAppointment] = useState({ name: "", email: "", phone: "", preferred_start: "", duration_minutes: 60, message: "" });

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareState("copied");
      window.setTimeout(() => setShareState("idle"), 2000);
    } catch {
      setShareState("copied");
    }
  };

  const submitInquiry = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!inquiry.name.trim() || !inquiry.email.trim() || !inquiry.message.trim()) {
      setFormError("Popunite ime, email i porugu.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)) {
      setFormError("Unesite validan email.");
      return;
    }
    const phoneError = validateBhPhone(inquiry.phone);
    if (phoneError) {
      setFormError(phoneError);
      return;
    }
    inquiryMutation.mutate({
      property_id: property?.id,
      name: inquiry.name,
      email: inquiry.email,
      phone: inquiry.phone || null,
      message: inquiry.message,
      preferred_date: inquiry.preferred_date || null,
    });
  };

  const submitAppointment = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!appointment.name.trim() || !appointment.email.trim() || !appointment.preferred_start) {
      setFormError("Popunite ime, email i datum/vrijeme.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(appointment.email)) {
      setFormError("Unesite validan email.");
      return;
    }
    const phoneError = validateBhPhone(appointment.phone);
    if (phoneError) {
      setFormError(phoneError);
      return;
    }
    appointmentMutation.mutate({
      property_id: property?.id,
      name: appointment.name,
      email: appointment.email,
      phone: appointment.phone || null,
      preferred_start: new Date(appointment.preferred_start).toISOString(),
      duration_minutes: Number(appointment.duration_minutes),
      message: appointment.message || null,
    });
  };

  if (propertyQuery.isLoading) {
    return (
      <div className="container-x py-12">
        <div className="h-8 w-48 skeleton rounded" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <SkeletonBlock className="aspect-[16/9]" />
            <div className="mt-4 grid grid-cols-5 gap-2">
              {Array.from({ length: 5 }).map((_, index) => <SkeletonBlock key={index} className="aspect-square" />)}
            </div>
          </div>
          <div className="space-y-3">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-8 w-2/3" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-32" />
          </div>
        </div>
      </div>
    );
  }

  if (propertyQuery.isError || !property) {
    return (
      <div className="container-x py-20">
        <ErrorState message={propertyQuery.error instanceof Error ? propertyQuery.error.message : t("detail.notAvailable")} onRetry={() => propertyQuery.refetch()} />
        <div className="mt-6 text-center">
          <Link to="/katalog" className="btn btn-ghost"><ArrowLeft size={16} /> {t("nav.catalogue")}</Link>
        </div>
      </div>
    );
  }

  const perM2 = pricePerM2(property.price, property.area_m2);
  const owner = property.owner;
  const agency = owner?.agency ?? null;
  const contactPhone = agency?.phone ?? owner?.phone ?? "";
  const contactEmail = agency?.email ?? "";

  return (
    <div>
      <SessionId />
      <div className="container-x py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/katalog" className="inline-flex items-center gap-2 text-sm text-stone hover:text-bronze-dark">
            <ArrowLeft size={16} /> {t("nav.catalogue")}
          </Link>
          <div className="flex items-center gap-2">
            <Badge tone="badge-bronze">{property.reference}</Badge>
            {property.is_demo && <Badge tone="badge-bronze">{t("common.demo")}</Badge>}
            {property.verified && <Badge tone="badge-soft">✓ {t("common.verified")}</Badge>}
            <StatusBadge status={property.status} />
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.65fr_1fr]">
          <div>
            <div className="overflow-hidden rounded-md bg-cream">
              {primary ? (
                <img src={assetUrl(primary.url)} alt={property.title} className="aspect-[16/9] w-full object-cover" />
              ) : (
                <div className="flex aspect-[16/9] w-full items-center justify-center bg-sand text-5xl text-bronze">▦</div>
              )}
            </div>
            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-5 gap-2">
                {images.slice(0, 10).map((image, index) => (
                  <button
                    key={image.id}
                    onClick={() => setGalleryIndex(index)}
                    className={`overflow-hidden rounded border ${galleryIndex === index ? "border-bronze" : "border-line"}`}
                    aria-label={`Slika ${index + 1}`}
                  >
                    <img src={assetUrl(image.url)} alt="" className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {property.has_3d && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-bronze-soft bg-bronze-soft/40 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-charcoal text-ivory">3D</span>
                  <div>
                    <p className="font-semibold">Interaktivan 3D prikaz</p>
                    <p className="text-xs text-stone">{metadataRooms.length || "—"} sobe · izlaz iz metamodela</p>
                  </div>
                </div>
                <Link to={`/nekretnine/${property.slug}/3d`} className="btn btn-primary btn-sm">
                  <Maximize2 size={15} /> {t("detail.open3d")}
                </Link>
              </div>
            )}
            {!property.has_3d && (
              <div className="mt-4 rounded-md border border-dashed border-line bg-white/60 p-4 text-sm text-stone">
                {t("detail.no3d")}
              </div>
            )}
          </div>

          <div>
            <p className="eyebrow">{property.city}, {property.municipality}</p>
            <h1 className="mt-2 text-3xl leading-tight md:text-4xl">{property.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-stone">
              <span className="inline-flex items-center gap-1"><MapPin size={15} /> {property.neighborhood}</span>
              <span>·</span>
              <span>{property.property_type === "apartment" ? "Stan" : propertyTypeLabel(property.property_type)}</span>
              <span>·</span>
              <span>{transactionLabel(property.transaction_type)}</span>
            </div>

            <div className="mt-5 rounded-md border border-line bg-white/70 p-5">
              <Price value={property.price} eur={eur} />
              {perM2 && <p className="mt-1 text-sm text-stone">{t("detail.pricePerM2")}: {formatBAM(perM2)}/m²</p>}
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
                <span><span className="text-stone">{t("common.size")}:</span> {property.area_m2} m²</span>
                <span><span className="text-stone">{t("common.bedrooms")}:</span> {property.bedrooms}</span>
                <span><span className="text-stone">{t("common.bathrooms")}:</span> {property.bathrooms}</span>
                <span><span className="text-stone">{t("common.floor")}:</span> {property.floor_level} / {property.floors_total}</span>
                {property.year_built && <span><span className="text-stone">{t("common.year")}:</span> {property.year_built}</span>}
                {property.building_age_years !== null && <span><span className="text-stone">{t("detail.age")}:</span> {property.building_age_years} god.</span>}
                {property.energy_class && <span><span className="text-stone">{t("detail.energy")}:</span> {property.energy_class}</span>}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant={favoriteState ?? property.is_favorite ? "ghost" : "primary"}
                onClick={() => {
                  if (!user) navigate("/prijava");
                  else favoriteMutation.mutate(property.id);
                }}
              >
                <HeartIcon filled={Boolean(favoriteState ?? property.is_favorite)} /> {t("common.favorite")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  toggleCompareId(property.id);
                  setCompareTick((tick) => tick + 1);
                  navigate(`/poredjenje?ids=${[...new Set([...getCompareIds(), property.id])].join(",")}`);
                }}
              >
                <CompareIcon active={inCompare} /> {inCompare ? "U poređenju" : "Poredi"}
              </Button>
              <Button variant="ghost" onClick={share}>
                <Share2 size={16} /> {shareState === "copied" ? t("common.copied") : t("common.share")}
              </Button>
            </div>

            <div className="card mt-5 p-5">
              <h2 className="text-lg">{t("detail.owner")}</h2>
              <div className="mt-3 flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-cream text-bronze-dark">
                  <Building2 size={20} />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{owner?.full_name ?? "Nepoznat vlasnik"}</p>
                  {agency && <p className="text-sm text-stone">{agency.name}</p>}
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    {contactPhone && <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-bronze-dark hover:underline"><Phone size={14} /> {contactPhone}</a>}
                    {contactEmail && <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1 text-bronze-dark hover:underline"><Mail size={14} /> {contactEmail}</a>}
                  </div>
                </div>
              </div>
            </div>

            {property.coordinates_approximate && (
              <p className="mt-3 text-xs text-stone">{t("detail.coordinatesApprox")}</p>
            )}
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.65fr_1fr]">
          <div>
            <h2 className="text-2xl">{t("detail.overview")}</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-ink/85">{property.description}</p>

            <h2 className="mt-8 text-2xl">{t("detail.amenities")}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {property.amenities.map((amenity) => (
                <div key={amenity.id} className="flex items-center gap-2 rounded border border-line bg-white/60 px-3 py-2 text-sm">
                  <Check size={15} className="text-bronze" /> {amenity.name_bs}
                </div>
              ))}
            </div>

            <h2 className="mt-8 text-2xl">{t("detail.rooms")}</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-[0.12em] text-stone">
                  <tr>
                    <th className="py-2">{t("detail.rooms")}</th>
                    <th className="py-2">{t("common.floor")}</th>
                    <th className="py-2">Površina</th>
                    <th className="py-2">Tip</th>
                  </tr>
                </thead>
                <tbody>
                  {property.rooms.map((room) => (
                    <tr key={room.id} className="border-b border-line/70">
                      <td className="py-2 font-medium">{room.name}</td>
                      <td className="py-2 text-stone">{room.floor_index + 1}</td>
                      <td className="py-2 text-stone">{room.area_m2 ? `${room.area_m2} m²` : "—"}</td>
                      <td className="py-2 text-stone">{roomTypeLabel(room.type)}</td>
                    </tr>
                  ))}
                  {!property.rooms.length && (
                    <tr><td colSpan={4} className="py-4 text-stone">Podaci o sobama nisu dostupni.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {modelAsset && (
              <div className="mt-6 rounded-md border border-line bg-white/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">3D model</p>
                    <p className="text-xs text-stone">{modelAsset.metadata.label ?? "Model"} · {modelAsset.width ?? "—"} × {modelAsset.height ?? "—"} m</p>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/nekretnine/${property.slug}/3d`} className="btn btn-primary btn-sm"><Maximize2 size={15} /> {t("common.view3d")}</Link>
                    {planAsset && <Link to={`/nekretnine/${property.slug}/3d?view=plan`} className="btn btn-ghost btn-sm">{t("common.floorPlan")}</Link>}
                  </div>
                </div>
              </div>
            )}

            {planAsset && !modelAsset && (
              <div className="mt-6 rounded-md border border-line bg-white/70 p-5">
                <p className="font-semibold">{t("detail.floorPlan")}</p>
                <p className="mt-1 text-sm text-stone">{planAsset.metadata.label ?? "Plan"} · {planAsset.width ?? "—"} × {planAsset.height ?? "—"} m</p>
                <Link to={`/nekretnine/${property.slug}/3d?view=plan`} className="btn btn-ghost btn-sm mt-4"><Calendar size={15} /> {t("detail.floorPlanInfo")}</Link>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="card p-5">
              <h2 className="text-lg">{t("detail.contact")}</h2>
              <div className="mt-3 space-y-2 text-sm">
                {contactPhone && <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="flex items-center gap-2 rounded border border-line px-3 py-2 hover:border-bronze"><Phone size={15} className="text-bronze" /> {contactPhone}</a>}
                {contactEmail && <a href={`mailto:${contactEmail}`} className="flex items-center gap-2 rounded border border-line px-3 py-2 hover:border-bronze"><Mail size={15} className="text-bronze" /> {contactEmail}</a>}
                <p className="flex items-start gap-2 px-1 text-stone"><MapPin size={15} className="mt-1 text-bronze" /> {property.address_line ?? `${property.city}, ${property.neighborhood}`}</p>
              </div>

              {submittedInquiry ? (
                <div className="mt-4 rounded-md border border-[#b9c9b2] bg-[#eef3ea] p-4 text-sm">
                  <p className="font-semibold">{t("common.sent")}</p>
                  <p className="mt-1 text-stone">Hvala! Upit je zaprimljen. Odgovor ćemo dostaviti na navedeni email.</p>
                  <Link to="/profil" className="btn btn-ghost btn-sm mt-3">Moji upiti</Link>
                </div>
              ) : (
                <form onSubmit={submitInquiry} className="mt-4 space-y-3">
                  <Field label={t("detail.name")}>
                    <Input value={inquiry.name} onChange={(event) => setInquiry((value) => ({ ...value, name: event.target.value }))} required />
                  </Field>
                  <Field label={t("detail.email")}>
                    <Input type="email" value={inquiry.email} onChange={(event) => setInquiry((value) => ({ ...value, email: event.target.value }))} required />
                  </Field>
                  <Field label={t("detail.phone")} hint={t("common.optional")}>
                    <Input value={inquiry.phone} onChange={(event) => setInquiry((value) => ({ ...value, phone: event.target.value }))} />
                  </Field>
                  <Field label={t("detail.preferredDate")}>
                    <Input type="date" value={inquiry.preferred_date} onChange={(event) => setInquiry((value) => ({ ...value, preferred_date: event.target.value }))} />
                  </Field>
                  <Field label={t("detail.message")}>
                    <Textarea value={inquiry.message} onChange={(event) => setInquiry((value) => ({ ...value, message: event.target.value }))} placeholder="Kratka poruka o interesovanju..." required />
                  </Field>
                  {formError && <p className="text-xs text-[#9b4a3f]">{formError}</p>}
                  <Button type="submit" className="w-full" disabled={inquiryMutation.isPending}>
                    {inquiryMutation.isPending ? t("common.loading") : t("detail.sendInquiry")}
                  </Button>
                </form>
              )}
            </div>

            <div className="card mt-4 p-5">
              <h2 className="flex items-center gap-2 text-lg"><CalendarDays size={18} /> {t("detail.schedule")}</h2>
              {submittedAppointment ? (
                <div className="mt-3 rounded-md border border-[#b9c9b2] bg-[#eef3ea] p-4 text-sm">
                  <p className="font-semibold">{t("detail.appointmentSent")}</p>
                  <Link to="/profil" className="btn btn-ghost btn-sm mt-3">Moji ogledi</Link>
                </div>
              ) : (
                <form onSubmit={submitAppointment} className="mt-3 space-y-3">
                  <Field label={t("detail.name")}>
                    <Input value={appointment.name} onChange={(event) => setAppointment((value) => ({ ...value, name: event.target.value }))} required />
                  </Field>
                  <Field label={t("detail.email")}>
                    <Input type="email" value={appointment.email} onChange={(event) => setAppointment((value) => ({ ...value, email: event.target.value }))} required />
                  </Field>
                  <Field label={t("detail.phone")} hint={t("common.optional")}>
                    <Input value={appointment.phone} onChange={(event) => setAppointment((value) => ({ ...value, phone: event.target.value }))} />
                  </Field>
                  <Field label={t("detail.appointmentDate")}>
                    <Input type="datetime-local" value={appointment.preferred_start} onChange={(event) => setAppointment((value) => ({ ...value, preferred_start: event.target.value }))} required />
                  </Field>
                  <Field label="Trajanje (min)">
                    <Select value={String(appointment.duration_minutes)} onChange={(event) => setAppointment((value) => ({ ...value, duration_minutes: Number(event.target.value) }))}>
                      <option value={30}>30</option>
                      <option value={60}>60</option>
                      <option value={90}>90</option>
                      <option value={120}>120</option>
                    </Select>
                  </Field>
                  {formError && <p className="text-xs text-[#9b4a3f]">{formError}</p>}
                  <Button type="submit" className="w-full" disabled={appointmentMutation.isPending}>
                    {appointmentMutation.isPending ? t("common.loading") : t("detail.sendAppointment")}
                  </Button>
                </form>
              )}
            </div>

            <div className="card mt-4 p-5">
              <h2 className="text-lg">{t("detail.similar")}</h2>
              <div className="mt-3 space-y-3">
                {similarQuery.isLoading ? (
                  <SkeletonBlock className="h-24" />
                ) : (
                  similarQuery.data?.items
                    .filter((item) => item.id !== property.id)
                    .slice(0, 3)
                    .map((item) => (
                      <Link key={item.id} to={`/nekretnine/${item.slug}`} className="flex gap-3 rounded border border-line p-2 hover:border-bronze">
                        <img src={`${API}${item.primary_image_url ?? ""}`} alt="" className="h-16 w-20 rounded object-cover" />
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                          <p className="text-sm font-semibold">{formatBAM(item.price)}</p>
                          <p className="text-xs text-stone">{item.area_m2} m² · {item.bedrooms} sobe</p>
                        </div>
                      </Link>
                    ))
                )}
              </div>
            </div>
          </aside>
        </div>

        {property.latitude !== null && property.longitude !== null && (
          <div className="mt-10">
            <h2 className="text-2xl">Lokacija</h2>
            <div className="mt-3 overflow-hidden rounded-md border border-line">
              <MapView properties={[property]} height="320px" />
            </div>
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <Button variant="ghost" onClick={() => navigate("/katalog")}><ArrowLeft size={16} /> {t("nav.catalogue")}</Button>
        </div>
      </div>
    </div>
  );
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded ${className}`} />;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1.1-1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.8-7.6 1.1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>;
}

function CompareIcon({ active }: { active: boolean }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
}