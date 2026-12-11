import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { ForbiddenError } from './errors/AppError';
import { createAuthMiddleware, requireAdmin } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { generateOpenApiSpec } from './openapi/spec';
import { BookingRepository } from './repositories/booking.repository';
import { EventRepository } from './repositories/event.repository';
import { UserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import { LoginThrottle } from './services/loginThrottle';
import {
  BcryptPasswordHasher,
  JwtTokenService,
} from './services/securityProviders';
import { Clock } from './types';

export interface AppOptions {
  db: Database.Database;
  jwtSecret: string;
  corsOrigin?: string;
  clock?: Clock;
  authRateLimitWindowMs?: number;
  authRateLimitMax?: number;
  maxLoginAttempts?: number;
  loginLockoutMs?: number;
}

function parseAllowedOrigins(corsOrigin?: string): Set<string> {
  const raw = corsOrigin ?? 'http://localhost:5173';
  return new Set(
    raw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

/**
 * Builds and configures the Express application with injected database, security middlewares, and configuration.
 */
export function createApp(options: AppOptions): Express {
  const app = express();

  app.use(helmet());

  const allowedOrigins = parseAllowedOrigins(options.corsOrigin);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('Origin not allowed by CORS', 'CORS_FORBIDDEN'));
      },
    })
  );

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const clock: Clock = options.clock ?? (() => new Date());
  const tokenService = new JwtTokenService(options.jwtSecret);
  const authenticate = createAuthMiddleware(tokenService);
  const userRepo = new UserRepository(options.db);
  const authService = new AuthService({
    userRepo,
    passwordHasher: new BcryptPasswordHasher(),
    tokenService,
    loginThrottle: new LoginThrottle(
      options.maxLoginAttempts,
      options.loginLockoutMs
    ),
    clock,
  });
  const authController = new AuthController(authService);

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

  const eventRepo = new EventRepository(options.db);
  const eventService = new EventService(eventRepo, clock);
  const eventController = new EventController(eventService);

  const bookingRepo = new BookingRepository(options.db, eventRepo);
  const bookingService = new BookingService(bookingRepo, clock);
  const bookingController = new BookingController(bookingService);

  app.use(
    '/api/auth',
    authRateLimiter,
    createAuthRouter(authController, authenticate)
  );
  app.use(
    '/api/events',
    createEventRouter(eventController, bookingController, authenticate, requireAdmin)
  );
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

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
