export type ErrorDetails = Record<string, unknown> | null;

/**
 * Base application error carrying HTTP status, machine-readable code, and optional details.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ErrorDetails;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details: ErrorDetails = null
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(
    message: string,
    code = 'VALIDATION_ERROR',
    details: ErrorDetails = null
  ) {
    super(message, 400, code, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = 'Authentication required',
    code = 'UNAUTHORIZED',
    details: ErrorDetails = null
  ) {
    super(message, 401, code, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'You do not have permission to perform this action',
    code = 'FORBIDDEN',
    details: ErrorDetails = null
  ) {
    super(message, 403, code, details);
  }
}

export class NotFoundError extends AppError {
  constructor(
    message = 'Resource not found',
    code = 'NOT_FOUND',
    details: ErrorDetails = null
  ) {
    super(message, 404, code, details);
  }
}

export class ConflictError extends AppError {
  constructor(
    message: string,
    code = 'CONFLICT',
    details: ErrorDetails = null
  ) {
    super(message, 409, code, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message: string,
    code = 'RATE_LIMIT_EXCEEDED',
    details: ErrorDetails = null
  ) {
    super(message, 429, code, details);
  }
}
