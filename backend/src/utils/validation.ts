import { BadRequestError } from '../errors/AppError';

const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?)?$/i;

export function requireNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${fieldName} is required`);
  }
  return value.trim();
}

export function requireWholeNumber(
  value: unknown,
  fieldName: string,
  min = 0
): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    throw new BadRequestError(
      `${fieldName} must be a whole number of at least ${min}`
    );
  }
  return value;
}

export function requireNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number`);
  }
  return value;
}

/**
 * Validates an ISO-8601 date/time string, rejects calendar rollovers (e.g. Feb 30),
 * treats timezone-less strings deterministically as UTC, and normalizes offsets to UTC ISO-8601.
 */
export function requireIsoDateTime(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${fieldName} is required`);
  }

  const trimmed = value.trim();
  const match = ISO_DATETIME_REGEX.exec(trimmed);
  if (!match) {
    throw new BadRequestError(`${fieldName} must be a valid ISO-8601 date and time`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  const tz = match[8];

  const utcCalendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCalendarCheck.getUTCFullYear() !== year ||
    utcCalendarCheck.getUTCMonth() !== month - 1 ||
    utcCalendarCheck.getUTCDate() !== day
  ) {
    throw new BadRequestError(`${fieldName} must be a valid calendar date`);
  }

  if (hour > 23 || minute > 59 || second > 59) {
    throw new BadRequestError(`${fieldName} must be a valid time`);
  }

  if (tz && tz.toUpperCase() !== 'Z') {
    const [offsetH, offsetM] = tz.slice(1).split(':').map(Number);
    if (offsetH > 23 || offsetM > 59) {
      throw new BadRequestError(`${fieldName} has an invalid timezone offset`);
    }
  }

  let normalizedInput: string;
  if (match[4] === undefined) {
    normalizedInput = `${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`;
  } else {
    const withT = trimmed.replace(' ', 'T');
    normalizedInput = tz ? withT : `${withT}Z`;
  }

  const parsed = new Date(normalizedInput);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`${fieldName} must be a valid date and time`);
  }
  return parsed.toISOString();
}
