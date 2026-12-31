import { Link, useNavigate } from "react-router-dom";
import { useState, type MouseEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, MapPin, Plus, Check, Box } from "lucide-react";
import { api, type PropertySummary } from "../lib/api";
import { useAuth } from "../lib/auth";
import { getCompareIds, toggleCompareId } from "../lib/compare";
import { useI18n } from "../lib/i18n";
import { formatBAM, formatEUR, pricePerM2, propertyTypeLabel, statusLabel, statusTone, transactionLabel } from "../lib/utils";
import { Badge, Button, Price } from "./ui";

export function PropertyCard({ property }: { property: PropertySummary }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const compareIds = getCompareIds();
  const inCompare = compareIds.includes(property.id);
  const [favoriteState, setFavoriteState] = useState<boolean | null>(null);

  const addFavorite = useMutation({
    mutationFn: (id: number) => api.addFavorite(id),
    onSuccess: () => {
      setFavoriteState(true);
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
  const removeFavorite = useMutation({
    mutationFn: (id: number) => api.removeFavorite(id),
    onSuccess: () => {
      setFavoriteState(false);
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const favorite = favoriteState ?? property.is_favorite;
  const eur = property.price_eur ?? (property.exchange_rate ? property.price * property.exchange_rate : null);
  const perM2 = pricePerM2(property.price, property.area_m2);

  const toggleFavorite = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      navigate("/prijava");
      return;
    }
    if (favorite) removeFavorite.mutate(property.id);
    else addFavorite.mutate(property.id);
  };

  return (
    <article className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-soft">
      <Link to={`/nekretnine/${property.slug}`} className="block relative aspect-[4/3] overflow-hidden bg-cream">
        {property.primary_image_url ? (
          <img src={`${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}${property.primary_image_url}`} alt={property.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-sand text-4xl text-bronze">▦</div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          {property.is_demo && <Badge tone="badge-bronze">{t("common.demo")}</Badge>}
          {property.status !== "active" && <Badge tone={statusTone(property.status)}>{statusLabel(property.status)}</Badge>}
        </div>
        {property.verified && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded bg-charcoal/90 px-2.5 py-1 text-[11px] font-semibold text-ivory">
            ✓ {t("common.verified")}
          </span>
        )}
        <button
          onClick={toggleFavorite}
          className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-ivory/95 text-charcoal shadow-soft transition hover:bg-white"
          aria-label={favorite ? t("common.remove") : t("common.favorite")}
        >
          <Heart size={18} fill={favorite ? "currentColor" : "none"} className={favorite ? "text-[#9b4a3f]" : ""} />
        </button>
      </Link>

      <div className="p-5">
        <p className="eyebrow">
          {property.city}, {property.neighborhood}
        </p>
        <Link to={`/nekretnine/${property.slug}`} className="mt-1 block font-serif text-xl leading-tight hover:text-bronze-dark">
          {property.title}
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <Price value={property.price} eur={eur} />
          {property.price_per_m2 && <span className="text-xs text-stone">{formatBAM(property.price_per_m2)}/m²</span>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone">
          <span>{property.area_m2} m²</span>
          <span>{property.bedrooms} {t("common.bedrooms").toLowerCase()}</span>
          <span>{property.bathrooms} {t("common.bathrooms").toLowerCase()}</span>
          <span>{transactionLabel(property.transaction_type)}</span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone">
            <span className="rounded bg-cream px-2 py-1">{propertyTypeLabel(property.property_type)}</span>
            {property.has_3d && (
              <span className="inline-flex items-center gap-1 rounded bg-bronze-soft px-2 py-1 text-bronze-dark">
                <Box size={12} /> 3D
              </span>
            )}
            {perM2 && <span>{formatBAM(perM2)}/m²</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleCompareId(property.id)}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${inCompare ? "bg-bronze text-ivory" : "text-stone hover:bg-cream"}`}
              aria-pressed={inCompare}
            >
              {inCompare ? <Check size={13} /> : <Plus size={13} />} {t("common.compare")}
            </button>
            <Button size="sm" variant="ghost" onClick={() => navigate(`/nekretnine/${property.slug}`)}>
              {t("common.viewProperty")}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}