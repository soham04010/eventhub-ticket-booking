import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import { ITokenService } from '../ports';
import { JwtTokenService } from '../services/securityProviders';
import { AuthPayload } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

/**
 * Verifies the Bearer JWT via ITokenService and attaches the decoded payload to req.user.
 */
export function createAuthMiddleware(tokenServiceOrSecret: ITokenService | string) {
  const tokenService =
    typeof tokenServiceOrSecret === 'string'
      ? new JwtTokenService(tokenServiceOrSecret)
      : tokenServiceOrSecret;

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
      req.user = tokenService.verify(token);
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
