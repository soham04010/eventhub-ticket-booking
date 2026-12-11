import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
} from '../errors/AppError';
import { UserRepository } from '../repositories/user.repository';
import { AuthPayload, Clock, PublicUser, User } from '../types';
import { requireNonEmptyString } from '../utils/validation';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALT_ROUNDS = 10;

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface AuthSecurityOptions {
  maxLoginAttempts?: number;
  loginLockoutMs?: number;
}

interface LoginAttemptRecord {
  failures: number;
  lockedUntilMs: number | null;
}

export class AuthService {
  private readonly maxLoginAttempts: number;
  private readonly loginLockoutMs: number;
  private readonly loginAttempts = new Map<string, LoginAttemptRecord>();

  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string,
    private readonly clock: Clock = () => new Date(),
    securityOptions: AuthSecurityOptions = {}
  ) {
    this.maxLoginAttempts = securityOptions.maxLoginAttempts ?? 5;
    this.loginLockoutMs = securityOptions.loginLockoutMs ?? 15 * 60 * 1000;
  }

  public async register(input: {
    name?: unknown;
    email?: unknown;
    password?: unknown;
  }): Promise<AuthResult> {
    const name = requireNonEmptyString(input.name, 'Name');
    const email = requireNonEmptyString(input.email, 'Email').toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';

    if (!EMAIL_REGEX.test(email)) {
      throw new BadRequestError('A valid email address is required');
    }
    if (password.length < 6) {
      throw new BadRequestError('Password must be at least 6 characters long');
    }

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError(
        'An account with this email already exists',
        'EMAIL_TAKEN',
        { email }
      );
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = this.userRepo.create({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role: 'USER',
      createdAt: this.clock().toISOString(),
    });

    return this.buildAuthResult(user);
  }

  public async login(input: {
    email?: unknown;
    password?: unknown;
  }): Promise<AuthResult> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new BadRequestError('Email and password are required');
    }

    const nowMs = this.clock().getTime();
    this.assertAccountNotLocked(email, nowMs);

    const user = this.userRepo.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      this.recordFailedLogin(email, nowMs);
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    this.loginAttempts.delete(email);
    return this.buildAuthResult(user);
  }

  public getProfile(userId: string): PublicUser {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return this.userRepo.toPublicUser(user);
  }

  private assertAccountNotLocked(email: string, nowMs: number): void {
    const record = this.loginAttempts.get(email);
    if (!record || record.lockedUntilMs === null) return;

    if (record.lockedUntilMs > nowMs) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((record.lockedUntilMs - nowMs) / 1000)
      );
      throw new TooManyRequestsError(
        'Too many failed login attempts. Account is temporarily locked.',
        'ACCOUNT_LOCKED',
        { retryAfterSeconds }
      );
    }

    this.loginAttempts.delete(email);
  }

  private recordFailedLogin(email: string, nowMs: number): void {
    const current = this.loginAttempts.get(email) ?? {
      failures: 0,
      lockedUntilMs: null,
    };
    const failures = current.failures + 1;
    const lockedUntilMs =
      failures >= this.maxLoginAttempts ? nowMs + this.loginLockoutMs : null;
    this.loginAttempts.set(email, { failures, lockedUntilMs });
  }

  private buildAuthResult(user: User): AuthResult {
    const payload: AuthPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    const token = jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
    return {
      token,
      user: this.userRepo.toPublicUser(user),
    };
  }
}
