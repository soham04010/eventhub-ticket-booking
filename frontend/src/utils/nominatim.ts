export interface GeocodingResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  display_name?: string;
}

/**
 * Queries OpenStreetMap Nominatim strictly on explicit user trigger.
 * Respects Nominatim usage policy (no keystroke autocomplete, single result query).
 */
export async function searchNominatimAddress(
  query: string,
  fetchFn: typeof fetch = fetch
): Promise<GeocodingResult | null> {
  const trimmed = query.trim();
  if (!trimmed) {
    return null;
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(trimmed)}`;
  const response = await fetchFn(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Address lookup failed (status ${response.status}).`);
  }

  const results = (await response.json()) as NominatimItem[];
  if (!Array.isArray(results) || results.length === 0) {
    return null;
  }

  const first = results[0];
  const latitude = Number(first.lat);
  const longitude = Number(first.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    displayName: first.display_name || trimmed,
  };
}
