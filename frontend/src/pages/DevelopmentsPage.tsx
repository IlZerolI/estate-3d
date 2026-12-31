import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpRight, Box, Building2, MapPin } from "lucide-react";
import { api } from "../lib/api";
import { Badge, ErrorState, Skeleton } from "../components/ui";

export default function DevelopmentsPage() {
  const query = useQuery({ queryKey: ["developments"], queryFn: () => api.developments() });

  if (query.isLoading) {
    return (
      <div className="container-x py-10">
        <Skeleton className="h-16 w-full" />
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="container-x py-20">
        <ErrorState message={query.error instanceof Error ? query.error.message : "Razvoji nisu dostupni."} />
      </div>
    );
  }

  return (
    <div className="container-x py-10">
      <div className="max-w-2xl">
        <p className="eyebrow">Estates</p>
        <h1 className="mt-2 font-serif text-3xl leading-tight md:text-4xl">Razvoji i 3D prikazi</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone">
          Pretražite razvoje, otvorite interaktivan 3D prikaz i kliknite na jedinicu za detalje, plan i cijenu.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {query.data.map((development) => (
          <Link
            key={development.id}
            to={`/razvoj/${development.slug}`}
            className="group card flex flex-col overflow-hidden p-0 transition hover:-translate-y-0.5"
          >
            <div className="relative flex h-44 items-end bg-gradient-to-br from-[#d8cdbc] via-[#b99767] to-[#4d463d] p-4 text-ivory">
              <div className="absolute right-4 top-4 flex gap-2">
                <Badge tone="badge-soft"><Box size={13} /> 3D</Badge>
              </div>
              <div className="absolute right-4 top-14">
                <Building2 size={26} className="opacity-90" />
              </div>
              <div className="relative">
                <h2 className="font-serif text-xl">{development.name}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs opacity-80">
                  <MapPin size={12} /> {development.city}, {development.neighborhood}
                </p>
              </div>
              <ArrowUpRight size={22} className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 transition group-hover:opacity-100" />
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4">
              <p className="line-clamp-2 text-sm leading-relaxed text-stone">{development.tagline ?? development.neighborhood}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 text-xs">
                <Badge tone="badge-bronze">{development.unit_count} jedinica</Badge>
                <Badge tone="badge-soft">{development.available_units} dostupno</Badge>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}