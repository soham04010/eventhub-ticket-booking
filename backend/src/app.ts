import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Express } from 'express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { createAuthMiddleware, requireAdmin } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { BookingRepository } from './repositories/booking.repository';
import { EventRepository } from './repositories/event.repository';
import { UserRepository } from './repositories/user.repository';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import { Clock } from './types';

export interface AppOptions {
  db: Database.Database;
  jwtSecret: string;
  corsOrigin?: string;
  clock?: Clock;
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

  const clock: Clock = options.clock ?? (() => new Date());
  const authenticate = createAuthMiddleware(options.jwtSecret);
  const userRepo = new UserRepository(options.db);
  const authService = new AuthService(userRepo, options.jwtSecret, clock);
  const authController = new AuthController(authService);

  const eventRepo = new EventRepository(options.db);
  const eventService = new EventService(eventRepo, clock);
  const eventController = new EventController(eventService);

  const bookingRepo = new BookingRepository(options.db, eventRepo);
  const bookingService = new BookingService(bookingRepo, clock);
  const bookingController = new BookingController(bookingService);

  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use(
    '/api/events',
    createEventRouter(eventController, bookingController, authenticate, requireAdmin)
  );
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  app.use(errorHandler);

  return app;
}
