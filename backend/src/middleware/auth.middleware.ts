import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import { AuthPayload } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

/**
 * Verifies the Bearer JWT from the Authorization header and attaches the decoded payload to req.user.
 */
export function createAuthMiddleware(jwtSecret: string) {
  return function authenticate(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or malformed authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Missing authentication token'));
      return;
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as AuthPayload;
      req.user = decoded;
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired authentication token'));
    }
  };
}

/**
 * Restricts route access to users with the ADMIN role.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('Admin privileges are required', 'ADMIN_REQUIRED'));
    return;
  }

  next();
}
