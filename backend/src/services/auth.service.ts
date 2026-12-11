import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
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

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string,
    private readonly clock: Clock = () => new Date()
  ) {}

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

    const user = this.userRepo.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    return this.buildAuthResult(user);
  }

  public getProfile(userId: string): PublicUser {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return this.userRepo.toPublicUser(user);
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
