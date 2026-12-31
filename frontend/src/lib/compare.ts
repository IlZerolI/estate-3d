export const COMPARE_KEY = "estate3d_compare";

export function getCompareIds(): number[] {
  try {
    const raw = localStorage.getItem(COMPARE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
}

export function toggleCompareId(id: number): number[] {
  const ids = getCompareIds();
  const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id].slice(0, 4);
  localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
  return next;
}

export function clearCompareIds() {
  localStorage.removeItem(COMPARE_KEY);
}