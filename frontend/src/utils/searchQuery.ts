import { EventSearchParams } from '../api/client';
import { EventSortField, SortOrder } from '../types';

const STRING_KEYS: Array<
  'name' | 'venue' | 'category' | 'startDate' | 'endDate' | 'minPrice' | 'maxPrice'
> = ['name', 'venue', 'category', 'startDate', 'endDate', 'minPrice', 'maxPrice'];

const SORT_FIELDS = new Set<EventSortField>([
  'dateTime',
  'ticketPrice',
  'name',
  'seatsAvailable',
]);

export function parseCategories(categoryParam?: string): string[] {
  if (!categoryParam) return [];
  return categoryParam
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

export function buildSearchQueryString(params: EventSearchParams): string {
  const query = new URLSearchParams();
  for (const key of STRING_KEYS) {
    const raw = params[key];
    if (typeof raw === 'string' && raw.trim() !== '') {
      query.set(key, raw.trim());
    }
  }

  if (params.hideSoldOut) {
    query.set('hideSoldOut', 'true');
  }
  if (params.sortBy) {
    query.set('sortBy', params.sortBy);
  }
  if (params.sortOrder) {
    query.set('sortOrder', params.sortOrder);
  }
  if (params.page && params.page > 1) {
    query.set('page', String(params.page));
  }
  if (params.limit) {
    query.set('limit', String(params.limit));
  }

  return query.toString();
}

export function parseSearchQueryString(search: string): EventSearchParams {
  const query = new URLSearchParams(search);
  const parsed: EventSearchParams = {};

  for (const key of STRING_KEYS) {
    const val = query.get(key);
    if (val && val.trim() !== '') {
      parsed[key] = val.trim();
    }
  }

  if (query.get('hideSoldOut') === 'true') {
    parsed.hideSoldOut = true;
  }

  const sortBy = query.get('sortBy');
  if (sortBy && SORT_FIELDS.has(sortBy as EventSortField)) {
    parsed.sortBy = sortBy as EventSortField;
  }

  const sortOrder = query.get('sortOrder');
  if (sortOrder === 'asc' || sortOrder === 'desc') {
    parsed.sortOrder = sortOrder as SortOrder;
  }

  const rawPage = query.get('page');
  if (rawPage && /^\d+$/.test(rawPage) && Number(rawPage) >= 1) {
    parsed.page = Number(rawPage);
  }

  const rawLimit = query.get('limit');
  if (rawLimit && /^\d+$/.test(rawLimit) && Number(rawLimit) >= 1) {
    parsed.limit = Number(rawLimit);
  }

  return parsed;
}

export function hasSearchFilters(params: EventSearchParams): boolean {
  const hasString = STRING_KEYS.some((key) => {
    const val = params[key];
    return typeof val === 'string' && val.trim() !== '';
  });
  return Boolean(
    hasString ||
      params.hideSoldOut ||
      params.sortBy ||
      params.sortOrder ||
      (params.page && params.page > 1)
  );
}

export interface FilterChip {
  id: string;
  label: string;
  ariaLabel: string;
  remove: (current: EventSearchParams) => EventSearchParams;
}

export function getActiveFilterChips(params: EventSearchParams): FilterChip[] {
  const chips: FilterChip[] = [];

  if (params.name?.trim()) {
    chips.push({
      id: 'name',
      label: `Search: ${params.name.trim()}`,
      ariaLabel: 'Remove search filter',
      remove: ({ name: _name, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  for (const cat of parseCategories(params.category)) {
    chips.push({
      id: `category-${cat}`,
      label: `Category: ${cat}`,
      ariaLabel: `Remove ${cat} filter`,
      remove: (current) => {
        const remaining = parseCategories(current.category).filter((c) => c !== cat);
        const next = { ...current, page: 1 };
        if (remaining.length > 0) {
          next.category = remaining.join(',');
        } else {
          delete next.category;
        }
        return next;
      },
    });
  }

  if (params.venue?.trim()) {
    chips.push({
      id: 'venue',
      label: `Venue: ${params.venue.trim()}`,
      ariaLabel: 'Remove venue filter',
      remove: ({ venue: _venue, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  if (params.startDate?.trim()) {
    chips.push({
      id: 'startDate',
      label: `From: ${params.startDate.trim()}`,
      ariaLabel: 'Remove start date filter',
      remove: ({ startDate: _startDate, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  if (params.endDate?.trim()) {
    chips.push({
      id: 'endDate',
      label: `To: ${params.endDate.trim()}`,
      ariaLabel: 'Remove end date filter',
      remove: ({ endDate: _endDate, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  if (params.minPrice?.trim()) {
    chips.push({
      id: 'minPrice',
      label: `Min: ₹${params.minPrice.trim()}`,
      ariaLabel: 'Remove min price filter',
      remove: ({ minPrice: _minPrice, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  if (params.maxPrice?.trim()) {
    chips.push({
      id: 'maxPrice',
      label: `Max: ₹${params.maxPrice.trim()}`,
      ariaLabel: 'Remove max price filter',
      remove: ({ maxPrice: _maxPrice, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  if (params.hideSoldOut) {
    chips.push({
      id: 'hideSoldOut',
      label: 'Hide sold out',
      ariaLabel: 'Remove hide sold out filter',
      remove: ({ hideSoldOut: _hideSoldOut, ...rest }) => ({ ...rest, page: 1 }),
    });
  }

  return chips;
}
