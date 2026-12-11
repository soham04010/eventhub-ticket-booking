import { EventSearchParams } from '../api/client';

const SEARCH_KEYS: Array<keyof EventSearchParams> = [
  'name',
  'venue',
  'category',
  'startDate',
  'endDate',
  'minPrice',
  'maxPrice',
];

export function buildSearchQueryString(params: EventSearchParams): string {
  const query = new URLSearchParams();
  for (const key of SEARCH_KEYS) {
    const raw = params[key];
    if (typeof raw === 'string' && raw.trim() !== '') {
      query.set(key, raw.trim());
    }
  }
  return query.toString();
}

export function parseSearchQueryString(search: string): EventSearchParams {
  const query = new URLSearchParams(search);
  const parsed: EventSearchParams = {};

  for (const key of SEARCH_KEYS) {
    const val = query.get(key);
    if (val && val.trim() !== '') {
      parsed[key] = val.trim();
    }
  }

  return parsed;
}

export function hasSearchFilters(params: EventSearchParams): boolean {
  return SEARCH_KEYS.some((key) => {
    const val = params[key];
    return typeof val === 'string' && val.trim() !== '';
  });
}
