import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express } from 'express';
import { AuthController } from './controllers/auth.controller';
import { createAuthMiddleware } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { UserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { AuthService } from './services/auth.service';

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

  const authenticate = createAuthMiddleware(options.jwtSecret);
  const userRepo = new UserRepository(options.db);
  const authService = new AuthService(userRepo, options.jwtSecret);
  const authController = new AuthController(authService);

  app.use('/api/auth', createAuthRouter(authController, authenticate));

  app.use(errorHandler);

  return app;
}
