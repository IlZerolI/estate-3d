import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Box, Copy, ExternalLink, Maximize2, Ruler } from "lucide-react";
import { api } from "../lib/api";
import { formatBAM, formatNumber } from "../lib/utils";
import { DevelopmentViewer } from "../components/3D/DevelopmentViewer";
import { FloorPlanViewer } from "../components/3D/FloorPlanViewer";
import { Badge, Button, ErrorState, Skeleton } from "../components/ui";
import type { DevelopmentUnit } from "../lib/api";

const UNIT_STATUS_LABEL: Record<DevelopmentUnit["status"], string> = {
  available: "Dostupna",
  reserved: "Rezervisana",
  sold: "Prodana",
};

const UNIT_STATUS_TONE: Record<DevelopmentUnit["status"], "badge-bronze" | "badge-soft" | "badge-muted"> = {
  available: "badge-bronze",
  reserved: "badge-soft",
  sold: "badge-muted",
};

function statusBadge(status: DevelopmentUnit["status"]) {
  return <Badge tone={UNIT_STATUS_TONE[status]}>{UNIT_STATUS_LABEL[status]}</Badge>;
}

export default function DevelopmentPage({ embedded = false }: { embedded?: boolean }) {
  const { slug = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const embeddedView = embedded || searchParams.get("embed") === "1";
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const query = useQuery({
    queryKey: ["development", slug],
    queryFn: () => api.development(slug),
    enabled: Boolean(slug),
  });
  const development = query.data;
  const selected = development?.units.find((unit) => unit.id === selectedId) ?? null;

  useEffect(() => {
    if (!development) return;
    const wanted = searchParams.get("unit");
    const target =
      development.units.find((unit) => unit.unit_number === wanted) ??
      development.units.find((unit) => unit.status === "available") ??
      development.units[0];
    if (target) setSelectedId(target.id);
  }, [development, searchParams]);

  useEffect(() => {
      if (!selected) return;
      const next = new URLSearchParams();
      next.set("unit", selected.unit_number);
      if (embeddedView) next.set("embed", "1");
      setSearchParams(next, { replace: true });
    }, [selected?.id, embeddedView]); // eslint-disable-line react-hooks/exhaustive-deps

  const rooms = useMemo(
    () =>
      selected?.floor_plan.map((cell) => ({
        id: cell.id,
        name: cell.name,
        type: cell.type,
        width_m: cell.width,
        depth_m: cell.height,
        area_m2: cell.area_m2,
      })) ?? [],
    [selected],
  );

  const floorPlan = useMemo(() => {
    if (!selected || selected.floor_plan.length === 0) return null;
    return {
      width: Math.max(1, ...selected.floor_plan.map((cell) => cell.x + cell.width)),
      height: Math.max(1, ...selected.floor_plan.map((cell) => cell.y + cell.height)),
      rooms: selected.floor_plan.map((cell) => ({
        id: cell.id,
        name: cell.name,
        type: cell.type,
        x: cell.x,
        y: cell.y,
        width: cell.width,
        height: cell.height,
      })),
    };
  }, [selected]);

  const embedUrl = typeof window !== "undefined"
      ? `${window.location.origin}/razvoj/${development?.slug ?? slug}?embed=1${selected ? `&unit=${selected.unit_number}` : ""}`
      : "";

  const copyEmbed = async () => {
    const snippet = `<iframe src="${embedUrl}" title="ESTATE 3D razvoj" style="width:100%;height:640px;border:0" loading="lazy"></iframe>`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (query.isLoading) {
    return (
      <div className="container-x py-8">
        <Skeleton className="h-24 w-full" />
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
          <Skeleton className="h-[70vh]" />
          <Skeleton className="h-[70vh]" />
        </div>
      </div>
    );
  }

  if (query.isError || !development) {
    return (
      <div className="container-x py-20">
        <ErrorState message={query.error instanceof Error ? query.error.message : "Razvoj nije pronađen."} />
      </div>
    );
  }

  const body = (
      <div className={embeddedView ? "grid h-dvh grid-cols-1 lg:grid-cols-[minmax(0,1fr)_410px]" : "mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px]"}>
      <section className="relative overflow-hidden rounded-xl border border-line bg-cream shadow-sm">
        <div className="h-[min(76vh,760px)] min-h-[420px] w-full">
          <DevelopmentViewer units={development.units} selectedId={selectedId} onSelect={setSelectedId} />
        </div>
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-2">
          <Badge tone="badge-soft"><Box size={13} /> Interaktivan 3D prikaz</Badge>
          <p className="max-w-xs rounded-md bg-ivory/90 px-3 py-2 text-xs text-stone shadow-sm">
            Povucite za kretanje, zoomajte se i kliknite na jedinicu.
          </p>
        </div>
        <div className="absolute bottom-4 right-4 flex max-w-[60%] flex-wrap justify-end gap-1.5">
          {development.units.map((unit) => (
            <button
              key={unit.id}
              type="button"
              onClick={() => setSelectedId(unit.id)}
              className={`rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm ${
                unit.id === selectedId
                  ? "border-charcoal bg-charcoal text-ivory"
                  : "border-line bg-ivory/95 text-ink hover:bg-cream"
              }`}
            >
              {unit.unit_number}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap gap-2">
          {(Object.keys(UNIT_STATUS_LABEL) as DevelopmentUnit["status"][]).map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5 rounded-full bg-ivory/90 px-2.5 py-1 text-[11px] font-medium text-stone shadow-sm">
              <span className={`h-2 w-2 rounded-full ${status === "available" ? "bg-bronze" : status === "reserved" ? "bg-amber-600" : "bg-stone-500"}`} />
              {UNIT_STATUS_LABEL[status]}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}
          className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-md border border-line bg-ivory/95 px-3 py-2 text-xs font-semibold text-ink shadow-sm hover:bg-cream"
        >
          <Maximize2 size={14} /> Puni ekran
        </button>
      </section>

      <aside className="max-h-[min(76vh,760px)] overflow-y-auto rounded-xl border border-line bg-white/80 p-4 shadow-sm lg:max-h-none">
        {!selected ? (
          <div className="py-10 text-center">
            <p className="font-serif text-lg">Izaberite jedinicu</p>
            <p className="mt-2 text-sm text-stone">Kliknite na objekat u 3D prikazu ili iz listi ispod.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-stone">{development.name} · {selected.unit_number}</p>
                <h1 className="mt-1 font-serif text-2xl leading-tight">{selected.name}</h1>
              </div>
              {statusBadge(selected.status)}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-cream/60 p-3 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-stone">Cijena</p>
                <p className="mt-1 font-semibold">{formatBAM(selected.price_bam)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-stone">Površina</p>
                <p className="mt-1 font-semibold">{selected.area_m2} m²</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-stone">Spavaće sobe</p>
                <p className="mt-1 font-semibold">{selected.bedrooms}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-stone">Kupatila</p>
                <p className="mt-1 font-semibold">{selected.bathrooms}</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-ink/80">{selected.description}</p>

            <div className="flex flex-wrap gap-1.5">
              {selected.features.map((feature) => (
                <span key={feature} className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] text-stone">{feature}</span>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone">Plan jedinice</h2>
                <span className="inline-flex items-center gap-1 text-xs text-stone"><Ruler size={13} /> {selected.area_m2} m²</span>
              </div>
              <div className="mt-2">
                <FloorPlanViewer rooms={rooms} floorPlan={floorPlan} activeId={null} onSelect={() => undefined} />
              </div>
            </div>

            <div className="rounded-lg border border-bronze/30 bg-bronze-soft/40 p-3 text-xs leading-relaxed text-ink/75">
              <p className="font-semibold text-bronze-dark">Info</p>
              <p className="mt-1">
                Ovo je demo podatak za demonstraciju ESTATE 3D. Cijene i statusi se mogu promijeniti.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-primary flex-1 items-center justify-center" to="/razvoji">Sve jedinice</Link>
              <Button variant="ghost" onClick={copyEmbed}><Copy size={15} /> {copied ? "Kopirano" : "Embed"}</Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );

  if (embeddedView) {
      return (
        <div className="min-h-screen bg-ivory">
          {body}
        </div>
      );
    }

  return (
    <div className="container-x py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/razvoji" className="inline-flex items-center gap-2 text-sm text-stone hover:text-bronze-dark">
          <ArrowLeft size={16} /> Razvoji
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone="badge-bronze"><Box size={13} /> 3D razvoj</Badge>
          <Badge tone="badge-soft"><ExternalLink size={13} /> {development.available_units} dostupnih</Badge>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div>
          <h1 className="font-serif text-3xl leading-tight">{development.name}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone">{development.tagline ?? development.description}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone">
            <span>{development.city}, {development.neighborhood}</span>
            <span>·</span>
            <span>{development.unit_count} jedinica</span>
            <span>·</span>
            <span>{formatNumber(development.available_units)} dostupno</span>
          </div>
        </div>
        <div className="lg:text-right">
          <p className="text-xs uppercase tracking-[0.16em] text-stone">Status</p>
          <p className="mt-1 text-sm font-semibold">{development.status === "available" ? "Na prodaji" : development.status}</p>
        </div>
      </div>

      {body}

      <section className="mt-6 rounded-xl border border-line bg-white/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg">Embed na vlastitu stranicu</h2>
            <p className="mt-1 text-sm text-stone">Kopirajte kod i postavite 3D prikaz bilo gdje.</p>
          </div>
          <Button variant="ghost" onClick={copyEmbed}><Copy size={15} /> {copied ? "Kopirano" : "Kopiraj iframe"}</Button>
        </div>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-charcoal p-3 text-[11px] leading-relaxed text-ivory/85">
          {`<iframe src="${embedUrl}" title="ESTATE 3D razvoj" style="width:100%;height:640px;border:0" loading="lazy"></iframe>`}
        </pre>
      </section>
    </div>
  );
}