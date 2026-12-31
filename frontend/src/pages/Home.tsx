import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Camera,
  Globe2,
  KeyRound,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TreeDeciduous,
  UserRound,
} from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatNumber } from "../lib/utils";
import { MapView } from "../components/MapView";
import { PropertyCard } from "../components/PropertyCard";
import { Badge, Button, EmptyState, SectionHeading, Skeleton } from "../components/ui";

const IMAGES = {
  hero: `${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}/media/images/house1.jpg`,
};

export default function Home() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [transaction, setTransaction] = useState<"sale" | "rent">("sale");
  const [city, setCity] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const cities = useQuery({ queryKey: ["cities"], queryFn: api.cities });
  const featured = useQuery({ queryKey: ["properties", "featured"], queryFn: () => api.properties({ property_types: ["apartment"], verified: true, page_size: 6 }) });
  const latest = useQuery({ queryKey: ["properties", "latest"], queryFn: () => api.properties({ sort: "newest", page_size: 8 }) });
  const luxury = useQuery({ queryKey: ["properties", "luxury"], queryFn: () => api.properties({ min_price: 600000, page_size: 4 }) });
  const developments = useQuery({ queryKey: ["properties", "developments"], queryFn: () => api.properties({ property_types: ["new_development"], page_size: 4 }) });
  const mapProperties = useQuery({
    queryKey: ["properties", "map-preview"],
    queryFn: () => api.properties({ page_size: 24, with_coordinates: true }),
  });

  const search = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    params.set("transaction_types", transaction);
    if (city) params.set("city", city);
    if (propertyType) params.set("property_types", propertyType);
    if (maxPrice) params.set("max_price", maxPrice);
    navigate(`/katalog?${params.toString()}`);
  };

  const goToCatalog = (params: Record<string, string | number | boolean>) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== "" && value !== undefined && value !== null) searchParams.set(key, String(value));
    });
    navigate(`/katalog?${searchParams.toString()}`);
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-charcoal text-ivory">
        <img src={IMAGES.hero} alt="Arhitektonski pano" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal/95 via-charcoal/75 to-charcoal/30" />
        <div className="container-x relative py-24 md:py-32">
          <div className="max-w-3xl">
            <p className="eyebrow text-bronze-soft">Bosnia &amp; Herzegovina · od 2020.</p>
            <h1 className="mt-4 text-4xl leading-[1.08] md:text-6xl">
              Stan koji osjekа pogled — prošlifite ga pre nego što ga zaključite.
            </h1>
            <p className="mt-5 max-w-2xl text-base text-ivory/75 md:text-lg">{t("home.heroText")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button onClick={() => document.getElementById("search")?.scrollIntoView({ behavior: "smooth" })} className="!bg-ivory !text-charcoal hover:!bg-bronze-soft">
                <Search size={17} /> {t("common.search")}
              </Button>
              <Link to="/katalog" className="btn btn-outline-light">{t("nav.catalogue")} <ArrowRight size={16} /></Link>
            </div>
          </div>
        </div>
      </section>

      <section id="search" className="container-x -mt-10 relative z-10">
        <form onSubmit={search} className="card grid gap-4 p-5 shadow-soft md:grid-cols-2 md:p-6">
          <div className="flex rounded border border-line bg-cream p-1 md:col-span-2">
            {(["sale", "rent"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTransaction(option)}
                className={`flex-1 rounded px-4 py-3 text-sm font-semibold transition ${transaction === option ? "bg-charcoal text-ivory" : "text-stone hover:bg-ivory"}`}
              >
                {option === "sale" ? t("common.sale") : t("common.rent")}
              </button>
            ))}
          </div>
          <label className="field">
            <span>{t("common.city")}</span>
            <select className="select" value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">{t("search.anyCity")}</option>
              {cities.data?.map((item) => (
                <option key={item.city} value={item.city}>
                  {item.city} ({item.property_count})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("common.type")}</span>
            <select className="select" value={propertyType} onChange={(event) => setPropertyType(event.target.value)}>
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
            <span>{t("search.maxPrice")} (BAM)</span>
            <input className="input" inputMode="numeric" placeholder="600000" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
          </label>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              <Search size={17} /> {t("common.search")}
            </Button>
          </div>
        </form>
      </section>

      <section className="container-x py-16 md:py-20">
        <SectionHeading
          eyebrow="Curated"
          title={t("home.featured")}
          text="Pažljivo odabrane stanove i kroz 3D prikaz, s fokusom na prostor, svjetlo i život u gradu."
          action={
            <Link to="/katalog?verified=true" className="btn btn-ghost btn-sm">
              {t("common.viewProperty")} <ArrowRight size={15} />
            </Link>
          }
        />
        {featured.isLoading ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card p-4">
                <Skeleton className="aspect-[4/3] w-full" />
                <Skeleton className="mt-4 h-4 w-2/3" />
                <Skeleton className="mt-3 h-6 w-1/2" />
              </div>
            ))}
          </div>
        ) : featured.data?.items.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {featured.data.items.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <EmptyState title={t("common.noResults")} />
        )}
      </section>

      <section className="bg-cream/60 py-16 md:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Novo</p>
            <h2 className="mt-2 text-3xl md:text-4xl">{t("home.new")}</h2>
            <p className="mt-3 text-stone">Najnovije oglase dodajemo svaki dan. Filtrirajte po tipu, cijeni i svojstvima kako biste našli ono što odgovara.</p>
            <div className="mt-6">
              <Link to="/katalog?sort=newest" className="btn btn-ghost btn-sm">{t("common.viewProperty")} <ArrowRight size={15} /></Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {latest.data?.items.slice(0, 4).map((property) => (
              <Link key={property.id} to={`/nekretnine/${property.slug}`} className="group overflow-hidden rounded-md border border-line bg-white/70">
                <img src={`${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}${property.primary_image_url ?? ""}`} alt="" className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-bronze-dark">{property.city}</p>
                  <p className="mt-1 line-clamp-2 font-serif text-lg leading-tight">{property.title}</p>
                  <p className="mt-2 text-sm font-semibold">{formatNumber(property.price)} BAM</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container-x py-16 md:py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Kolekcija</p>
            <h2 className="mt-2 text-3xl md:text-4xl">{t("home.luxury")}</h2>
            <p className="mt-3 text-stone">Rarenja stanova i vilа sa privatnom terasom, pogledom na grad i premium uslugom.</p>
            <div className="mt-6">
              <Link to="/katalog?min_price=600000" className="btn btn-ghost btn-sm">{t("common.viewProperty")} <ArrowRight size={15} /></Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {luxury.data?.items.slice(0, 4).map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-charcoal py-16 text-ivory md:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-bronze-soft">Razvoji</p>
            <h2 className="mt-2 text-3xl md:text-4xl">{t("home.developments")}</h2>
            <p className="mt-3 text-ivory/70">Novostambeni projekti sa planom, 3D pregledom i jasnim terminima dostupnosti.</p>
            <div className="mt-6">
              <Link to="/katalog?property_types=new_development" className="btn btn-light btn-sm">{t("common.viewProperty")} <ArrowRight size={15} /></Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {developments.data?.items.slice(0, 4).map((property) => (
              <div key={property.id} className="border border-ivory/20 p-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-bronze-soft">{property.city}</p>
                <p className="mt-2 font-serif text-xl leading-tight">{property.title}</p>
                <p className="mt-2 text-sm text-ivory/65">{property.area_m2} m² · {property.bedrooms} sobe</p>
                <p className="mt-3 text-lg font-semibold">{formatNumber(property.price)} BAM</p>
              </div>
            ))}
            {!developments.data?.items.length && (
              <div className="border border-dashed border-ivory/30 p-6 text-sm text-ivory/60">
                Novi razvoji su trenutno u preduvjetu; javite se za popis u pripremi.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-x py-16 md:py-20">
        <SectionHeading
          eyebrow="Lokacije"
          title={t("home.locations")}
          text="Od gradskog centra do prema moreu i planinama — istražite po gradu i naselju."
          action={<Link to="/katalog" className="btn btn-ghost btn-sm">{t("nav.catalogue")} <ArrowRight size={15} /></Link>}
        />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {cities.data?.slice(0, 8).map((item) => (
            <button
              key={item.city}
              onClick={() => goToCatalog({ city: item.city })}
              className="group relative overflow-hidden rounded-md border border-line p-5 text-left transition hover:border-bronze"
            >
              <MapPin size={18} className="text-bronze" />
              <p className="mt-4 font-serif text-xl">{item.city}</p>
              <p className="mt-1 text-xs text-stone">{item.property_count} {t("common.results")}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-bronze-dark opacity-0 transition group-hover:opacity-100">
                {t("nav.catalogue")} <ArrowRight size={13} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="bg-cream/60 py-16 md:py-20">
        <div className="container-x">
          <SectionHeading eyebrow="Mapa" title="Pregledajte oglase po prostoru" text="Stvarne koordinate iz baze, sa grupisanjem markera i detaljnom karticom pri kliku." />
          <MapView properties={mapProperties.data?.items ?? []} height="520px" />
        </div>
      </section>

      <section className="container-x py-16 md:py-20">
        <SectionHeading eyebrow="Zašto" title={t("home.why")} text="Nekretnine nisu samo podaci — to su prostorja u kojem živite. Zato dostavljamo više nivoa informacija." />
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {[
            { icon: Camera, title: "Interaktivan 3D", text: "Ispitajte sobe, pređite kroz plan i promijenite kameru bez instalacije." },
            { icon: ShieldCheck, title: "Verifikovan sadržaj", text: "Oglasi prolaze moderaciju; demonstrativna mjesta su jasno označena." },
            { icon: MapPin, title: "Lokacija i kontekst", text: "Grad, naselje i približne koordinate za odgovoran javni prikaz." },
            { icon: KeyRound, title: "Kontakt u istom toku", text: "Upit ili zahtjev za ogled bez prelaska na druge platforme." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-bronze-soft text-bronze-dark">
                <Icon size={20} />
              </div>
              <h3 className="mt-5 text-xl">{title}</h3>
              <p className="mt-2 text-sm text-stone">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x py-16">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card p-8">
            <UserRound size={28} className="text-bronze" />
            <h2 className="mt-4 text-2xl">{t("home.ctaOwner")}</h2>
            <p className="mt-2 text-stone">Dodajte fotografije, plan, 3D model i upravljajte upitima i ogledima sa jedne tablice.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/registracija?role=owner" className="btn btn-primary btn-sm">{t("common.viewProperty")}</Link>
              <Link to="/prijava" className="btn btn-ghost btn-sm">{t("nav.login")}</Link>
            </div>
          </div>
          <div className="card p-8">
            <Building2 size={28} className="text-bronze" />
            <h2 className="mt-4 text-2xl">{t("home.ctaAgency")}</h2>
            <p className="mt-2 text-stone">Profili agencija, agensi, više oglasa i dodjela upita u skladu s timom.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/registracija?role=agency" className="btn btn-bronze btn-sm">{t("common.viewProperty")}</Link>
              <Link to="/prijava" className="btn btn-ghost btn-sm">{t("nav.login")}</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x pb-8">
        <div className="flex flex-col gap-3 rounded-md border border-bronze-soft bg-bronze-soft/40 p-5 text-sm md:flex-row md:items-center md:justify-between">
          <p className="inline-flex items-center gap-2">
            <Sparkles size={17} className="text-bronze-dark" />
            Demonstracija: ovaj pokus koristi fictivne oglase i podatke za pregled funkcionalnosti.
          </p>
          <Link to="/katalog" className="font-semibold text-bronze-dark hover:underline">{t("nav.catalogue")} <ArrowRight size={14} className="inline" /></Link>
        </div>
      </section>
    </div>
  );
}