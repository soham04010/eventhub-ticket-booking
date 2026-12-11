import { UnauthorizedError } from '../errors/AppError';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AuthPayload } from '../types';

export function requireAuthenticatedUser(req: AuthenticatedRequest): AuthPayload {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.user;
}

export function toBodyRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}
