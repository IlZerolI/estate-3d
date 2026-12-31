import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Plus, Scale, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatBAM, formatNumber, pricePerM2, propertyTypeLabel, statusLabel, transactionLabel } from "../lib/utils";
import { getCompareIds, toggleCompareId, clearCompareIds } from "../lib/compare";
import { Button, EmptyState, ErrorState } from "../components/ui";

const ROWS: Array<{ key: string; label: string; render: (item: any) => string }> = [
  { key: "price", label: "Cijena", render: (item) => formatBAM(item.price) },
  { key: "eur", label: "EUR", render: (item) => (item.price_eur ? formatBAM(item.price_eur) + " EUR" : "—") },
  { key: "area", label: "Površina", render: (item) => `${item.area_m2} m²` },
  { key: "perM2", label: "Cijena/m²", render: (item) => (pricePerM2(item.price, item.area_m2) ? formatBAM(pricePerM2(item.price, item.area_m2)) : "—") },
  { key: "location", label: "Lokacija", render: (item) => `${item.city}, ${item.neighborhood}` },
  { key: "type", label: "Tip", render: (item) => propertyTypeLabel(item.property_type) },
  { key: "tx", label: "Transakcija", render: (item) => transactionLabel(item.transaction_type) },
  { key: "beds", label: "Sobe", render: (item) => `${item.bedrooms}` },
  { key: "baths", label: "Kupatila", render: (item) => `${item.bathrooms}` },
  { key: "floor", label: "Nadmezgra", render: (item) => `${item.floor_level ?? "—"} / ${item.floors_total ? item.floors_total : "—"}` },
  { key: "year", label: "Grada", render: (item) => item.year_built ?? "—" },
  { key: "heating", label: "Grijanje", render: (item) => (item.heating ? item.heating : "—") },
  { key: "furnished", label: "Uprosta", render: (item) => (item.furnished ? "Da" : "Ne") },
  { key: "parking", label: "Parker", render: (item) => (item.parking ? "Da" : "Ne") },
  { key: "elevator", label: "Lift", render: (item) => (item.elevator ? "Da" : "Ne") },
  { key: "balcony", label: "Balkon", render: (item) => (item.balcony ? "Da" : "Ne") },
  { key: "terrace", label: "Terasa", render: (item) => (item.terrace ? "Da" : "Ne") },
  { key: "new", label: "Nova gradnja", render: (item) => (item.new_construction ? "Da" : "Ne") },
  { key: "verified", label: "Verifikovano", render: (item) => (item.verified ? "Da" : "Ne") },
  { key: "3d", label: "3D prikaz", render: (item) => (item.has_3d ? "Da" : "Ne") },
  { key: "status", label: "Status", render: (item) => statusLabel(item.status) },
];

export default function Compare() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const ids = useMemo(() => {
    const queryIds = params
      .getAll("ids")
      .flatMap((value) => value.split(","))
      .map(Number)
      .filter((id) => Number.isFinite(id));
    return queryIds.length ? queryIds : getCompareIds();
  }, [params]);

  const listQuery = useQuery({
    queryKey: ["compare-list", ids.join(",")],
    queryFn: () => api.properties({ page_size: 60 }),
    enabled: ids.length > 0,
  });

  const items = useMemo(
    () => (listQuery.data?.items ?? []).filter((item) => ids.includes(item.id)).slice(0, 4),
    [listQuery.data, ids],
  );

  const remove = (id: number) => {
    toggleCompareId(id);
    // Remount is triggered by a navigation to the same page with updated ids; fall back to a small reload of localStorage-driven render.
    window.setTimeout(() => window.location.reload(), 0);
  };

  if (ids.length === 0) {
    return (
      <div className="container-x py-16">
        <EmptyState
          title="Nema oglasa za poređenje"
          text="Dodajte do četiri oglasa iz kataloga i poređenje je pripremljeno."
          action={<Link to="/katalog" className="btn btn-primary"><Plus size={16} /> Istražite katalog</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Poređenje</p>
          <h1 className="mt-2 text-3xl md:text-5xl">Uporedite oglase</h1>
          <p className="mt-2 text-stone">Do četiri svođenja: cijena, površina, svojstva i status na jednom pogledu.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => clearCompareIds()}><Trash2 size={15} /> Obriši sve</Button>
          <Link to="/katalog" className="btn btn-ghost btn-sm"><Plus size={15} /> Dodaj oglas</Link>
        </div>
      </div>

      {listQuery.isLoading ? (
        <div className="h-80 w-full skeleton rounded-md" />
      ) : listQuery.isError ? (
        <ErrorState message={(listQuery.error as Error).message} onRetry={() => listQuery.refetch()} />
      ) : items.length < 2 ? (
        <EmptyState title="Potrebno je više oglasa" text="Izaberite barem dva oglasa za poređenje." action={<Link to="/katalog" className="btn btn-primary">Katalog</Link>} />
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-white/70">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-cream/60">
                <th className="p-4 text-xs uppercase tracking-[0.14em] text-stone">Kriterijum</th>
                {items.map((item) => (
                  <th key={item.id} className="p-4 align-top">
                    <Link to={`/nekretnine/${item.slug}`} className="group block">
                      <p className="line-clamp-2 font-serif text-lg leading-tight group-hover:text-bronze-dark">{item.title}</p>
                      <p className="mt-1 text-xs text-stone">{item.reference}</p>
                    </Link>
                    <div className="mt-2">
                      <Button variant="ghost" size="sm" onClick={() => remove(item.id)} aria-label="Ukloni iz poređenja">
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.key} className="border-b border-line/70 last:border-0">
                  <td className="p-4 font-medium text-stone">{row.label}</td>
                  {items.map((item) => (
                    <td key={item.id} className={row.key === "price" ? "p-4 font-semibold" : "p-4 text-stone"}>
                      {row.render(item)}
                    </td>
                  ))}
                </tr>
              ))}
              </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link to={`/katalog?${new URLSearchParams({ sort: "newest" })}`} className="btn btn-primary btn-sm">Nastavi pretragu <ArrowRight size={15} /></Link>
        <span className="text-xs text-stone">{items.length} / 4 oglasa</span>
      </div>
    </div>
  );
}