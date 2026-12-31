import { Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, BedDouble, Calendar, Box, Expand, Maximize2, Ruler } from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatBAM } from "../lib/utils";
import { ApartmentViewer } from "../components/3D/ApartmentViewer";
import { FloorPlanViewer } from "../components/3D/FloorPlanViewer";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "../components/ui";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

const assetUrl = (url: string) => (url.startsWith("http") ? url : `${API}${url}`);

type Room = {
  id: string;
  name: string;
  type: string;
  floor?: number;
  width_m?: number | null;
  depth_m?: number | null;
  area_m2?: number | null;
};

type Camera = { id: string; room: string; position: [number, number, number]; target: [number, number, number] };

type FloorPlan = { width: number; height: number; rooms: Array<{ id: string; x: number; y: number; width: number; height: number }> };

export default function Viewer() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { t } = useI18n();
  const propertyQuery = useQuery({ queryKey: ["property", slug], queryFn: () => api.property(slug!), enabled: Boolean(slug) });
  const property = propertyQuery.data;

  const modelAsset = property?.assets.find((asset) => asset.kind === "model");
  const planAsset = property?.assets.find((asset) => asset.kind === "floor_plan");
  const activeAsset = modelAsset ?? planAsset;
  const metadata = (activeAsset?.metadata ?? {}) as Record<string, unknown>;
  const rooms = (metadata.rooms ?? []) as Room[];
  const cameras = (metadata.cameras ?? []) as Camera[];
  const rawFloorPlan = metadata.floorPlan as
    | FloorPlan
    | Array<{ id: string; x: number; y: number; width: number; height: number }>
    | undefined;
  const floorPlan: FloorPlan | null = Array.isArray(rawFloorPlan)
    ? {
        width: Math.max(1, ...rawFloorPlan.map((room) => room.x + room.width)),
        height: Math.max(1, ...rawFloorPlan.map((room) => room.y + room.height)),
        rooms: rawFloorPlan,
      }
    : rawFloorPlan ?? null;

  const [tab, setTab] = useState<"3d" | "plan">(
    searchParams.get("view") === "plan" ? "plan" : "3d",
  );
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [activeCamera, setActiveCamera] = useState<string | null>(null);
  const [furniture, setFurniture] = useState(true);
  const [lighting, setLighting] = useState<"day" | "evening" | "night">("day");
  const [fullscreen, setFullscreen] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      setWebglOk(Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl")));
    } catch {
      setWebglOk(false);
    }
  }, []);

  useEffect(() => {
    if (property && !modelAsset) setTab("plan");
  }, [property, modelAsset]);

  const selectRoom = (id: string) => {
    setActiveRoom(id);
    const camera = cameras.find((item) => item.room === id);
    if (camera) setActiveCamera(camera.id);
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await containerRef.current?.requestFullscreen();
      setFullscreen(true);
    } else {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  };

  const selectedRoom = rooms.find((room) => room.id === activeRoom) ?? null;
  const selectedCamera = cameras.find((camera) => camera.id === activeCamera) ?? null;
  const eur = property?.price_eur ?? (property ? property.price * (property.exchange_rate ?? 0) : null);

  if (propertyQuery.isLoading) {
    return (
      <div className="container-x py-10">
        <Skeleton className="h-16 w-full" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
          <Skeleton className="h-[620px]" />
          <Skeleton className="h-[620px]" />
        </div>
      </div>
    );
  }

  if (propertyQuery.isError || !property) {
    return (
      <div className="container-x py-20">
        <ErrorState message={propertyQuery.error instanceof Error ? propertyQuery.error.message : t("detail.notAvailable")} />
      </div>
    );
  }

  const assetUrlString = activeAsset ? assetUrl(activeAsset.url) : "";

  return (
    <div className="container-x py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={`/nekretnine/${property.slug}`} className="inline-flex items-center gap-2 text-sm text-stone hover:text-bronze-dark">
          <ArrowLeft size={16} /> {property.reference} · {property.title}
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone="badge-bronze">{t("common.view3d")}</Badge>
          {property.has_3d && <Badge tone="badge-soft">3D model</Badge>}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[290px_1fr]">
        <aside className="space-y-4">
          <div className="card p-4">
            <h1 className="font-serif text-xl leading-tight">{property.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone">
              <span>{formatBAM(property.price)}</span>
              {eur && <span>· {formatBAM(eur)} EUR</span>}
              <span>· {property.area_m2} m²</span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-stone">
              <MapPinIcon /> {property.city}, {property.neighborhood}
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => setTab("3d")} className={`flex-1 rounded border px-3 py-2 text-sm font-semibold ${tab === "3d" ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-white/70"}`}>
              <Box size={15} className="mr-1 inline" /> 3D
            </button>
            <button onClick={() => setTab("plan")} className={`flex-1 rounded border px-3 py-2 text-sm font-semibold ${tab === "plan" ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-white/70"}`}>
              Plan
            </button>
          </div>

          <div className="card p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone">Sobe</h2>
            <div className="mt-3 space-y-1">
              {rooms.length === 0 && <p className="text-sm text-stone">Nema podataka o sobama.</p>}
              {rooms.map((room) => (
                <button
                  key={room.id}
                  onClick={() => selectRoom(room.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-2 text-left text-sm ${activeRoom === room.id ? "bg-bronze-soft text-bronze-dark" : "hover:bg-cream"}`}
                >
                  <span className="flex items-center gap-2">
                    <BedDouble size={14} /> {room.name}
                  </span>
                  <span className="text-xs text-stone">
                    {room.area_m2 ? `${room.area_m2} m²` : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone">Postavke</h2>
            <div className="mt-3 space-y-3">
              <label className="flex items-center justify-between text-sm">
                Nameštaj
                <input type="checkbox" checked={furniture} onChange={(event) => setFurniture(event.target.checked)} className="h-4 w-4 accent-[#9a7b4f]" />
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(["day", "evening", "night"] as const).map((preset) => (
                  <button key={preset} onClick={() => setLighting(preset)} className={`rounded border px-2 py-1.5 text-xs font-semibold ${lighting === preset ? "border-charcoal bg-charcoal text-ivory" : "border-line"}`}>
                    {preset === "day" ? "Dan" : preset === "evening" ? "Veče" : "Noć"}
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="sm" onClick={toggleFullscreen}>
                <Expand size={15} /> {fullscreen ? "Zatvori fullscreen" : "Fullscreen"}
              </Button>
            </div>
          </div>

          <div className="card p-4 text-xs text-stone">
            <p className="flex items-center gap-1 font-semibold text-ink"><Ruler size={14} /> O modelu</p>
            <p className="mt-2">{activeAsset?.metadata.label ?? "Demo model"} · {rooms.length} sobe</p>
            {selectedCamera && <p className="mt-1">Kamera: {selectedCamera.id}</p>}
          </div>
        </aside>

        <div className="min-w-0">
          {tab === "3d" && modelAsset ? (
            <div ref={containerRef} className="relative overflow-hidden rounded-md border border-line bg-charcoal" style={{ height: "calc(100vh - 240px)", minHeight: "560px" }}>
              {!webglOk ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 bg-charcoal p-8 text-center text-ivory">
                  <Maximize2 size={32} />
                  <p className="font-semibold">WebGL nije dostupan</p>
                  <p className="max-w-md text-sm text-ivory/65">Ovaj pregled zahteva WebGL. Koristite modernu pregledu ili odvojite plan.</p>
                  <Button variant="light" onClick={() => setTab("plan")}>Prikaži plan</Button>
                </div>
              ) : (
                <>
                  <Suspense fallback={<div className="flex h-full items-center justify-center bg-charcoal text-ivory/70">Učitavanje 3D modela...</div>}>
                    <ApartmentViewer
                      url={assetUrlString}
                      cameras={cameras}
                      activeCameraId={activeCamera}
                      furniture={furniture}
                      lighting={lighting}
                    />
                  </Suspense>
                  <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
                    <span className="rounded bg-charcoal/75 px-3 py-1.5 text-xs text-ivory/90 backdrop-blur">
                      {selectedRoom ? selectedRoom.name : "Pogled na otvorenom"}
                    </span>
                    {activeCamera && <span className="rounded bg-charcoal/75 px-3 py-1.5 text-xs text-ivory/90 backdrop-blur">{activeCamera}</span>}
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-2">
                      <button onClick={() => selectRoom(cameras[0]?.room ?? rooms[0]?.id ?? "")} className="rounded bg-ivory/90 px-3 py-2 text-xs font-semibold text-charcoal">Dnevna soba</button>
                      <button onClick={() => selectRoom(rooms[rooms.length - 1]?.id ?? "")} className="rounded bg-ivory/90 px-3 py-2 text-xs font-semibold text-charcoal">Posljednja soba</button>
                    </div>
                    <Button variant="light" size="sm" onClick={toggleFullscreen}>
                      <Maximize2 size={15} /> Fullscreen
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : tab === "plan" ? (
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="card p-4">
                <FloorPlanViewer rooms={rooms} floorPlan={floorPlan} activeId={activeRoom} onSelect={selectRoom} />
                {!floorPlan && planAsset && (
                  <div className="mt-4">
                    <img src={assetUrl(planAsset.url)} alt="Plan stanova" className="w-full rounded border border-line" />
                  </div>
                )}
              </div>
              <aside className="space-y-3">
                <div className="card p-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone">Detalj sobe</h2>
                  {selectedRoom ? (
                    <div className="mt-3 space-y-2 text-sm">
                      <p className="font-semibold">{selectedRoom.name}</p>
                      <p>{selectedRoom.type}</p>
                      {selectedRoom.width_m && selectedRoom.depth_m && <p><Ruler size={14} className="inline" /> {selectedRoom.width_m} × {selectedRoom.depth_m} m</p>}
                      {selectedRoom.area_m2 && <p>{selectedRoom.area_m2} m²</p>}
                      {selectedRoom.floor !== undefined && <p>Nadmezgra: {selectedRoom.floor + 1}</p>}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-stone">Izaberite sobu na planu.</p>
                  )}
                </div>
                <div className="card p-4">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone">Info</h2>
                  <p className="mt-2 text-sm text-stone">Plan iz metapodataka 3D modela. Dimenzije su iz modela, ne približne procene.</p>
                </div>
              </aside>
            </div>
          ) : (
            <EmptyState title="Nema 3D modela" text="Za ovaj oglas nije dostupan model ni plan." action={<Link to={`/nekretnine/${property.slug}`} className="btn btn-primary">Povratak na oglas</Link>} />
          )}
        </div>
      </div>
    </div>
  );
}

function MapPinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}