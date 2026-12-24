export interface RegionItem {
  id: string;
  name: string;
}

const API_BASE = "https://www.emsifa.com/api-wilayah-indonesia/v2";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CACHE_PREFIX = "suratku-region-v2:";

const memoryCache = new Map<string, { expires: number; data: RegionItem[] }>();

function readCache(key: string): RegionItem[] | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && mem.expires > now) return mem.data;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expires?: unknown; data?: unknown };
    if (
      typeof parsed.expires === "number" &&
      parsed.expires > now &&
      Array.isArray(parsed.data)
    ) {
      const items = parsed.data.filter(
        (item): item is RegionItem =>
          !!item &&
          typeof item === "object" &&
          typeof (item as RegionItem).id === "string" &&
          typeof (item as RegionItem).name === "string",
      );
      memoryCache.set(key, { expires: parsed.expires, data: items });
      return items;
    }
    window.localStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return null;
}

function writeCache(key: string, data: RegionItem[]) {
  const entry = { expires: Date.now() + CACHE_TTL_MS, data };
  memoryCache.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function extractRegionList(json: unknown): RegionItem[] {
  const rawList = Array.isArray(json)
    ? json
    : json && typeof json === "object" && Array.isArray((json as { data?: unknown }).data)
      ? (json as { data: unknown[] }).data
      : null;
  if (!rawList) throw new Error("Format respons wilayah tidak dikenali.");
  return rawList
    .filter(
      (item): item is { id: string | number; name: string } =>
        !!item &&
        typeof item === "object" &&
        ("id" in item) &&
        ("name" in item) &&
        typeof (item as { name: unknown }).name === "string",
    )
    .map((item) => ({ id: String(item.id), name: item.name.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

async function fetchRegions(cacheKey: string, url: string): Promise<RegionItem[]> {
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Gagal memuat data wilayah (${res.status}).`);
    const json: unknown = await res.json();
    const list = extractRegionList(json);
    writeCache(cacheKey, list);
    return list;
  } finally {
    clearTimeout(timeout);
  }
}

export function getProvinces(): Promise<RegionItem[]> {
  return fetchRegions("provinces", `${API_BASE}/provinces.json`);
}

export function getRegencies(provinceId: string): Promise<RegionItem[]> {
  const cleanId = provinceId.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!cleanId) return Promise.resolve([]);
  return fetchRegions(
    `regencies:${cleanId}`,
    `${API_BASE}/regencies/${encodeURIComponent(cleanId)}.json`,
  );
}

/**
 * Formats Indonesian region name for clean letter usage.
 * Examples:
 * - "KOTA PONTIANAK" -> "Pontianak"
 * - "Kota Administrasi Jakarta Selatan" -> "Jakarta Selatan"
 * - "KABUPATEN KUBU RAYA" -> "Kubu Raya"
 * - "KAB. BANDUNG BARAT" -> "Bandung Barat"
 */
export function formatCityName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const stripped = trimmed
    .replace(/^(kota\s+administrasi|kabupaten\s+administrasi|kota|kabupaten|kab\.?)\s+/i, "")
    .trim();
  if (!stripped) return trimmed;
  return stripped
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (!word) return "";
      if (/^(dki|diy)$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/** Formats province name nicely in Title Case (keeping DKI/DIY uppercase). */
export function formatProvinceName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (/^(dki|diy)$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/**
 * Composes standard Indonesian birthInfo for `{{birthInfo}}`.
 * Example: formatBirthInfo("Pontianak", "2004-04-29") -> "Pontianak, 29 April 2004"
 */
export function formatBirthInfo(place?: string, isoDate?: string): string {
  const cleanPlace = formatCityName(place ?? "");
  let formattedDate = "";
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const parsed = new Date(isoDate + "T00:00:00");
    if (!Number.isNaN(parsed.getTime())) {
      formattedDate = parsed.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }
  return [cleanPlace, formattedDate].filter(Boolean).join(", ");
}

/** Returns today's date as YYYY-MM-DD in local time. */
export function todayIsoDate(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
