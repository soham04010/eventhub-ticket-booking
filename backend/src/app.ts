import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { ContainerOptions, createContainer } from './container';
import { ForbiddenError } from './errors/AppError';
import { requireAdmin } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { generateOpenApiSpec } from './openapi/spec';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { createTicketRouter } from './routes/ticket.routes';
import { Clock } from './types';

export interface AppOptions extends Omit<ContainerOptions, 'db'> {
  db: Database.Database;
  jwtSecret: string;
  corsOrigin?: string;
  clock?: Clock;
  authRateLimitWindowMs?: number;
  authRateLimitMax?: number;
  ticketRateLimitWindowMs?: number;
  ticketRateLimitMax?: number;
}

function parseAllowedOrigins(corsOrigin?: string): Set<string> {
  const raw = corsOrigin ?? 'http://localhost:5173';
  return new Set(
    raw
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
}

/**
 * Builds and configures the Express application with injected dependencies, security middlewares, and routes.
 */
export function createApp(options: AppOptions): Express {
  const app = express();
  // Trust one reverse-proxy hop (Render/Railway/Nginx) so X-Forwarded-For works safely with rate limiting
  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = parseAllowedOrigins(options.corsOrigin);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('Origin not allowed by CORS', 'CORS_FORBIDDEN'));
      },
    })
  );

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    try {
      options.db.prepare('SELECT 1 AS ok').get();
      res.status(200).json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'error', database: 'unreachable' });
    }
  });

  const {
    authenticate,
    authController,
    eventController,
    bookingController,
  } = createContainer(options);

  const authRateLimiter = rateLimit({
    windowMs: options.authRateLimitWindowMs ?? 15 * 60 * 1000,
    limit: options.authRateLimitMax ?? 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many authentication requests, please try again later',
          details: null,
        },
      });
    },
  });

  const ticketRateLimiter = rateLimit({
    windowMs: options.ticketRateLimitWindowMs ?? 60 * 1000,
    limit: options.ticketRateLimitMax ?? 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many ticket verification requests, please try again later',
          details: null,
        },
      });
    },
  });

  app.use(
    '/api/auth',
    authRateLimiter,
    createAuthRouter(authController, authenticate, requireAdmin)
  );
  app.use(
    '/api/events',
    createEventRouter(eventController, bookingController, authenticate, requireAdmin)
  );
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));
  app.use(
    '/api/tickets',
    ticketRateLimiter,
    createTicketRouter(bookingController, authenticate, requireAdmin)
  );

  app.get('/api/docs.json', (_req, res) => {
    res.status(200).json(generateOpenApiSpec(app));
  });
  app.use(
    '/api/docs',
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve
  );
  app.get('/api/docs', swaggerUi.setup(undefined, { swaggerUrl: '/api/docs.json' }));

  app.use(errorHandler);

  return app;
}
