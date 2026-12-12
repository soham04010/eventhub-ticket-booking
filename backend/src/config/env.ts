import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export interface EnvConfig {
  port: number;
  jwtSecret: string;
  databasePath: string;
  corsOrigin: string;
  authRateLimitWindowMs: number;
  authRateLimitMax: number;
  maxLoginAttempts: number;
  loginLockoutMs: number;
  adminName: string;
  adminEmail?: string;
  adminPassword?: string;
}

export function getEnvConfig(): EnvConfig {
  const isProd = process.env.NODE_ENV === 'production';
  const envJwtSecret = process.env.JWT_SECRET?.trim();

  if (isProd && !envJwtSecret) {
    throw new Error('JWT_SECRET environment variable is required in production');
  }

  return {
    port: Number(process.env.PORT) || 4000,
    jwtSecret: envJwtSecret || 'dev-secret-change-in-production',
    databasePath:
      process.env.DB_PATH?.trim() ||
      process.env.DATABASE_PATH?.trim() ||
      path.resolve(process.cwd(), 'data', 'event_booking.db'),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    authRateLimitWindowMs:
      Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 100,
    maxLoginAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS) || 5,
    loginLockoutMs: Number(process.env.LOGIN_LOCKOUT_MS) || 15 * 60 * 1000,
    adminName: process.env.ADMIN_NAME?.trim() || 'Platform Admin',
    adminEmail: process.env.ADMIN_EMAIL?.trim() || undefined,
    adminPassword: process.env.ADMIN_PASSWORD || undefined,
  };
}
