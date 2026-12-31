import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { PropertyCard } from "../components/PropertyCard";
import { Button, EmptyState, ErrorState } from "../components/ui";

export default function Favorites() {
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["favorites"], queryFn: api.favorites });

  return (
    <div className="container-x py-10 md:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Omiljeni</p>
          <h1 className="mt-2 text-3xl md:text-5xl">Vaši oglasi</h1>
          <p className="mt-2 text-stone">Spremite oglase koji vam se sviđaju i vratite se im kad bude spremno.</p>
        </div>
        <Link to="/katalog" className="btn btn-ghost btn-sm">Katalog</Link>
      </div>

      {query.isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card p-4">
              <div className="aspect-[4/3] w-full skeleton rounded" />
              <div className="mt-4 h-4 w-2/3 skeleton rounded" />
              <div className="mt-3 h-6 w-1/2 skeleton rounded" />
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
      ) : query.data?.items.length ? (
        <>
          <p className="mb-4 text-sm text-stone">{query.data.total} {t("common.results")}</p>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {query.data.items.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          title="Nema omiljenih oglasa"
          text="Kliknite srcirku na bilo koji oglas da ga dodate."
          action={<Link to="/katalog" className="btn btn-primary">Istražite katalog</Link>}
        />
      )}
    </div>
  );
}