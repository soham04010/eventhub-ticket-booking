import { BadRequestError } from '../errors/AppError';
import {
  EventSortField,
  PERFORMER_ROLES,
  PerformerRole,
  SortOrder,
} from '../types';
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

const ALLOWED_PERFORMER_ROLES: ReadonlySet<string> = new Set(PERFORMER_ROLES);
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_ADDRESS_LENGTH = 500;
const MAX_PERFORMER_NAME_LENGTH = 100;
const MAX_PERFORMERS_PER_EVENT = 20;

export interface PerformerInputDto {
  name: string;
  role: PerformerRole;
  displayOrder: number;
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
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  performers: PerformerInputDto[];
}

export type UpdateEventDto = Partial<CreateEventDto> & {
  markAsDiscount?: boolean;
};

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
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BadRequestError('Description must be text', 'VALIDATION_ERROR', {
      field: 'description',
    });
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    throw new BadRequestError(
      `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
      'VALIDATION_ERROR',
      { field: 'description' }
    );
  }
  return trimmed;
}

export function normalizeAddress(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BadRequestError('Address must be text', 'VALIDATION_ERROR', {
      field: 'address',
    });
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_ADDRESS_LENGTH) {
    throw new BadRequestError(
      `Address must be at most ${MAX_ADDRESS_LENGTH} characters`,
      'VALIDATION_ERROR',
      { field: 'address' }
    );
  }
  return trimmed;
}

export function parseCoordinateValue(
  raw: unknown,
  field: 'latitude' | 'longitude',
  min: number,
  max: number
): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'boolean') {
    throw new BadRequestError(`${field} must be a valid number`, 'VALIDATION_ERROR', {
      field,
    });
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new BadRequestError(
      `${field} must be a finite number between ${min} and ${max}`,
      'VALIDATION_ERROR',
      { field }
    );
  }
  return num;
}

export function normalizeCoordinates(
  rawLat: unknown,
  rawLng: unknown
): { latitude: number | null; longitude: number | null } {
  const latitude = parseCoordinateValue(rawLat, 'latitude', -90, 90);
  const longitude = parseCoordinateValue(rawLng, 'longitude', -180, 180);

  if ((latitude === null) !== (longitude === null)) {
    throw new BadRequestError(
      'Both latitude and longitude must be provided together or both omitted',
      'VALIDATION_ERROR',
      { field: latitude === null ? 'latitude' : 'longitude' }
    );
  }

  return { latitude, longitude };
}

export function parsePerformersInput(raw: unknown): PerformerInputDto[] {
  if (!Array.isArray(raw)) {
    throw new BadRequestError('Performers must be a list', 'VALIDATION_ERROR', {
      field: 'performers',
    });
  }
  if (raw.length > MAX_PERFORMERS_PER_EVENT) {
    throw new BadRequestError(
      `An event can have at most ${MAX_PERFORMERS_PER_EVENT} performers`,
      'VALIDATION_ERROR',
      { field: 'performers' }
    );
  }

  const seenKeys = new Set<string>();
  const normalized: PerformerInputDto[] = [];

  for (let idx = 0; idx < raw.length; idx++) {
    const item = raw[idx];
    if (!item || typeof item !== 'object') {
      throw new BadRequestError('Each performer entry must be an object', 'VALIDATION_ERROR', {
        field: 'performers',
      });
    }
    const record = item as Record<string, unknown>;
    const name =
      typeof record.name === 'string' ? record.name.trim() : '';
    if (!name) {
      throw new BadRequestError('Performer name is required', 'VALIDATION_ERROR', {
        field: 'performers',
      });
    }
    if (name.length > MAX_PERFORMER_NAME_LENGTH) {
      throw new BadRequestError(
        `Performer name must be at most ${MAX_PERFORMER_NAME_LENGTH} characters`,
        'VALIDATION_ERROR',
        { field: 'performers' }
      );
    }

    const roleRaw =
      typeof record.role === 'string' ? record.role.trim().toLowerCase() : '';
    if (!ALLOWED_PERFORMER_ROLES.has(roleRaw)) {
      throw new BadRequestError(
        `Performer role must be one of: ${PERFORMER_ROLES.join(', ')}`,
        'VALIDATION_ERROR',
        { field: 'performers' }
      );
    }

    const dedupeKey = `${name.toLowerCase()}::${roleRaw}`;
    if (seenKeys.has(dedupeKey)) {
      throw new BadRequestError(
        `Duplicate performer "${name}" with role "${roleRaw}" in event`,
        'VALIDATION_ERROR',
        { field: 'performers' }
      );
    }
    seenKeys.add(dedupeKey);

    normalized.push({
      name,
      role: roleRaw as PerformerRole,
      displayOrder: idx,
    });
  }

  return normalized;
}

export function parseCreateEventInput(
  input: Record<string, unknown>
): CreateEventDto {
  const coords = normalizeCoordinates(input.latitude, input.longitude);

  return {
    eventCode: requireNonEmptyString(input.eventCode, 'Event code'),
    name: requireNonEmptyString(input.name, 'Event name'),
    venue: requireNonEmptyString(input.venue, 'Venue'),
    category: requireNonEmptyString(input.category, 'Category').toLowerCase(),
    dateTime: requireIsoDateTime(input.dateTime, 'Date and time'),
    ticketPrice: requireNonNegativeNumber(input.ticketPrice, 'Ticket price'),
    seatsAvailable: requireWholeNumber(input.seatsAvailable, 'Seats available', 0),
    description: normalizeDescription(input.description),
    address: normalizeAddress(input.address),
    latitude: coords.latitude,
    longitude: coords.longitude,
    performers:
      input.performers !== undefined ? parsePerformersInput(input.performers) : [],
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
  if (input.address !== undefined) {
    dto.address = normalizeAddress(input.address);
  }
  if (input.latitude !== undefined) {
    dto.latitude = parseCoordinateValue(input.latitude, 'latitude', -90, 90);
  }
  if (input.longitude !== undefined) {
    dto.longitude = parseCoordinateValue(input.longitude, 'longitude', -180, 180);
  }
  if (input.performers !== undefined) {
    dto.performers = parsePerformersInput(input.performers);
  }
  if (input.markAsDiscount !== undefined) {
    if (typeof input.markAsDiscount !== 'boolean') {
      throw new BadRequestError(
        'markAsDiscount must be a boolean',
        'VALIDATION_ERROR',
        { field: 'markAsDiscount' }
      );
    }
    dto.markAsDiscount = input.markAsDiscount;
  }

  return dto;
}

export function parseExpectedPrice(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  return requireNonNegativeNumber(raw, 'expectedPrice');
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
