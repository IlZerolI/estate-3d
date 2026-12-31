import { useEffect, useRef, useState } from "react";
import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { api, type PropertySummary } from "../lib/api";

const DEMO_STYLE = "https://demotiles.maplibre.org/style.json";

let stylePromise: Promise<string> | null = null;
export function getMapStyle() {
  if (!stylePromise) {
    stylePromise = api.meta().then((config) => config.map_style_url).catch(() => DEMO_STYLE);
  }
  return stylePromise;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
}

export function MapView({
  properties,
  height = "520px",
  onSelect,
  fitOnChange = false,
}: {
  properties: PropertySummary[];
  height?: string;
  onSelect?: (property: PropertySummary) => void;
  fitOnChange?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!containerRef.current) return;
    getMapStyle()
      .then((style) => {
        if (cancelled || !containerRef.current) return;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: [17.6, 43.95],
          zoom: 5.15,
          attributionControl: { compact: true },
        });
        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
        map.on("load", () => {
          if (cancelled) return;
          if (!map.getSource("properties")) {
            map.addSource("properties", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          }
          if (!map.getLayer("clusters")) {
            map.addLayer({
              id: "clusters",
              type: "circle",
              source: "properties",
              filter: ["has", "point_count"],
              paint: {
                "circle-color": "#1c1b19",
                "circle-radius": ["step", ["get", "point_count"], 16, 10, 22, 30, 28],
                "circle-stroke-color": "#f6f1e8",
                "circle-stroke-width": 2,
              },
            });
          }
          if (!map.getLayer("cluster-count")) {
            map.addLayer({
              id: "cluster-count",
              type: "symbol",
              source: "properties",
              filter: ["has", "point_count"],
              layout: { "text-field": "{point_count}", "text-size": 12, "text-color": "#f6f1e8" },
            } as maplibregl.LayerSpecification);
          }
          if (!map.getLayer("unclustered-point")) {
            map.addLayer({
              id: "unclustered-point",
              type: "circle",
              source: "properties",
              filter: ["!", ["has", "point_count"]],
              paint: {
                "circle-color": "#9a7b4f",
                "circle-radius": 7,
                "circle-stroke-color": "#fffdf9",
                "circle-stroke-width": 2,
              },
            });
          }
          if (!map.getLayer("unclustered-label")) {
            map.addLayer({
              id: "unclustered-label",
              type: "symbol",
              source: "properties",
              filter: ["!", ["has", "point_count"]],
              layout: { "text-field": ["get", "short"], "text-size": 11, "text-offset": [0, 1.4], "text-anchor": "top", "text-color": "#1c1b19", "text-halo-color": "#f6f1e8", "text-halo-width": 1.2 },
            } as maplibregl.LayerSpecification);
          }
          map.on("click", "clusters", (event) => {
            const coordinates = (event as maplibregl.MapMouseEvent & { features?: any[] }).features?.[0]?.geometry?.coordinates as [number, number] | undefined;
            if (coordinates) map.easeTo({ center: coordinates, zoom: 12.5, duration: 500 });
          });
          map.on("click", "unclustered-point", (event) => {
            const feature = (event as maplibregl.MapMouseEvent & { features?: any[] }).features?.[0];
            if (!feature) return;
            const props = feature.properties ?? {};
            const popup = new maplibregl.Popup({ offset: 14 }).setLngLat(feature.geometry.coordinates).setHTML(`
              <div style="font-family:Inter,sans-serif;min-width:190px">
                <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7d633c">${escapeHtml(props.transaction === "rent" ? "Najam" : "Prodaja")} · ${escapeHtml(props.status ?? "")}</div>
                <div style="font-family:'Playfair Display',serif;font-size:19px;margin:4px 0">${escapeHtml(props.price ?? "")}</div>
                <div style="font-size:13px;color:#6f6a61">${escapeHtml(props.title ?? "")}</div>
                <div style="font-size:12px;color:#6f6a61">${escapeHtml(props.city ?? "")}, ${escapeHtml(props.neighborhood ?? "")}</div>
              </div>
            `).addTo(map);
            if (onSelect) {
              const property = properties.find((item) => item.id === Number(props.id));
              if (property) onSelect(property);
            }
          });
          setReady(true);
        });
        map.on("error", (error) => {
          console.warn("Map error", error);
          if (!map.isStyleLoaded()) setFailed(true);
        });
        mapRef.current = map;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const source = map.getSource("properties") as maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    source.setData({
      type: "FeatureCollection",
      features: properties
        .filter((property) => typeof property.latitude === "number" && typeof property.longitude === "number")
        .map((property) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [property.longitude as number, property.latitude as number] },
          properties: {
            id: property.id,
            title: property.title,
            city: property.city,
            neighborhood: property.neighborhood,
            price: property.transaction_type === "rent" ? `${formatRent(property.price)}/mjesec` : formatBAM(property.price),
            transaction: property.transaction_type,
            status: property.status,
            slug: property.slug,
            short: property.neighborhood,
          },
        })),
    });
    if (fitOnChange && properties.length > 0) {
      const points = properties
        .filter((property) => typeof property.latitude === "number" && typeof property.longitude === "number")
        .map((property) => [property.longitude as number, property.latitude as number] as [number, number]);
      if (points.length > 1) {
        map.fitBounds(points as [[number, number], [number, number]], { padding: 40, duration: 600 });
      } else if (points.length === 1) {
        map.jumpTo({ center: points[0], zoom: 13 });
      }
    }
  }, [properties, ready, fitOnChange]);

  if (failed) {
    return (
      <div className="flex items-center justify-center rounded-md border border-line bg-cream text-center text-sm text-stone" style={{ height }}>
        Mapa trenutno nije dostupna. Možete pregledati oglase u listi.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-md border border-line">
      <div ref={containerRef} style={{ height }} className="w-full" />
      {!ready && <div className="skeleton absolute inset-0" />}
    </div>
  );
}

function formatBAM(value: number) {
  return new Intl.NumberFormat("bs-BA", { maximumFractionDigits: 0 }).format(value) + " BAM";
}

function formatRent(value: number) {
  return new Intl.NumberFormat("bs-BA", { maximumFractionDigits: 0 }).format(value);
}