import { BadRequestError } from '../errors/AppError';
import { EventSortField, SortOrder } from '../types';
import {
  requireIsoDateTime,
  requireNonEmptyString,
  requireNonNegativeNumber,
  requireWholeNumber,
} from '../utils/validation';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_SORT_FIELDS: ReadonlySet<EventSortField> = new Set([
  'dateTime',
  'ticketPrice',
  'name',
  'seatsAvailable',
]);
const MAX_PAGE_LIMIT = 100;

export interface RegisterDto {
  name: string;
  email: string;
  password: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface CreateEventDto {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  description: string | null;
}

export type UpdateEventDto = Partial<CreateEventDto>;

export interface PaginationDto {
  page: number;
  limit: number;
  sortBy: EventSortField;
  sortOrder: SortOrder;
  includePast: boolean;
  hideSoldOut: boolean;
}

export interface SearchEventDto extends PaginationDto {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

export function requireRouteParam(
  value: string | string[] | undefined,
  paramName = 'id'
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.trim()) {
    throw new BadRequestError(`${paramName} parameter is required`);
  }
  return raw.trim();
}

export function parseRegisterInput(input: Record<string, unknown>): RegisterDto {
  const name = requireNonEmptyString(input.name, 'Name');
  const email = requireNonEmptyString(input.email, 'Email').toLowerCase();
  const password = typeof input.password === 'string' ? input.password : '';

  if (!EMAIL_REGEX.test(email)) {
    throw new BadRequestError('A valid email address is required');
  }
  if (password.length < 6) {
    throw new BadRequestError('Password must be at least 6 characters long');
  }

  return { name, email, password };
}

export function parseLoginInput(input: Record<string, unknown>): LoginDto {
  const email =
    typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!email || !password) {
    throw new BadRequestError('Email and password are required');
  }

  return { email, password };
}

export function normalizeDescription(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function parseCreateEventInput(
  input: Record<string, unknown>
): CreateEventDto {
  return {
    eventCode: requireNonEmptyString(input.eventCode, 'Event code'),
    name: requireNonEmptyString(input.name, 'Event name'),
    venue: requireNonEmptyString(input.venue, 'Venue'),
    category: requireNonEmptyString(input.category, 'Category').toLowerCase(),
    dateTime: requireIsoDateTime(input.dateTime, 'Date and time'),
    ticketPrice: requireNonNegativeNumber(input.ticketPrice, 'Ticket price'),
    seatsAvailable: requireWholeNumber(input.seatsAvailable, 'Seats available', 0),
    description: normalizeDescription(input.description),
  };
}

export function parseUpdateEventInput(
  input: Record<string, unknown>
): UpdateEventDto {
  const dto: UpdateEventDto = {};

  if (input.eventCode !== undefined) {
    dto.eventCode = requireNonEmptyString(input.eventCode, 'Event code');
  }
  if (input.name !== undefined) {
    dto.name = requireNonEmptyString(input.name, 'Event name');
  }
  if (input.venue !== undefined) {
    dto.venue = requireNonEmptyString(input.venue, 'Venue');
  }
  if (input.category !== undefined) {
    dto.category = requireNonEmptyString(input.category, 'Category').toLowerCase();
  }
  if (input.dateTime !== undefined) {
    dto.dateTime = requireIsoDateTime(input.dateTime, 'Date and time');
  }
  if (input.ticketPrice !== undefined) {
    dto.ticketPrice = requireNonNegativeNumber(input.ticketPrice, 'Ticket price');
  }
  if (input.seatsAvailable !== undefined) {
    dto.seatsAvailable = requireWholeNumber(
      input.seatsAvailable,
      'Seats available',
      0
    );
  }
  if (input.description !== undefined) {
    dto.description = normalizeDescription(input.description);
  }

  return dto;
}

function parsePositiveIntQuery(
  raw: string | undefined,
  fieldName: string,
  defaultValue: number,
  maxValue?: number
): number {
  if (raw === undefined || raw === '') return defaultValue;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new BadRequestError(
      `${fieldName} must be a positive whole number`,
      'VALIDATION_ERROR',
      { field: fieldName }
    );
  }
  const parsed = Number(trimmed);
  if (parsed < 1 || (maxValue !== undefined && parsed > maxValue)) {
    throw new BadRequestError(
      maxValue !== undefined
        ? `${fieldName} must be between 1 and ${maxValue}`
        : `${fieldName} must be at least 1`,
      'VALIDATION_ERROR',
      { field: fieldName }
    );
  }
  return parsed;
}

function parseOptionalPriceQuery(
  raw: string | undefined,
  fieldName: string
): number | undefined {
  if (raw === undefined || raw === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number`);
  }
  return parsed;
}

function parseDateBoundQuery(raw: string, bound: 'start' | 'end'): string {
  const dateOnlyMatch = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const normalized = dateOnlyMatch
    ? `${raw}${bound === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z'}`
    : raw;
  return requireIsoDateTime(normalized, `${bound}Date`);
}

export function parseEventListQuery(
  query: Record<string, string | undefined>
): PaginationDto {
  const page = parsePositiveIntQuery(query.page, 'page', 1);
  const limit = parsePositiveIntQuery(query.limit, 'limit', 20, MAX_PAGE_LIMIT);

  const rawSortBy = query.sortBy?.trim() || 'dateTime';
  if (!ALLOWED_SORT_FIELDS.has(rawSortBy as EventSortField)) {
    throw new BadRequestError(
      `sortBy must be one of: ${Array.from(ALLOWED_SORT_FIELDS).join(', ')}`,
      'VALIDATION_ERROR',
      { field: 'sortBy' }
    );
  }

  const rawSortOrder = (query.sortOrder?.trim() || 'asc').toLowerCase();
  if (rawSortOrder !== 'asc' && rawSortOrder !== 'desc') {
    throw new BadRequestError(
      'sortOrder must be either "asc" or "desc"',
      'VALIDATION_ERROR',
      { field: 'sortOrder' }
    );
  }

  return {
    page,
    limit,
    sortBy: rawSortBy as EventSortField,
    sortOrder: rawSortOrder as SortOrder,
    includePast: query.includePast === 'true',
    hideSoldOut: query.hideSoldOut === 'true',
  };
}

export function parseEventSearchQuery(
  query: Record<string, string | undefined>
): SearchEventDto {
  const base = parseEventListQuery(query);
  const result: SearchEventDto = { ...base };

  if (query.name?.trim()) result.name = query.name.trim();
  if (query.venue?.trim()) result.venue = query.venue.trim();
  if (query.category?.trim()) result.category = query.category.trim();

  if (query.startDate?.trim()) {
    result.startDate = parseDateBoundQuery(query.startDate.trim(), 'start');
  }
  if (query.endDate?.trim()) {
    result.endDate = parseDateBoundQuery(query.endDate.trim(), 'end');
  }

  const minPrice = parseOptionalPriceQuery(query.minPrice, 'minPrice');
  if (minPrice !== undefined) result.minPrice = minPrice;

  const maxPrice = parseOptionalPriceQuery(query.maxPrice, 'maxPrice');
  if (maxPrice !== undefined) result.maxPrice = maxPrice;

  return result;
}

export function parseTicketCount(tickets: unknown): number {
  return requireWholeNumber(tickets, 'Tickets', 1);
}

export function parseSeatAddition(seats: unknown): number {
  return requireWholeNumber(seats, 'Seats', 1);
}
