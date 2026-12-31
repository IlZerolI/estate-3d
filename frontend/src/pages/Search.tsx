import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2, Map as MapIcon, List, RotateCcw, SlidersHorizontal } from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatNumber } from "../lib/utils";
import { MapView } from "../components/MapView";
import { PropertyCard } from "../components/PropertyCard";
import { Button, EmptyState, ErrorState, Skeleton } from "../components/ui";

const HEATING_OPTIONS = [
  { value: "", label: "Sve" },
  { value: "district", label: "Distribucija" },
  { value: "gas", label: "Plin" },
  { value: "electric", label: "Elektrika" },
  { value: "oil", label: "Olje" },
  { value: "heat_pump", label: "Toplinska pumpa" },
  { value: "wood", label: "Drvo" },
  { value: "other", label: "Drugo" },
];

const FEATURE_KEYS = [
  { key: "furnished", label: "Uprosta" },
  { key: "parking", label: "Parker" },
  { key: "elevator", label: "Lift" },
  { key: "balcony", label: "Balkon" },
  { key: "terrace", label: "Terasa" },
  { key: "new_construction", label: "Nova gradnja" },
  { key: "verified", label: "Verifikovano" },
  { key: "has_3d", label: "Ima 3D prikaz" },
] as const;

type FeatureKey = (typeof FEATURE_KEYS)[number]["key"];

export default function Search() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [mapMode, setMapMode] = useState(params.get("view") === "map");

  const update = (patch: Record<string, string | number | boolean | null | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === null || value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    });
    next.delete("page");
    setParams(next, { replace: true });
  };

  const city = params.get("city") ?? "";
  const propertyType = params.get("property_type") ?? "";
  const transaction = params.get("transaction_type") ?? "sale";
  const sort = params.get("sort") ?? "newest";
  const page = Number(params.get("page") ?? 1);

  const cities = useQuery({ queryKey: ["cities"], queryFn: api.cities });
  const neighborhoods = useQuery({
    queryKey: ["neighborhoods", city],
    queryFn: () => api.neighborhoods(city || undefined),
    enabled: Boolean(city),
  });

  const query = useQuery({
    queryKey: ["properties", "search", params.toString()],
    queryFn: () =>
      api.properties({
        transaction_type: transaction,
        city: city || undefined,
        neighborhood: params.get("neighborhood") || undefined,
        property_type: propertyType || undefined,
        min_price: params.get("min_price") || undefined,
        max_price: params.get("max_price") || undefined,
        min_bedrooms: params.get("min_bedrooms") || undefined,
        min_area: params.get("min_area") || undefined,
        max_area: params.get("max_area") || undefined,
        floor_min: params.get("floor_min") || undefined,
        max_age: params.get("max_age") || undefined,
        furnished: params.get("furnished") === "true" || undefined,
        parking: params.get("parking") === "true" || undefined,
        elevator: params.get("elevator") === "true" || undefined,
        balcony: params.get("balcony") === "true" || undefined,
        terrace: params.get("terrace") === "true" || undefined,
        heating: params.get("heating") || undefined,
        new_construction: params.get("new_construction") === "true" || undefined,
        verified: params.get("verified") === "true" || undefined,
        has_3d: params.get("has_3d") === "true" || undefined,
        sort,
        page,
        page_size: mapMode ? 100 : 12,
      }),
  });

  const set = (key: string, value: string) => update({ [key]: value || null });
  const toggleFeature = (key: FeatureKey, checked: boolean) => update({ [key]: checked ? "true" : null });
  const clearFilters = () => {
    const next = new URLSearchParams();
    next.set("transaction_type", transaction);
    setParams(next, { replace: true });
  };

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string }> = [];
    if (city) chips.push({ key: "city", label: city });
    if (params.get("neighborhood")) chips.push({ key: "neighborhood", label: params.get("neighborhood")! });
    if (propertyType) chips.push({ key: "property_type", label: propertyType });
    if (params.get("min_price")) chips.push({ key: "min_price", label: `od ${params.get("min_price")} BAM` });
    if (params.get("max_price")) chips.push({ key: "max_price", label: `do ${params.get("max_price")} BAM` });
    if (params.get("min_bedrooms")) chips.push({ key: "min_bedrooms", label: `${params.get("min_bedrooms")}+ soba` });
    if (params.get("min_area")) chips.push({ key: "min_area", label: `od ${params.get("min_area")} m²` });
    if (params.get("max_area")) chips.push({ key: "max_area", label: `do ${params.get("max_area")} m²` });
    if (params.get("max_age")) chips.push({ key: "max_age", label: `do ${params.get("max_age")} god.` });
    FEATURE_KEYS.forEach(({ key, label }) => {
      if (params.get(key) === "true") chips.push({ key, label });
    });
    return chips;
  }, [params, propertyType, city]);

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const pages = query.data?.pages ?? 0;

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-8">
        <p className="eyebrow">Katalog</p>
        <h1 className="mt-2 text-3xl md:text-5xl">Pregledajte nekretnine</h1>
        <p className="mt-2 max-w-2xl text-stone">Filtrirajte po cijeni, površini, soba i svojstvima. Rezultati su povezani s mapom i 3D prikazima tamo gdje su dostupni.</p>
      </div>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={transaction === "sale" ? "primary" : "ghost"} size="sm" onClick={() => set("transaction_type", "sale")}>{t("common.sale")}</Button>
          <Button variant={transaction === "rent" ? "primary" : "ghost"} size="sm" onClick={() => set("transaction_type", "rent")}>{t("common.rent")}</Button>
          <div className="mx-2 h-6 w-px bg-line" />
          <Button variant={mapMode ? "primary" : "ghost"} size="sm" onClick={() => setMapMode(true)}><MapIcon size={15} /> {t("search.mapMode")}</Button>
          <Button variant={!mapMode ? "primary" : "ghost"} size="sm" onClick={() => setMapMode(false)}><List size={15} /> {t("search.listMode")}</Button>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-stone">{t("common.sort")}</label>
          <select className="select w-auto" value={sort} onChange={(event) => set("sort", event.target.value)}>
            <option value="newest">{t("common.newest")}</option>
            <option value="price_asc">{t("common.priceAsc")}</option>
            <option value="price_desc">{t("common.priceDesc")}</option>
          </select>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[290px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg"><SlidersHorizontal size={18} /> {t("search.filters")}</h2>
              <button onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-semibold text-bronze-dark hover:underline">
                <RotateCcw size={13} /> {t("search.reset")}
              </button>
            </div>

            <div className="space-y-4">
              <label className="field">
                <span>{t("common.type")}</span>
                <select className="select" value={propertyType} onChange={(event) => set("property_type", event.target.value)}>
                  <option value="">{t("common.all")}</option>
                  <option value="apartment">Stan</option>
                  <option value="house">Kuća</option>
                  <option value="villa">Vila</option>
                  <option value="land">Zemlja</option>
                  <option value="commercial">Komercijalno</option>
                  <option value="new_development">Novi razvoj</option>
                  <option value="luxury">Luxury</option>
                </select>
              </label>

              <label className="field">
                <span>{t("common.city")}</span>
                <select className="select" value={city} onChange={(event) => set("city", event.target.value)}>
                  <option value="">{t("search.anyCity")}</option>
                  {cities.data?.map((item) => (
                    <option key={item.city} value={item.city}>{item.city} ({item.property_count})</option>
                  ))}
                </select>
              </label>

              {city && (
                <label className="field">
                  <span>{t("common.neighborhood")}</span>
                  <select className="select" value={params.get("neighborhood") ?? ""} onChange={(event) => set("neighborhood", event.target.value)}>
                    <option value="">{t("search.anyNeighborhood")}</option>
                    {neighborhoods.data?.map((item) => (
                      <option key={`${item.municipality}-${item.neighborhood}`} value={item.neighborhood}>{item.neighborhood}</option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="field">
                  <span>{t("search.minPrice")}</span>
                  <input className="input" type="number" min="0" step="10000" value={params.get("min_price") ?? ""} onChange={(event) => set("min_price", event.target.value)} />
                </label>
                <label className="field">
                  <span>{t("search.maxPrice")}</span>
                  <input className="input" type="number" min="0" step="10000" value={params.get("max_price") ?? ""} onChange={(event) => set("max_price", event.target.value)} />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="field">
                  <span>{t("search.minBedrooms")}</span>
                  <select className="select" value={params.get("min_bedrooms") ?? ""} onChange={(event) => set("min_bedrooms", event.target.value)}>
                    <option value="">—</option>
                    {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}+</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>{t("search.floor")}</span>
                  <input className="input" type="number" min="-2" max="60" value={params.get("floor_min") ?? ""} onChange={(event) => set("floor_min", event.target.value)} />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="field">
                  <span>{t("search.minArea")}</span>
                  <input className="input" type="number" min="0" step="1" value={params.get("min_area") ?? ""} onChange={(event) => set("min_area", event.target.value)} />
                </label>
                <label className="field">
                  <span>{t("search.maxArea")}</span>
                  <input className="input" type="number" min="0" step="1" value={params.get("max_area") ?? ""} onChange={(event) => set("max_area", event.target.value)} />
                </label>
              </div>

              <label className="field">
                <span>{t("search.maxAge")}</span>
                <input className="input" type="number" min="0" max="200" value={params.get("max_age") ?? ""} onChange={(event) => set("max_age", event.target.value)} />
              </label>

              <label className="field">
                <span>{t("search.heating")}</span>
                <select className="select" value={params.get("heating") ?? ""} onChange={(event) => set("heating", event.target.value)}>
                  {HEATING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone">{t("search.features")}</p>
                <div className="grid grid-cols-1 gap-2">
                  {FEATURE_KEYS.map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={params.get(key) === "true"}
                        onChange={(event) => toggleFeature(key, event.target.checked)}
                        className="h-4 w-4 accent-[#9a7b4f]"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section>
          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button key={chip.key} onClick={() => set(chip.key, "")} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 py-1.5 text-xs hover:border-bronze">
                  {chip.label} <span aria-hidden>×</span>
                </button>
              ))}
              <button onClick={clearFilters} className="text-xs font-semibold text-bronze-dark hover:underline">{t("search.reset")}</button>
            </div>
          )}

          {mapMode ? (
            <div className="overflow-hidden rounded-md border border-line">
              <MapView properties={items} height="640px" fitOnChange />
              <div className="flex items-center justify-between bg-white/80 px-4 py-3 text-sm">
                <span className="text-stone">{total} {t("common.results")}</span>
                <Button size="sm" variant="ghost" onClick={() => setMapMode(false)}><List size={15} /> {t("search.showList")}</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between text-sm text-stone">
                <span>{query.isLoading ? t("common.loading") : `${total} ${t("common.results")}`}</span>
                <span>{t("common.page")} {page} {t("common.of")} {pages}</span>
              </div>

              {query.isLoading ? (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="card p-4">
                      <Skeleton className="aspect-[4/3] w-full" />
                      <Skeleton className="mt-4 h-4 w-2/3" />
                      <Skeleton className="mt-3 h-6 w-1/2" />
                    </div>
                  ))}
                </div>
              ) : query.isError ? (
                <ErrorState message={(query.error as Error)?.message} onRetry={() => query.refetch()} />
              ) : items.length === 0 ? (
                <EmptyState
                  title={t("common.noResults")}
                  text={t("search.noResultsText")}
                  action={<Button variant="bronze" onClick={clearFilters}>{t("search.reset")}</Button>}
                />
              ) : (
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              )}

              {pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => update({ page: page - 1 })}><ArrowLeft size={15} /> Prethodna</Button>
                  <span className="text-sm text-stone">{page} / {pages}</span>
                  <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => update({ page: page + 1 })}>Sledeća <ArrowRight size={15} /></Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}