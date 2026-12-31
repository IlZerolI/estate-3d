import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileUp,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { api, type AgencyAgent, type DashboardProperty, type Inquiry, type Appointment, type Amenity, type LocationRead } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { formatBAM, formatDate, formatDateTime, statusLabel, statusTone, transactionLabel, propertyTypeLabel } from "../lib/utils";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, Select, Skeleton, StatsCard, Textarea } from "../components/ui";

type Tab = "overview" | "properties" | "inquiries" | "appointments" | "agency";

const HEATING_OPTIONS = [
  { value: "electric", label: "Elektrika" },
  { value: "gas", label: "Plin" },
  { value: "district", label: "Distribucija" },
  { value: "heat_pump", label: "Toplinska pumpa" },
  { value: "oil", label: "Olje" },
  { value: "wood", label: "Drvo" },
  { value: "other", label: "Drugo" },
];

const TYPE_OPTIONS = ["apartment", "house", "villa", "land", "commercial", "new_development", "luxury"];

const emptyForm = {
  title: "",
  description: "",
  property_type: "apartment",
  transaction_type: "sale",
  price: "",
  area_m2: "",
  bedrooms: "2",
  bathrooms: "1",
  floors_total: "1",
  floor_level: "0",
  year_built: new Date().getFullYear(),
  heating: "electric",
  furnished: false,
  parking: false,
  elevator: false,
  balcony: false,
  terrace: false,
  new_construction: false,
  energy_class: "",
  address_line: "",
  location_id: "",
  amenity_keys: [] as string[],
};

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [uploadMode, setUploadMode] = useState<"images" | "model" | "plan">("images");

  const properties = useQuery({ queryKey: ["dashboard-properties"], queryFn: api.dashboard.properties });
  const inquiries = useQuery({ queryKey: ["dashboard-inquiries"], queryFn: api.dashboard.inquiries });
  const appointments = useQuery({ queryKey: ["dashboard-appointments"], queryFn: api.dashboard.appointments });
  const agency = useQuery({ queryKey: ["dashboard-agency"], queryFn: api.dashboard.agency });
  const summary = useQuery({ queryKey: ["dashboard-summary"], queryFn: api.dashboard.summary, enabled: Boolean(user) });

  const locations = useQuery({ queryKey: ["locations"], queryFn: () => api.locations() });
  const amenities = useQuery({ queryKey: ["amenities"], queryFn: api.amenities });

  const editDetail = useQuery({
    queryKey: ["dashboard-property-detail", editId],
    queryFn: () => api.property(properties.data!.find((item) => item.id === editId)!.slug),
    enabled: editId !== null && Boolean(properties.data),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard-properties"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard-inquiries"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard-appointments"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard-agency"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.dashboard.createProperty(payload),
    onSuccess: () => {
      setCreateOpen(false);
      setForm(emptyForm);
      setNotice("Oglas je kreiran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.dashboard.updateProperty(editId!, payload),
    onSuccess: () => {
      setEditId(null);
      setNotice("Oglas je ažuriran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => api.dashboard.archiveProperty(id),
    onSuccess: () => {
      setNotice("Oglas je arhiviran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.dashboard.deleteProperty(id),
    onSuccess: () => {
      setNotice("Oglas je izbrisan.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadId) return null;
      if (uploadMode === "images") {
        const input = document.getElementById("image-upload") as HTMLInputElement | null;
        const files = input?.files ? Array.from(input.files) : [];
        return api.dashboard.uploadImages(uploadId, files);
      }
      if (uploadMode === "model") {
        const input = document.getElementById("model-upload") as HTMLInputElement | null;
        const file = input?.files?.[0];
        if (!file) throw new Error("Odaberite GLB/GLTF fajl.");
        const metadataInput = document.getElementById("model-metadata") as HTMLTextAreaElement | null;
        const metadata = metadataInput?.value || undefined;
        return api.dashboard.uploadModel(uploadId, file, metadata);
      }
      const input = document.getElementById("plan-upload") as HTMLInputElement | null;
      const file = input?.files?.[0];
      if (!file) throw new Error("Odaberite plan fajl.");
      const metadataInput = document.getElementById("plan-metadata") as HTMLTextAreaElement | null;
      const metadata = metadataInput?.value || undefined;
      return api.dashboard.uploadFloorPlan(uploadId, file, metadata);
    },
    onSuccess: () => {
      setNotice("Datoteka je uplađena.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const respondMutation = useMutation({
    mutationFn: (payload: { id: number; text: string; status?: string }) =>
      payload.status ? api.dashboard.updateInquiryStatus(payload.id, payload.status as Inquiry["status"], payload.text) : api.dashboard.respondInquiry(payload.id, payload.text),
    onSuccess: () => {
      setNotice("Odgovor je sačuvan.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const appointmentMutation = useMutation({
    mutationFn: (payload: { id: number; status: string; viewing_outcome?: string }) =>
      api.dashboard.updateAppointment(payload.id, { status: payload.status, viewing_outcome: payload.viewing_outcome ?? null }),
    onSuccess: () => {
      setNotice("Ogled je ažuriran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const agencyMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.dashboard.updateAgency(payload),
    onSuccess: () => {
      setNotice("Profil agencije je ažuriran.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const addAgentMutation = useMutation({
    mutationFn: (payload: { email: string; title?: string }) => api.dashboard.addAgent(payload.email, payload.title),
    onSuccess: () => {
      setNotice("Agent je dodat.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const removeAgentMutation = useMutation({
    mutationFn: (id: number) => api.dashboard.removeAgent(id),
    onSuccess: () => {
      setNotice("Agent je uklonjen.");
      invalidate();
    },
    onError: (error) => setNotice((error as Error).message),
  });

  const [inquiryDrafts, setInquiryDrafts] = useState<Record<number, string>>({});
  const [appointmentOutcomes, setAppointmentOutcomes] = useState<Record<number, string>>({});

  const propertyList = properties.data ?? [];
  const editProperty = properties.data?.find((item) => item.id === editId) ?? null;

  const editLocationId = useMemo(() => {
    if (!editProperty || !locations.data) return "";
    return String(
      locations.data.find(
        (location) => location.city === editProperty.city && location.neighborhood === editProperty.neighborhood,
      )?.id ?? "",
    );
  }, [editProperty, locations.data]);

  useEffect(() => {
    if (!editDetail.data) return;
    const property = editDetail.data;
    setForm({
      title: property.title,
      description: property.description,
      property_type: property.property_type,
      transaction_type: property.transaction_type,
      price: String(property.price),
      area_m2: String(property.area_m2),
      bedrooms: String(property.bedrooms),
      bathrooms: String(property.bathrooms),
      floors_total: String(property.floors_total),
      floor_level: String(property.floor_level),
      year_built: property.year_built ?? new Date().getFullYear(),
      heating: property.heating,
      furnished: property.furnished,
      parking: property.parking,
      elevator: property.elevator,
      balcony: property.balcony,
      terrace: property.terrace,
      new_construction: property.new_construction,
      energy_class: property.energy_class ?? "",
      address_line: property.address_line ?? "",
      location_id: editLocationId || "",
      amenity_keys: property.amenities.map((item) => item.key),
    });
  }, [editDetail.data, editLocationId]);

  const startEdit = (id: number) => setEditId(id);

  const openCreate = () => {
    setForm(emptyForm);
    setCreateOpen(true);
  };

  const handleSubmitCreate = (event: FormEvent) => {
    event.preventDefault();
    createMutation.mutate({
      title: form.title,
      description: form.description,
      property_type: form.property_type,
      transaction_type: form.transaction_type,
      price: Number(form.price),
      area_m2: Number(form.area_m2),
      bedrooms: Number(form.bedrooms),
      bathrooms: Number(form.bathrooms),
      floors_total: Number(form.floors_total),
      floor_level: Number(form.floor_level),
      year_built: form.year_built ? Number(form.year_built) : null,
      heating: form.heating,
      furnished: form.furnished,
      parking: form.parking,
      elevator: form.elevator,
      balcony: form.balcony,
      terrace: form.terrace,
      new_construction: form.new_construction,
      energy_class: form.energy_class || null,
      address_line: form.address_line || null,
      location_id: Number(form.location_id),
      amenity_keys: form.amenity_keys,
      coordinates_approximate: true,
    });
  };

  const handleSubmitEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!editId) return;
    updateMutation.mutate({
      title: form.title,
      description: form.description,
      property_type: form.property_type,
      transaction_type: form.transaction_type,
      price: Number(form.price),
      area_m2: Number(form.area_m2),
      bedrooms: Number(form.bedrooms),
      bathrooms: Number(form.bathrooms),
      floors_total: Number(form.floors_total),
      floor_level: Number(form.floor_level),
      year_built: form.year_built ? Number(form.year_built) : null,
      heating: form.heating,
      furnished: form.furnished,
      parking: form.parking,
      elevator: form.elevator,
      balcony: form.balcony,
      terrace: form.terrace,
      new_construction: form.new_construction,
      energy_class: form.energy_class || null,
      address_line: form.address_line || null,
      location_id: form.location_id ? Number(form.location_id) : null,
      amenity_keys: form.amenity_keys,
    });
  };

  if (!user) {
    return <div className="container-x py-24 text-center text-stone">Učitavanje...</div>;
  }

  if (user.role === "buyer") {
    return (
      <div className="container-x py-16">
        <EmptyState
          title="Kupac nema kontrolnu tablu oglasa"
          text="Kao kupac možete pregledavati upite i ogledi u profilu."
          action={<Link to="/profil" className="btn btn-primary">Idi na profil</Link>}
        />
      </div>
    );
  }

  const loading = properties.isLoading || inquiries.isLoading || appointments.isLoading;

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Kontrolna tabla</p>
          <h1 className="mt-2 text-3xl md:text-5xl">{user.full_name}</h1>
          <p className="mt-2 text-stone">
            {user.role === "agency" ? "Agencijski profil, oglasi, upiti i ogledi." : user.role === "owner" ? "Upravljanje svojim oglasima." : "Pregled računa."}
          </p>
        </div>
        <Button onClick={openCreate}><Plus size={16} /> Novi oglas</Button>
      </div>

      {notice && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-bronze-soft bg-bronze-soft/40 px-4 py-3 text-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Zatvori</button>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {([["overview", "Pregled"], ["properties", "Oglasi"], ["inquiries", "Upiti"], ["appointments", "Ogledi"], ["agency", "Agencija"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded border px-4 py-2 text-sm font-semibold ${tab === key ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-white/70"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? <Skeleton className="h-64" /> : (
        <>
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatsCard label="Oglasi" value={properties.data?.length ?? 0} note="Ukupno za profil" />
                <StatsCard label="Aktivni" value={properties.data?.filter((item) => item.status === "active").length ?? 0} note="Vidljivi kupcima" />
                <StatsCard label="Upiti" value={inquiries.data?.length ?? 0} note="Nova i odgovorena" />
                <StatsCard label="Ogledi" value={appointments.data?.length ?? 0} note="Zakazani" />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card p-5">
                  <h2 className="text-xl">Nedavna aktivnost</h2>
                  <div className="mt-3 space-y-2 text-sm">
                    {summary.data?.recent_activity?.length ? (
                      summary.data.recent_activity.map((event) => (
                        <div key={event.id ?? `${event.action}-${event.created_at}`} className="flex items-center justify-between gap-3 border-b border-line/70 pb-2 last:border-0">
                          <span>{event.action}</span>
                          <span className="text-xs text-stone">{formatDateTime(event.created_at)}</span>
                        </div>
                      ))
                    ) : <p className="text-stone">Nema aktivnosti još.</p>}
                  </div>
                </div>
                <div className="card p-5">
                  <h2 className="text-xl">Brze akcije</h2>
                  <div className="mt-3 grid gap-2 text-sm">
                    <button className="flex items-center justify-between rounded border border-line px-3 py-2 hover:border-bronze" onClick={openCreate}>Novi oglas <Plus size={15} /></button>
                    <button className="flex items-center justify-between rounded border border-line px-3 py-2 hover:border-bronze" onClick={() => setTab("inquiries")}>Upiti <ChevronRight size={15} /></button>
                    <button className="flex items-center justify-between rounded border border-line px-3 py-2 hover:border-bronze" onClick={() => setTab("appointments")}>Ogledi <ChevronRight size={15} /></button>
                    {user.role === "agency" && <button className="flex items-center justify-between rounded border border-line px-3 py-2 hover:border-bronze" onClick={() => setTab("agency")}>Agencija <ChevronRight size={15} /></button>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "properties" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-stone">{propertyList.length} oglasova</p>
                <Button onClick={openCreate}><Plus size={16} /> Novi oglas</Button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line bg-white/70">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="border-b border-line bg-cream/60">
                    <tr>
                      <th className="p-3">Oglas</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Cijena</th>
                      <th className="p-3">Lokacija</th>
                      <th className="p-3">Statistika</th>
                      <th className="p-3">Akcije</th>
                    </tr>
                  </thead>
                  <tbody>
                    {propertyList.map((property) => (
                      <tr key={property.id} className="border-b border-line/70 last:border-0">
                        <td className="p-3">
                          <Link to={`/nekretnine/${property.slug}`} className="font-medium hover:text-bronze-dark">{property.title}</Link>
                          <p className="text-xs text-stone">{property.reference} · {propertyTypeLabel(property.property_type)}</p>
                        </td>
                        <td className="p-3"><Badge tone={statusTone(property.status)}>{statusLabel(property.status)}</Badge></td>
                        <td className="p-3">{formatBAM(property.price)}</td>
                        <td className="p-3 text-stone">{property.city}, {property.neighborhood}</td>
                        <td className="p-3 text-xs text-stone">
                          {property.view_count} pregleda · {property.favorite_count} omiljeni · {property.inquiry_count} upiti · {property.appointment_count} ogledi
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            <Button variant="ghost" size="sm" onClick={() => startEdit(property.id)}><Edit3 size={14} /> Izmjeni</Button>
                            <Button variant="ghost" size="sm" onClick={() => { setUploadId(property.id); setUploadMode("images"); }}><Upload size={14} /> Datoteke</Button>
                            <Button variant="ghost" size="sm" onClick={() => archiveMutation.mutate(property.id)} disabled={archiveMutation.isPending}>Arhiviraj</Button>
                            <Button variant="ghost" size="sm" onClick={() => { if (window.confirm("Izbrisati oglas?")) deleteMutation.mutate(property.id); }}><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {propertyList.length === 0 && (
                      <tr><td colSpan={6} className="p-6 text-center text-stone">Nema oglasa. Kreirajte prvi oglas.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "inquiries" && (
            <div className="space-y-3">
              {inquiries.data?.length ? inquiries.data.map((item: Inquiry) => (
                <div key={item.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{item.property_title ?? `#${item.property_id}`}</p>
                      <p className="text-xs text-stone">{item.name} · {item.email} · {formatDateTime(item.created_at)}</p>
                    </div>
                    <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-ink/80">{item.message}</p>
                  <div className="mt-3 grid gap-2 md:grid-cols-[1fr_220px_auto]">
                    <Textarea value={inquiryDrafts[item.id] ?? item.response_text ?? ""} onChange={(event) => setInquiryDrafts((value) => ({ ...value, [item.id]: event.target.value }))} placeholder="Odgovor kupcu..." />
                    <Select value={item.status} onChange={(event) => respondMutation.mutate({ id: item.id, text: inquiryDrafts[item.id] ?? item.response_text ?? "", status: event.target.value })}>
                      <option value="new">Novi</option>
                      <option value="responded">Odgovoren</option>
                      <option value="closed">Zatvoren</option>
                      <option value="spam">Spam</option>
                    </Select>
                    <Button onClick={() => respondMutation.mutate({ id: item.id, text: inquiryDrafts[item.id] ?? item.response_text ?? "", status: "responded" })}>
                      <Check size={15} /> Pošalji
                    </Button>
                  </div>
                </div>
              )) : <EmptyState title="Nema upita" text="Kad kupci pošalju upit, ovdje će se pojaviti." />}
            </div>
          )}

          {tab === "appointments" && (
            <div className="space-y-3">
              {appointments.data?.length ? appointments.data.map((item: Appointment) => (
                <div key={item.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{item.property_title ?? `#${item.property_id}`}</p>
                      <p className="text-xs text-stone">{formatDateTime(item.preferred_start)} · {item.duration_minutes} min · {item.name}</p>
                    </div>
                    <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                  </div>
                  {item.message && <p className="mt-2 text-sm text-ink/80">{item.message}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => appointmentMutation.mutate({ id: item.id, status: "confirmed" })}>Potvrdi</Button>
                    <Button size="sm" variant="ghost" onClick={() => appointmentMutation.mutate({ id: item.id, status: "declined" })}>Odbij</Button>
                    <Button size="sm" variant="ghost" onClick={() => appointmentMutation.mutate({ id: item.id, status: "completed", viewing_outcome: appointmentOutcomes[item.id] ?? "uspesan" })}>Završi</Button>
                    <Input value={appointmentOutcomes[item.id] ?? ""} onChange={(event) => setAppointmentOutcomes((value) => ({ ...value, [item.id]: event.target.value }))} placeholder="Rezultat ogleda" className="max-w-xs" />
                  </div>
                </div>
              )) : <EmptyState title="Nema ogleda" text="Zakazani ogledi će se pojaviti ovdje." />}
            </div>
          )}

          {tab === "agency" && user.role === "agency" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="card p-5">
                <h2 className="text-xl">Profil agencije</h2>
                {agency.data && (
                  <form
                    className="mt-4 space-y-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      agencyMutation.mutate({
                        name: data.get("name"),
                        description: data.get("description") || null,
                        phone: data.get("phone") || null,
                        email: data.get("email") || null,
                        website: data.get("website") || null,
                        address: data.get("address") || null,
                        primary_color: data.get("primary_color") || "#9a7b4f",
                      });
                    }}
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Naziv"><Input name="name" defaultValue={agency.data.name} required /></Field>
                      <Field label="Telefon"><Input name="phone" defaultValue={agency.data.phone ?? ""} /></Field>
                      <Field label="Email"><Input name="email" type="email" defaultValue={agency.data.email ?? ""} /></Field>
                      <Field label="Web"><Input name="website" defaultValue={agency.data.website ?? ""} /></Field>
                      <Field label="Adresa"><Input name="address" defaultValue={agency.data.address ?? ""} /></Field>
                      <Field label="Boja"><Input name="primary_color" defaultValue={agency.data.primary_color} /></Field>
                    </div>
                    <Field label="Opis"><Textarea name="description" defaultValue={agency.data.description ?? ""} /></Field>
                    <Button disabled={agencyMutation.isPending}>Sačuvaj profil</Button>
                  </form>
                )}
              </div>

              <div className="card p-5">
                <h2 className="text-xl">Agenti</h2>
                <div className="mt-3 space-y-2">
                  {agency.data?.agents.map((agent: AgencyAgent) => (
                    <div key={agent.id} className="flex items-center justify-between rounded border border-line px-3 py-2 text-sm">
                      <span>
                        <span className="font-medium">{agent.full_name}</span>
                        <span className="ml-2 text-xs text-stone">{agent.email} · {agent.title ?? "—"}</span>
                      </span>
                      <button onClick={() => removeAgentMutation.mutate(agent.id)} className="text-[#9b4a3f] hover:underline">Ukloni</button>
                    </div>
                  ))}
                  {!agency.data?.agents.length && <p className="text-sm text-stone">Nema agenata.</p>}
                </div>
                <form
                  className="mt-4 grid gap-2 sm:grid-cols-[1fr_160px_auto]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    addAgentMutation.mutate({ email: String(data.get("email") ?? ""), title: String(data.get("title") ?? "") || undefined });
                    event.currentTarget.reset();
                  }}
                >
                  <Input name="email" type="email" placeholder="agent@example.com" required />
                  <Input name="title" placeholder="Title (opciono)" />
                  <Button><UserPlus size={15} /> Dodaj</Button>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Novi oglas" description="Popunite podatke. Oglas će biti kreiran u nacrtu.">
        <PropertyForm form={form} setForm={setForm} locations={locations.data ?? []} amenities={amenities.data ?? []} onSubmit={handleSubmitCreate} submitting={createMutation.isPending} />
      </Modal>

      <Modal open={editId !== null} onClose={() => setEditId(null)} title="Izmjeni oglas" description="Izmijenite podatke i ažurirajte objavu.">
        {editProperty ? (
          <PropertyForm
            form={form}
            setForm={setForm}
            locations={locations.data ?? []}
            amenities={amenities.data ?? []}
            onSubmit={handleSubmitEdit}
            submitting={updateMutation.isPending}
          />
        ) : (
          <Skeleton className="h-64" />
        )}
      </Modal>

      <Modal open={uploadId !== null} onClose={() => setUploadId(null)} title="Datoteke oglasa" description="Dodajte fotografije, 3D model ili plan. JSON metapodaci su opcioni.">
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["images", "model", "plan"] as const).map((mode) => (
              <button key={mode} onClick={() => setUploadMode(mode)} className={`rounded border px-3 py-2 text-sm ${uploadMode === mode ? "border-charcoal bg-charcoal text-ivory" : "border-line"}`}>
                {mode === "images" ? "Fotografije" : mode === "model" ? "3D model" : "Plan"}
              </button>
            ))}
          </div>
          {uploadMode === "images" ? (
            <label className="flex flex-col items-center justify-center rounded border border-dashed border-line bg-cream/40 p-8 text-center text-sm text-stone">
              <ImageIcon size={24} />
              <span className="mt-2">Odaberite fotografije (više)</span>
              <input id="image-upload" type="file" accept="image/*" multiple className="mt-3" />
            </label>
          ) : (
            <div>
              <label className="flex flex-col items-center justify-center rounded border border-dashed border-line bg-cream/40 p-8 text-center text-sm text-stone">
                <FileUp size={24} />
                <span className="mt-2">{uploadMode === "model" ? "GLB/GLTF model" : "PDF/JPG plan"}</span>
                <input id={uploadMode === "model" ? "model-upload" : "plan-upload"} type="file" accept={uploadMode === "model" ? ".glb,.gltf" : "image/*,.pdf"} className="mt-3" />
              </label>
              <Field label="Metadata JSON (opciono)">
                <Textarea id={uploadMode === "model" ? "model-metadata" : "plan-metadata"} placeholder='{"rooms":[],"cameras":[]}' />
              </Field>
            </div>
          )}
          <Button onClick={() => uploadMutation.mutate()} disabled={uploadMutation.isPending}>
            <Upload size={15} /> {uploadMutation.isPending ? "Upload..." : "Upload"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function PropertyForm({
  form,
  setForm,
  locations,
  amenities,
  onSubmit,
  submitting,
}: {
  form: typeof emptyForm;
  setForm: Dispatch<SetStateAction<typeof emptyForm>>;
  locations: LocationRead[];
  amenities: Amenity[];
  onSubmit: (event: FormEvent) => void;
  submitting: boolean;
}) {
  const update = (key: string, value: string | boolean | string[]) => setForm((value) => ({ ...value, [key]: value }));
  const toggleAmenity = (key: string) =>
    setForm((value) => ({
      ...value,
      amenity_keys: value.amenity_keys.includes(key) ? value.amenity_keys.filter((item) => item !== key) : [...value.amenity_keys, key],
    }));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Naslov"><Input value={form.title} onChange={(event) => update("title", event.target.value)} required minLength={3} /></Field>
        <Field label="Tip">
          <select className="select" value={form.property_type} onChange={(event) => update("property_type", event.target.value)}>
            {TYPE_OPTIONS.map((type) => <option key={type} value={type}>{propertyTypeLabel(type)}</option>)}
          </select>
        </Field>
        <Field label="Transakcija">
          <select className="select" value={form.transaction_type} onChange={(event) => update("transaction_type", event.target.value)}>
            <option value="sale">Prodaja</option>
            <option value="rent">Najam</option>
          </select>
        </Field>
        <Field label="Cijena (BAM)"><Input type="number" min="0" step="0.01" value={form.price} onChange={(event) => update("price", event.target.value)} required /></Field>
        <Field label="Površina (m²)"><Input type="number" min="0" step="0.01" value={form.area_m2} onChange={(event) => update("area_m2", event.target.value)} required /></Field>
        <Field label="Sobe"><Input type="number" min="0" value={form.bedrooms} onChange={(event) => update("bedrooms", event.target.value)} /></Field>
        <Field label="Kupatila"><Input type="number" min="0" step="0.5" value={form.bathrooms} onChange={(event) => update("bathrooms", event.target.value)} /></Field>
        <Field label="Ukupno spratova"><Input type="number" min="1" value={form.floors_total} onChange={(event) => update("floors_total", event.target.value)} /></Field>
        <Field label="Sprat"><Input type="number" value={form.floor_level} onChange={(event) => update("floor_level", event.target.value)} /></Field>
        <Field label="Grada"><Input type="number" min="1800" max="2100" value={form.year_built} onChange={(event) => update("year_built", event.target.value)} /></Field>
        <Field label="Grijanje">
          <select className="select" value={form.heating} onChange={(event) => update("heating", event.target.value)}>
            {HEATING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </Field>
        <Field label="Adresa"><Input value={form.address_line} onChange={(event) => update("address_line", event.target.value)} /></Field>
        <Field label="Lokacija">
          <select className="select" value={form.location_id} onChange={(event) => update("location_id", event.target.value)} required>
            <option value="">Odaberi</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>{location.city}, {location.neighborhood}</option>
            ))}
          </select>
        </Field>
        <Field label="Energetski razred"><Input value={form.energy_class} onChange={(event) => update("energy_class", event.target.value)} placeholder="A" /></Field>
      </div>

      <Field label="Opis (min. 20 znakova)">
        <Textarea value={form.description} onChange={(event) => update("description", event.target.value)} required minLength={20} />
      </Field>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["furnished", "Uprosta"],
          ["parking", "Parker"],
          ["elevator", "Lift"],
          ["balcony", "Balkon"],
          ["terrace", "Terasa"],
          ["new_construction", "Nova gradnja"],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(form[key as keyof typeof emptyForm])} onChange={(event) => update(key, event.target.checked)} className="h-4 w-4 accent-[#9a7b4f]" />
            {label}
          </label>
        ))}
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-stone">Svojstva</p>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {amenities.map((amenity) => (
            <label key={amenity.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.amenity_keys.includes(amenity.key)} onChange={() => toggleAmenity(amenity.key)} className="h-4 w-4 accent-[#9a7b4f]" />
              {amenity.name_bs}
            </label>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={submitting}>{submitting ? "Spremanje..." : "Spremi oglas"}</Button>
    </form>
  );
}