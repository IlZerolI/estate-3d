export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function formatBAM(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("bs-BA", {
    style: "currency",
    currency: "BAM",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatEUR(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  return new Intl.NumberFormat("bs-BA", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("bs-BA", { maximumFractionDigits: digits }).format(value);
}

export function formatDate(value: string | number | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("bs-BA", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

export function formatDateTime(value: string | number | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("bs-BA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTimeShort(value: string | number | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("bs-BA", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function pricePerM2(price: number, area: number | null) {
  if (!area || area <= 0) return null;
  return Math.round(price / area);
}

export function statusLabel(status: string) {
  return (
    {
      active: "Aktivan",
      reserved: "Rezervisan",
      unavailable: "Nedostupan",
      pending: "Na pregledu",
      archived: "Arhiviran",
      draft: "Nacrt",
      open: "Otvorena",
      reviewing: "U pregledu",
      resolved: "Riješeno",
      dismissed: "Odbijen",
      new: "Novi",
      responded: "Odgovoren",
      closed: "Zatvoren",
      spam: "Spam",
      pending_appointment: "Čeka",
      confirmed: "Potvrdjen",
      declined: "Odbijen",
      completed: "Završen",
      cancelled: "Poništen",
    }[status] ?? status
  );
}

export function statusTone(status: string) {
  if (["active", "confirmed", "resolved"].includes(status)) return "badge-success";
  if (["pending", "reviewing", "new", "responded"].includes(status)) return "badge-bronze";
  if (["archived", "declined", "cancelled", "dismissed", "spam"].includes(status)) return "badge-soft";
  return "badge-charcoal";
}

export function propertyTypeLabel(type: string) {
  return (
    {
      apartment: "Stan",
      house: "Kuća",
      villa: "Vila",
      land: "Zemlja",
      commercial: "Komercijalno",
      new_development: "Novi razvoj",
      luxury: "Luxury",
    }[type] ?? type
  );
}

export function heatingLabel(heating: string) {
  return (
    {
      district: "Distribucija",
      gas: "Plin",
      electric: "Elektrika",
      oil: "Olje",
      heat_pump: "Toplinska pumpa",
      wood: "Drvo",
      other: "Drugo",
    }[heating] ?? heating
  );
}

export function roomTypeLabel(type: string) {
  return (
    {
      living: "Dnevna soba",
      kitchen: "Kuhinja",
      bedroom: "Spavaća soba",
      bathroom: "Kupatilo",
      hallway: "Hodnik",
      balcony: "Balkon",
      other: "Ostalo",
    }[type] ?? type
  );
}

export function transactionLabel(type: string) {
  return type === "rent" ? "Najam" : "Prodaja";
}

export function validateBhPhone(value: string): string | null {
  if (!value) return null;
  const digits = value.replace(/[^\d+]/g, "");
  let national = digits;
  if (national.startsWith("00387")) national = national.slice(5);
  else if (national.startsWith("+387")) national = national.slice(4);
  else if (national.startsWith("387")) national = national.slice(3);
  else if (national.startsWith("0")) national = national.slice(1);
  if (!/^\d{9}$/.test(national)) return "Unesite validan bosansko-hercegovački telefon (9 cifri)." 
  return null;
}