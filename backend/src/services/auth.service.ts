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
import { AuthPayload, PublicUser } from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALT_ROUNDS = 10;

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string
  ) {}

  public async register(input: {
    name?: unknown;
    email?: unknown;
    password?: unknown;
  }): Promise<AuthResult> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name) {
      throw new BadRequestError('Name is required');
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new BadRequestError('A valid email address is required');
    }
    if (password.length < 6) {
      throw new BadRequestError('Password must be at least 6 characters long');
    }

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = this.userRepo.create({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role: 'USER',
      createdAt: new Date().toISOString(),
    });

    const token = this.signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: this.userRepo.toPublicUser(user),
    };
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
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: this.userRepo.toPublicUser(user),
    };
  }

  public getProfile(userId: string): PublicUser {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return this.userRepo.toPublicUser(user);
  }

  private signToken(payload: AuthPayload): string {
    return jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
  }
}
