import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Building2, Users, FileWarning, MapPin, Sparkles, Database, ScrollText, Settings, Plus, Trash2, Save, ShieldCheck } from "lucide-react";
import { api, type AgencyAdmin, type Amenity, type AssetAdmin, type AuditEvent, type LocationRead, type PropertyAdmin, type ReportAdmin, type User } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatBAM, formatDate, formatDateTime } from "../lib/utils";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, Select, Skeleton, StatsCard, Textarea } from "../components/ui";

type Tab = "stats" | "users" | "agencies" | "properties" | "reports" | "locations" | "amenities" | "assets" | "audit" | "settings";

const emptyLocation = { city: "", municipality: "", neighborhood: "", country: "Bosnia and Herzegovina", latitude: "", longitude: "" };
const emptyAmenity = { key: "", name_bs: "", name_en: "", name_sr: "", name_hr: "", category: "property", is_active: true };

export default function Admin() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("stats");
  const [notice, setNotice] = useState<string | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationEdit, setLocationEdit] = useState<LocationRead | null>(null);
  const [locationForm, setLocationForm] = useState(emptyLocation);
  const [amenityOpen, setAmenityOpen] = useState(false);
  const [amenityEdit, setAmenityEdit] = useState<Amenity | null>(null);
  const [amenityForm, setAmenityForm] = useState(emptyAmenity);
  const [agencyOpen, setAgencyOpen] = useState(false);
  const [agencyForm, setAgencyForm] = useState({ name: "", user_id: "", phone: "", email: "", address: "" });

  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: api.admin.stats });
  const users = useQuery({ queryKey: ["admin-users"], queryFn: api.admin.users });
  const agencies = useQuery({ queryKey: ["admin-agencies"], queryFn: api.admin.agencies });
  const properties = useQuery({ queryKey: ["admin-properties"], queryFn: () => api.admin.properties({ page_size: 100 }) });
  const reports = useQuery({ queryKey: ["admin-reports"], queryFn: api.admin.reports });
  const locations = useQuery({ queryKey: ["admin-locations"], queryFn: api.admin.locations });
  const amenities = useQuery({ queryKey: ["admin-amenities"], queryFn: api.admin.amenities });
  const assets = useQuery({ queryKey: ["admin-assets"], queryFn: api.admin.assets });
  const audit = useQuery({ queryKey: ["admin-audit"], queryFn: () => api.admin.audit(100) });
  const settings = useQuery({ queryKey: ["admin-settings"], queryFn: api.admin.settings });

  const invalidate = () => {
    for (const key of ["admin-stats", "admin-users", "admin-agencies", "admin-properties", "admin-reports", "admin-locations", "admin-amenities", "admin-assets", "admin-audit", "admin-settings"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const updateUserMutation = useMutation({
    mutationFn: (payload: { id: number; body: Record<string, unknown> }) => api.admin.updateUser(payload.id, payload.body),
    onSuccess: () => {
      setNotice("Korisnik je ažuriran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updatePropertyMutation = useMutation({
    mutationFn: (payload: { id: number; body: Record<string, unknown> }) => api.admin.updateProperty(payload.id, payload.body),
    onSuccess: () => {
      setNotice("Oglas je ažuriran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updateReportMutation = useMutation({
    mutationFn: (payload: { id: number; body: Record<string, unknown> }) => api.admin.updateReport(payload.id, payload.body),
    onSuccess: () => {
      setNotice("Prijava je ažurirana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const createAgencyMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.admin.createAgency(payload),
    onSuccess: () => {
      setAgencyOpen(false);
      setNotice("Agencija je kreirana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const createLocationMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.admin.createLocation(payload),
    onSuccess: () => {
      setLocationOpen(false);
      setLocationForm(emptyLocation);
      setNotice("Lokacija je kreirana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updateLocationMutation = useMutation({
    mutationFn: (payload: { id: number; body: Record<string, unknown> }) => api.admin.updateLocation(payload.id, payload.body),
    onSuccess: () => {
      setLocationOpen(false);
      setNotice("Lokacija je ažurirana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const deleteLocationMutation = useMutation({
    mutationFn: (id: number) => api.admin.deleteLocation(id),
    onSuccess: () => {
      setNotice("Lokacija je obrisana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const createAmenityMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.admin.createAmenity(payload),
    onSuccess: () => {
      setAmenityOpen(false);
      setAmenityForm(emptyAmenity);
      setNotice("Svojstvo je kreirano.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updateAmenityMutation = useMutation({
    mutationFn: (payload: { id: number; body: Record<string, unknown> }) => api.admin.updateAmenity(payload.id, payload.body),
    onSuccess: () => {
      setAmenityOpen(false);
      setNotice("Svojstvo je ažurirano.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const deleteAmenityMutation = useMutation({
    mutationFn: (id: number) => api.admin.deleteAmenity(id),
    onSuccess: () => {
      setNotice("Svojstvo je obrisano.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const deleteAssetMutation = useMutation({
    mutationFn: (id: number) => api.admin.deleteAsset(id),
    onSuccess: () => {
      setNotice("Datoteka je obrisana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updateSettingMutation = useMutation({
    mutationFn: (payload: { key: string; value: string }) => api.admin.updateSetting(payload.key, payload.value),
    onSuccess: () => {
      setNotice("Postavka je ažurirana.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const tabs: Array<{ key: Tab; label: string; icon: typeof Users }> = [
    { key: "stats", label: "Statistika", icon: BarChart3 },
    { key: "users", label: "Korisnici", icon: Users },
    { key: "agencies", label: "Agencije", icon: Building2 },
    { key: "properties", label: "Oglasi", icon: ShieldCheck },
    { key: "reports", label: "Prijava", icon: FileWarning },
    { key: "locations", label: "Lokacije", icon: MapPin },
    { key: "amenities", label: "Svojstva", icon: Sparkles },
    { key: "assets", label: "Datoteke", icon: Database },
    { key: "audit", label: "Dnevnik", icon: ScrollText },
    { key: "settings", label: "Postavke", icon: Settings },
  ];

  const openLocationCreate = () => {
    setLocationEdit(null);
    setLocationForm(emptyLocation);
    setLocationOpen(true);
  };

  const openLocationEdit = (location: LocationRead) => {
    setLocationEdit(location);
    setLocationForm({
      city: location.city,
      municipality: location.municipality,
      neighborhood: location.neighborhood,
      country: location.country,
      latitude: location.latitude?.toString() ?? "",
      longitude: location.longitude?.toString() ?? "",
    });
    setLocationOpen(true);
  };

  const openAmenityCreate = () => {
    setAmenityEdit(null);
    setAmenityForm(emptyAmenity);
    setAmenityOpen(true);
  };

  const openAmenityEdit = (amenity: Amenity) => {
    setAmenityEdit(amenity);
    setAmenityForm({
      key: amenity.key,
      name_bs: amenity.name_bs,
      name_en: amenity.name_en,
      name_sr: amenity.name_sr ?? "",
      name_hr: amenity.name_hr ?? "",
      category: amenity.category,
      is_active: amenity.is_active,
    });
    setAmenityOpen(true);
  };

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-8">
        <p className="eyebrow">Administracija</p>
        <h1 className="mt-2 text-3xl md:text-5xl">Upravljanje platformom</h1>
        <p className="mt-2 text-stone">Moderacija oglasa, korisnika, prijava, lokacija, svojstava i postavki.</p>
      </div>

      {notice && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-md border border-bronze-soft bg-bronze-soft/40 px-4 py-3 text-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Zatvori</button>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded border px-3 py-2 text-sm font-semibold ${tab === key ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-white/70"}`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {stats.isLoading ? <Skeleton className="h-64" /> : stats.isError ? <ErrorState message={(stats.error as Error).message} onRetry={() => stats.refetch()} /> : (
        <>
          {tab === "stats" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatsCard label="Korisnici" value={stats.data?.users ?? 0} note={`${stats.data?.buyers ?? 0} kupaca · ${stats.data?.owners ?? 0} vlasnika · ${stats.data?.agencies ?? 0} agencija`} />
                <StatsCard label="Oglasi" value={stats.data?.properties ?? 0} note={`${stats.data?.active_listings ?? 0} aktivno · ${stats.data?.demo_properties ?? 0} demo`} />
                <StatsCard label="Upiti" value={stats.data?.inquiries ?? 0} note={`${stats.data?.appointments ?? 0} ogleda`} />
                <StatsCard label="Prijave" value={stats.data?.reports_open ?? 0} note={`${stats.data?.views_30_days ?? 0} pregleda (30 d.)`} />
              </div>
              <div className="card p-5">
                <h2 className="text-xl">Brze akcije</h2>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <button className="rounded border border-line px-3 py-2 text-left hover:border-bronze" onClick={() => setTab("properties")}>Pregledaj oglase</button>
                  <button className="rounded border border-line px-3 py-2 text-left hover:border-bronze" onClick={() => setTab("reports")}>Obradi prijave</button>
                  <button className="rounded border border-line px-3 py-2 text-left hover:border-bronze" onClick={() => setTab("users")}>Upravljaj korisnicima</button>
                  <button className="rounded border border-line px-3 py-2 text-left hover:border-bronze" onClick={() => setTab("settings")}>Postavke</button>
                </div>
              </div>
            </div>
          )}

          {tab === "users" && (
            <div className="overflow-x-auto rounded-md border border-line bg-white/70">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-line bg-cream/60">
                  <tr><th className="p-3">Korisnik</th><th className="p-3">Uloga</th><th className="p-3">Status</th><th className="p-3">Verifikacija</th><th className="p-3">Akcije</th></tr>
                </thead>
                <tbody>
                  {users.data?.map((user: User) => (
                    <tr key={user.id} className="border-b border-line/70 last:border-0">
                      <td className="p-3">
                        <p className="font-medium">{user.full_name}</p>
                        <p className="text-xs text-stone">{user.email}</p>
                      </td>
                      <td className="p-3">
                        <select
                          className="select w-auto"
                          value={user.role}
                          onChange={(event) => updateUserMutation.mutate({ id: user.id, body: { role: event.target.value } })}
                        >
                          <option value="buyer">buyer</option>
                          <option value="owner">owner</option>
                          <option value="agency">agency</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => updateUserMutation.mutate({ id: user.id, body: { is_active: !user.is_active } })}
                          className={`rounded border px-2 py-1 text-xs ${user.is_active ? "border-[#b9c9b2] bg-[#eef3ea] text-[#3f5541]" : "border-line"}`}
                        >
                          {user.is_active ? "Aktivan" : "Neaktivan"}
                        </button>
                      </td>
                      <td className="p-3">{user.is_verified ? <Badge tone="badge-success">Da</Badge> : <Badge tone="badge-soft">Ne</Badge>}</td>
                      <td className="p-3 text-xs text-stone">{formatDate(user.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "agencies" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button onClick={() => setAgencyOpen(true)}><Plus size={15} /> Nova agencija</Button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line bg-white/70">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="border-b border-line bg-cream/60">
                    <tr><th className="p-3">Agencija</th><th className="p-3">Vlasnik</th><th className="p-3">Oglasi</th><th className="p-3">Status</th></tr>
                  </thead>
                  <tbody>
                    {agencies.data?.map((agency: AgencyAdmin) => (
                      <tr key={agency.id} className="border-b border-line/70 last:border-0">
                        <td className="p-3">
                          <p className="font-medium">{agency.name}</p>
                          <p className="text-xs text-stone">{agency.slug}</p>
                        </td>
                        <td className="p-3 text-stone">{agency.user_name ?? "—"}</td>
                        <td className="p-3">{agency.property_count}</td>
                        <td className="p-3">{agency.verified_at ? <Badge tone="badge-success">Verifikovano</Badge> : <Badge tone="badge-soft">Nevažno</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "properties" && (
            <div className="overflow-x-auto rounded-md border border-line bg-white/70">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="border-b border-line bg-cream/60">
                  <tr><th className="p-3">Oglas</th><th className="p-3">Vlasnik/Agencija</th><th className="p-3">Cijena</th><th className="p-3">Status</th><th className="p-3">Verifikacija</th><th className="p-3">Akcije</th></tr>
                </thead>
                <tbody>
                  {properties.data?.map((property: PropertyAdmin) => (
                    <tr key={property.id} className="border-b border-line/70 last:border-0">
                      <td className="p-3">
                        <p className="font-medium">{property.title}</p>
                        <p className="text-xs text-stone">{property.reference} · {property.city}, {property.neighborhood}</p>
                      </td>
                      <td className="p-3 text-stone">{property.owner_name ?? "—"}<br />{property.agency_name ? `· ${property.agency_name}` : ""}</td>
                      <td className="p-3">{formatBAM(property.price)}</td>
                      <td className="p-3"><Badge tone={property.status === "active" ? "badge-success" : "badge-soft"}>{property.status}</Badge></td>
                      <td className="p-3">{property.verified ? <Badge tone="badge-success">Da</Badge> : <Badge tone="badge-soft">Ne</Badge>}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          <Button size="sm" variant="ghost" onClick={() => updatePropertyMutation.mutate({ id: property.id, body: { verified: !property.verified } })}>
                            {property.verified ? "Otkaži verifikaciju" : "Verifikuj"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => updatePropertyMutation.mutate({ id: property.id, body: { status: property.status === "active" ? "archived" : "active" } })}>
                            {property.status === "active" ? "Arhiviraj" : "Aktiviraj"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "reports" && (
            <div className="space-y-3">
              {reports.data?.length ? reports.data.map((report: ReportAdmin) => (
                <div key={report.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{report.property_title ?? `#${report.property_id}`}</p>
                      <p className="text-xs text-stone">{report.reporter_name} · {report.reporter_email} · {formatDateTime(report.created_at)}</p>
                    </div>
                    <Badge tone={report.status === "resolved" ? "badge-success" : report.status === "dismissed" ? "badge-soft" : "badge-bronze"}>{report.status}</Badge>
                  </div>
                  <p className="mt-2 text-sm"><span className="font-semibold">Razlog:</span> {report.reason}</p>
                  <p className="mt-1 text-sm text-ink/80">{report.description}</p>
                  <div className="mt-3 grid gap-2 md:grid-cols-[1fr_220px_auto]">
                    <Textarea defaultValue={report.resolution_notes ?? ""} id={`notes-${report.id}`} placeholder="Napomena rješenja..." />
                    <Select defaultValue={report.status} id={`status-${report.id}`}>
                      <option value="open">Otvorena</option>
                      <option value="reviewing">U pregledu</option>
                      <option value="resolved">Riješeno</option>
                      <option value="dismissed">Odbijeno</option>
                    </Select>
                    <Button onClick={() => updateReportMutation.mutate({
                      id: report.id,
                      body: {
                        status: (document.getElementById(`status-${report.id}`) as HTMLSelectElement).value,
                        resolution_notes: (document.getElementById(`notes-${report.id}`) as HTMLTextAreaElement).value || null,
                      },
                    })}>Spremi</Button>
                  </div>
                </div>
              )) : <EmptyState title="Nema prijava" text="Sve prijave su obrađene." />}
            </div>
          )}

          {tab === "locations" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button onClick={openLocationCreate}><Plus size={15} /> Nova lokacija</Button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line bg-white/70">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-line bg-cream/60">
                    <tr><th className="p-3">Grad</th><th className="p-3">Općina</th><th className="p-3">Naselje</th><th className="p-3">Koordinate</th><th className="p-3">Akcije</th></tr>
                  </thead>
                  <tbody>
                    {locations.data?.map((location: LocationRead) => (
                      <tr key={location.id} className="border-b border-line/70 last:border-0">
                        <td className="p-3">{location.city}</td>
                        <td className="p-3">{location.municipality}</td>
                        <td className="p-3">{location.neighborhood}</td>
                        <td className="p-3 text-xs text-stone">{location.latitude ?? "—"}, {location.longitude ?? "—"}</td>
                        <td className="p-3">
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openLocationEdit(location)}>Izmjeni</Button>
                            <Button size="sm" variant="ghost" onClick={() => deleteLocationMutation.mutate(location.id)}><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "amenities" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button onClick={openAmenityCreate}><Plus size={15} /> Nova kategorija/štedište</Button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line bg-white/70">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-line bg-cream/60">
                    <tr><th className="p-3">Key</th><th className="p-3">BS</th><th className="p-3">EN</th><th className="p-3">Sr/hr</th><th className="p-3">Kategorija</th><th className="p-3">Status</th><th className="p-3">Akcije</th></tr>
                  </thead>
                  <tbody>
                    {amenities.data?.map((amenity: Amenity) => (
                      <tr key={amenity.id} className="border-b border-line/70 last:border-0">
                        <td className="p-3 font-mono text-xs">{amenity.key}</td>
                        <td className="p-3">{amenity.name_bs}</td>
                        <td className="p-3">{amenity.name_en}</td>
                        <td className="p-3 text-stone">{amenity.name_sr ?? "—"} / {amenity.name_hr ?? "—"}</td>
                        <td className="p-3 text-stone">{amenity.category}</td>
                        <td className="p-3">{amenity.is_active ? <Badge tone="badge-success">Aktivno</Badge> : <Badge tone="badge-soft">Inactive</Badge>}</td>
                        <td className="p-3">
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openAmenityEdit(amenity)}>Izmjeni</Button>
                            <Button size="sm" variant="ghost" onClick={() => deleteAmenityMutation.mutate(amenity.id)}><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "assets" && (
            <div className="overflow-x-auto rounded-md border border-line bg-white/70">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-line bg-cream/60">
                  <tr><th className="p-3">Oglas</th><th className="p-3">Tip</th><th className="p-3">Datoteka</th><th className="p-3">Veličina</th><th className="p-3">Akcije</th></tr>
                </thead>
                <tbody>
                  {assets.data?.map((asset: AssetAdmin) => (
                    <tr key={asset.id} className="border-b border-line/70 last:border-0">
                      <td className="p-3">{asset.property_reference ?? `#${asset.property_id}`}</td>
                      <td className="p-3">{asset.kind}</td>
                      <td className="p-3 font-mono text-xs">{asset.original_name}</td>
                      <td className="p-3 text-xs text-stone">{Math.round(asset.size_bytes / 1024)} KB</td>
                      <td className="p-3"><Button size="sm" variant="ghost" onClick={() => deleteAssetMutation.mutate(asset.id)}><Trash2 size={14} /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "audit" && (
            <div className="overflow-x-auto rounded-md border border-line bg-white/70">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="border-b border-line bg-cream/60">
                  <tr><th className="p-3">Vrijeme</th><th className="p-3">Akcija</th><th className="p-3">Entitet</th><th className="p-3">Detalji</th><th className="p-3">IP</th></tr>
                </thead>
                <tbody>
                  {audit.data?.map((event: AuditEvent) => (
                    <tr key={event.id} className="border-b border-line/70 last:border-0">
                      <td className="p-3 text-xs">{formatDateTime(event.created_at)}</td>
                      <td className="p-3 font-medium">{event.action}</td>
                      <td className="p-3 text-stone">{event.entity_type}{event.entity_id ? `#${event.entity_id}` : ""}</td>
                      <td className="max-w-[400px] truncate p-3 text-xs text-stone">{event.details_json ?? "—"}</td>
                      <td className="p-3 text-xs text-stone">{event.ip_address ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "settings" && (
            <div className="grid gap-4 lg:grid-cols-2">
              {settings.data?.map((setting) => (
                <div key={setting.key} className="card p-4">
                  <p className="font-mono text-sm">{setting.key}</p>
                  <p className="mt-1 text-xs text-stone">{setting.description ?? "—"}</p>
                  <div className="mt-3 flex gap-2">
                    <Input defaultValue={setting.value} id={`setting-${setting.key}`} />
                    <Button onClick={() => updateSettingMutation.mutate({ key: setting.key, value: (document.getElementById(`setting-${setting.key}`) as HTMLInputElement).value })}>
                      <Save size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={agencyOpen} onClose={() => setAgencyOpen(false)} title="Nova agencija" description="Povežite agenciju s postojećim korisničkim računom.">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            createAgencyMutation.mutate({
              name: agencyForm.name,
              user_id: Number(agencyForm.user_id),
              phone: agencyForm.phone || null,
              email: agencyForm.email || null,
              address: agencyForm.address || null,
            });
          }}
        >
          <Field label="Naziv agencije"><Input value={agencyForm.name} onChange={(event) => setAgencyForm((value) => ({ ...value, name: event.target.value }))} required /></Field>
          <Field label="Vlasnik (korisnik)">
            <select className="select" value={agencyForm.user_id} onChange={(event) => setAgencyForm((value) => ({ ...value, user_id: event.target.value }))} required>
              <option value="">Odaberi</option>
              {users.data?.filter((user) => user.role === "owner" || user.role === "agency").map((user) => (
                <option key={user.id} value={user.id}>{user.full_name} · {user.email}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Telefon"><Input value={agencyForm.phone} onChange={(event) => setAgencyForm((value) => ({ ...value, phone: event.target.value }))} /></Field>
            <Field label="Email"><Input value={agencyForm.email} onChange={(event) => setAgencyForm((value) => ({ ...value, email: event.target.value }))} /></Field>
          </div>
          <Field label="Adresa"><Input value={agencyForm.address} onChange={(event) => setAgencyForm((value) => ({ ...value, address: event.target.value }))} /></Field>
          <Button type="submit" disabled={createAgencyMutation.isPending}>Kreiraj agenciju</Button>
        </form>
      </Modal>

      <Modal open={locationOpen} onClose={() => setLocationOpen(false)} title={locationEdit ? "Izmjeni lokaciju" : "Nova lokacija"}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const payload = {
              city: locationForm.city,
              municipality: locationForm.municipality,
              neighborhood: locationForm.neighborhood,
              country: locationForm.country,
              latitude: locationForm.latitude ? Number(locationForm.latitude) : null,
              longitude: locationForm.longitude ? Number(locationForm.longitude) : null,
            };
            if (locationEdit) updateLocationMutation.mutate({ id: locationEdit.id, body: payload });
            else createLocationMutation.mutate(payload);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Grad"><Input value={locationForm.city} onChange={(event) => setLocationForm((value) => ({ ...value, city: event.target.value }))} required /></Field>
            <Field label="Općina"><Input value={locationForm.municipality} onChange={(event) => setLocationForm((value) => ({ ...value, municipality: event.target.value }))} required /></Field>
            <Field label="Naselje"><Input value={locationForm.neighborhood} onChange={(event) => setLocationForm((value) => ({ ...value, neighborhood: event.target.value }))} required /></Field>
            <Field label="Država"><Input value={locationForm.country} onChange={(event) => setLocationForm((value) => ({ ...value, country: event.target.value }))} /></Field>
            <Field label="Geografska širina"><Input type="number" step="any" value={locationForm.latitude} onChange={(event) => setLocationForm((value) => ({ ...value, latitude: event.target.value }))} /></Field>
            <Field label="Geografska dužina"><Input type="number" step="any" value={locationForm.longitude} onChange={(event) => setLocationForm((value) => ({ ...value, longitude: event.target.value }))} /></Field>
          </div>
          <Button type="submit" disabled={locationEdit ? updateLocationMutation.isPending : createLocationMutation.isPending}>
            {locationEdit ? "Sačuvaj" : "Kreiraj"}
          </Button>
        </form>
      </Modal>

      <Modal open={amenityOpen} onClose={() => setAmenityOpen(false)} title={amenityEdit ? "Izmjeni svojstvo" : "Nova svojstva"}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const payload = {
              key: amenityForm.key,
              name_bs: amenityForm.name_bs,
              name_en: amenityForm.name_en,
              name_sr: amenityForm.name_sr || null,
              name_hr: amenityForm.name_hr || null,
              category: amenityForm.category,
              is_active: amenityForm.is_active,
            };
            if (amenityEdit) updateAmenityMutation.mutate({ id: amenityEdit.id, body: payload });
            else createAmenityMutation.mutate(payload);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Key"><Input value={amenityForm.key} onChange={(event) => setAmenityForm((value) => ({ ...value, key: event.target.value }))} required /></Field>
            <Field label="Kategorija"><Input value={amenityForm.category} onChange={(event) => setAmenityForm((value) => ({ ...value, category: event.target.value }))} /></Field>
            <Field label="BS"><Input value={amenityForm.name_bs} onChange={(event) => setAmenityForm((value) => ({ ...value, name_bs: event.target.value }))} required /></Field>
            <Field label="EN"><Input value={amenityForm.name_en} onChange={(event) => setAmenityForm((value) => ({ ...value, name_en: event.target.value }))} required /></Field>
            <Field label="SR"><Input value={amenityForm.name_sr} onChange={(event) => setAmenityForm((value) => ({ ...value, name_sr: event.target.value }))} /></Field>
            <Field label="HR"><Input value={amenityForm.name_hr} onChange={(event) => setAmenityForm((value) => ({ ...value, name_hr: event.target.value }))} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={amenityForm.is_active} onChange={(event) => setAmenityForm((value) => ({ ...value, is_active: event.target.checked }))} /> Aktivno
          </label>
          <Button type="submit" disabled={amenityEdit ? updateAmenityMutation.isPending : createAmenityMutation.isPending}>
            {amenityEdit ? "Sačuvaj" : "Kreiraj"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}