import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express } from 'express';
import { errorHandler } from './middleware/error.middleware';

export interface AppOptions {
  db: Database.Database;
  jwtSecret: string;
  corsOrigin?: string;
}

/**
 * Builds and configures the Express application with injected database and configuration.
 */
export function createApp(options: AppOptions): Express {
  const app = express();

  app.use(
    cors({
      origin: options.corsOrigin || '*',
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(errorHandler);

  return app;
}
