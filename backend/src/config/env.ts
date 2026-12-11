import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export interface EnvConfig {
  port: number;
  jwtSecret: string;
  databasePath: string;
  corsOrigin: string;
}

export function getEnvConfig(): EnvConfig {
  return {
    port: Number(process.env.PORT) || 4000,
    jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    databasePath:
      process.env.DATABASE_PATH ||
      path.resolve(process.cwd(), 'data', 'event_booking.db'),
    corsOrigin: process.env.CORS_ORIGIN || '*',
  };
}
