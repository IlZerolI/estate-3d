import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarDays, Mail, Phone, UserRound } from "lucide-react";
import { api, type Inquiry, type Appointment } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { formatDate, formatDateTime, statusLabel, statusTone } from "../lib/utils";
import { Badge, Button, ErrorState, Field, Input, Skeleton, Textarea } from "../components/ui";

type Tab = "profile" | "inquiries" | "appointments";

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("profile");
  const [saved, setSaved] = useState<string | boolean>(false);
  const [form, setForm] = useState({
    full_name: user?.full_name ?? "",
    phone: user?.phone ?? "",
    bio: user?.profile?.bio ?? "",
    preferred_language: user?.profile?.preferred_language ?? "bs",
    preferred_currency: user?.profile?.preferred_currency ?? "BAM",
    default_city: user?.profile?.default_city ?? "",
  });

  const inquiries = useQuery({ queryKey: ["myInquiries"], queryFn: api.myInquiries, enabled: tab === "inquiries" });
  const appointments = useQuery({ queryKey: ["myAppointments"], queryFn: api.myAppointments, enabled: tab === "appointments" });

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.updateProfile(payload),
    onSuccess: (updated) => {
      setForm({
        full_name: updated.full_name,
        phone: updated.phone ?? "",
        bio: updated.profile?.bio ?? "",
        preferred_language: updated.profile?.preferred_language ?? "bs",
        preferred_currency: updated.profile?.preferred_currency ?? "BAM",
        default_city: updated.profile?.default_city ?? "",
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void refreshUser();
    },
    onError: (error) => setSaved((error as Error).message),
  });

  if (!user) return <div className="container-x py-24 text-center text-stone">Učitavanje...</div>;

  const set = (key: string, value: string) => setForm((value) => ({ ...value, [key]: value }));

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-8">
        <p className="eyebrow">Profil</p>
        <h1 className="mt-2 text-3xl md:text-5xl">{user.full_name}</h1>
        <p className="mt-2 text-stone">{user.email} · {user.role}</p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {([["profile", "Profil"], ["inquiries", "Upiti"], ["appointments", "Ogledi"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded border px-4 py-2 text-sm font-semibold ${tab === key ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-white/70"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="card p-6">
            <h2 className="text-xl">Podaci o profilu</h2>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                updateMutation.mutate({
                  full_name: form.full_name,
                  phone: form.phone || null,
                  bio: form.bio || null,
                  preferred_language: form.preferred_language,
                  preferred_currency: form.preferred_currency,
                  default_city: form.default_city || null,
                });
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Ime i prezime">
                  <Input value={form.full_name} onChange={(event) => set("full_name", event.target.value)} required />
                </Field>
                <Field label="Telefon">
                  <Input value={form.phone} onChange={(event) => set("phone", event.target.value)} />
                </Field>
                <Field label="Preferred language">
                  <select className="select" value={form.preferred_language} onChange={(event) => set("preferred_language", event.target.value)}>
                    <option value="bs">Bosanski</option>
                    <option value="en">English</option>
                    <option value="sr">Srpski</option>
                    <option value="hr">Hrvatski</option>
                  </select>
                </Field>
                <Field label="Preferred currency">
                  <select className="select" value={form.preferred_currency} onChange={(event) => set("preferred_currency", event.target.value)}>
                    <option value="BAM">BAM</option>
                    <option value="EUR">EUR</option>
                  </select>
                </Field>
              </div>
              <Field label="Grad">
                <Input value={form.default_city} onChange={(event) => set("default_city", event.target.value)} placeholder="Sarajevo" />
              </Field>
              <Field label="Bio">
                <Textarea value={form.bio} onChange={(event) => set("bio", event.target.value)} maxLength={2000} />
              </Field>
              {saved && <p className="text-sm text-[#4f6b52]">Sačuvano.</p>}
              {typeof saved === "string" && <p className="text-sm text-[#9b4a3f]">{saved}</p>}
              <Button type="submit" disabled={updateMutation.isPending}>{updateMutation.isPending ? "Sačuvavanje..." : "Sačuvaj promjene"}</Button>
            </form>
          </div>

          <aside className="space-y-4">
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-lg"><UserRound size={18} /> Kontrola pristupa</h2>
              <div className="mt-3 space-y-2 text-sm">
                <p><span className="text-stone">Uloga:</span> {user.role}</p>
                <p><span className="text-stone">Verifikovan:</span> {user.is_verified ? "Da" : "Ne"}</p>
                <p><span className="text-stone">Član od:</span> {formatDate(user.created_at)}</p>
              </div>
            </div>
            <div className="card p-5">
              <h2 className="text-lg">Brze akcije</h2>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <Link className="rounded border border-line px-3 py-2 hover:border-bronze" to="/omiljeni">Omiljeni oglasi</Link>
                <Link className="rounded border border-line px-3 py-2 hover:border-bronze" to="/kontrolna-tabla">Kontrolna tabla</Link>
                <Link className="rounded border border-line px-3 py-2 hover:border-bronze" to="/poredjenje">Poređenje</Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {tab === "inquiries" && (
        <div className="space-y-3">
          {inquiries.isLoading ? <Skeleton className="h-28" /> : inquiries.isError ? <ErrorState message={(inquiries.error as Error).message} onRetry={() => inquiries.refetch()} /> :
            inquiries.data && inquiries.data.length ? inquiries.data.map((item: Inquiry) => (
              <div key={item.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{item.property_title ?? `#${item.property_id}`}</p>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                </div>
                <p className="mt-1 text-xs text-stone">{formatDateTime(item.created_at)} · {item.name} · {item.email}</p>
                <p className="mt-3 text-sm text-ink/80">{item.message}</p>
                {item.response_text && <div className="mt-3 rounded bg-cream p-3 text-sm"><span className="font-semibold">Odgovor:</span> {item.response_text}</div>}
              </div>
            )) : <p className="text-stone">Nema upita.</p>}
        </div>
      )}

      {tab === "appointments" && (
        <div className="space-y-3">
          {appointments.isLoading ? <Skeleton className="h-28" /> : appointments.isError ? <ErrorState message={(appointments.error as Error).message} onRetry={() => appointments.refetch()} /> :
            appointments.data && appointments.data.length ? appointments.data.map((item: Appointment) => (
              <div key={item.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{item.property_title ?? `#${item.property_id}`}</p>
                  <Badge tone={statusTone(item.status)}>{statusLabel(item.status)}</Badge>
                </div>
                <p className="mt-1 text-xs text-stone">{formatDateTime(item.preferred_start)} · {item.duration_minutes} min · {item.name}</p>
                {item.message && <p className="mt-2 text-sm text-ink/80">{item.message}</p>}
              </div>
            )) : <p className="text-stone">Nema zakazanih ogleda.</p>}
        </div>
      )}
    </div>
  );
}