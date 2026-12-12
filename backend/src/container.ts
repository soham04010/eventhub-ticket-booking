import Database from 'better-sqlite3';
import { RequestHandler } from 'express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { createAuthMiddleware } from './middleware/auth.middleware';
import {
  Clock,
  IBookingRepository,
  IEventRepository,
  ILoginThrottle,
  IPasswordHasher,
  ITokenService,
  IUserRepository,
} from './ports';
import { BookingRepository } from './repositories/booking.repository';
import { EventRepository } from './repositories/event.repository';
import { UserRepository } from './repositories/user.repository';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import { LoginThrottle } from './services/loginThrottle';
import {
  BcryptPasswordHasher,
  JwtTokenService,
} from './services/securityProviders';
import { TicketCodeGenerator } from './utils/ticketCode';

export interface ContainerOptions {
  db: Database.Database;
  jwtSecret: string;
  clock?: Clock;
  ticketCodeGenerator?: TicketCodeGenerator;
  maxLoginAttempts?: number;
  loginLockoutMs?: number;
  userRepo?: IUserRepository;
  eventRepo?: IEventRepository;
  bookingRepo?: IBookingRepository;
  passwordHasher?: IPasswordHasher;
  tokenService?: ITokenService;
  loginThrottle?: ILoginThrottle;
}

export interface AppContainer {
  authenticate: RequestHandler;
  authController: AuthController;
  eventController: EventController;
  bookingController: BookingController;
}

/**
 * Composition root wiring repositories, security providers, services, and controllers via DI.
 */
export function createContainer(options: ContainerOptions): AppContainer {
  const clock: Clock = options.clock ?? (() => new Date());

  const userRepo = options.userRepo ?? new UserRepository(options.db);
  const eventRepo = options.eventRepo ?? new EventRepository(options.db, clock);
  const bookingRepo =
    options.bookingRepo ??
    new BookingRepository(options.db, eventRepo, options.ticketCodeGenerator);

  const passwordHasher = options.passwordHasher ?? new BcryptPasswordHasher();
  const tokenService = options.tokenService ?? new JwtTokenService(options.jwtSecret);
  const loginThrottle =
    options.loginThrottle ??
    new LoginThrottle(options.maxLoginAttempts, options.loginLockoutMs);

  const authService = new AuthService({
    userRepo,
    passwordHasher,
    tokenService,
    loginThrottle,
    clock,
  });
  const eventService = new EventService(eventRepo, clock);
  const bookingService = new BookingService(bookingRepo, clock);

  return {
    authenticate: createAuthMiddleware(tokenService),
    authController: new AuthController(authService),
    eventController: new EventController(eventService),
    bookingController: new BookingController(bookingService),
  };
}
