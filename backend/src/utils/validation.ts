import { BadRequestError } from '../errors/AppError';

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

export function requireIsoDateTime(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${fieldName} is required`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`${fieldName} must be a valid date and time`);
  }
  return parsed.toISOString();
}
