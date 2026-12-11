import crypto from 'crypto';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../errors/AppError';
import {
  Clock,
  ILoginThrottle,
  IPasswordHasher,
  ITokenService,
  IUserRepository,
} from '../ports';
import { PublicUser, User } from '../types';
import { parseLoginInput, parseRegisterInput } from '../validation/schemas';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface AuthServiceDeps {
  userRepo: IUserRepository;
  passwordHasher: IPasswordHasher;
  tokenService: ITokenService;
  loginThrottle: ILoginThrottle;
  clock?: Clock;
}

export class AuthService {
  private readonly userRepo: IUserRepository;
  private readonly passwordHasher: IPasswordHasher;
  private readonly tokenService: ITokenService;
  private readonly loginThrottle: ILoginThrottle;
  private readonly clock: Clock;

  constructor(deps: AuthServiceDeps) {
    this.userRepo = deps.userRepo;
    this.passwordHasher = deps.passwordHasher;
    this.tokenService = deps.tokenService;
    this.loginThrottle = deps.loginThrottle;
    this.clock = deps.clock ?? (() => new Date());
  }

  private async createUserWithRole(
    input: Record<string, unknown>,
    role: 'USER' | 'ADMIN'
  ): Promise<User> {
    const { name, email, password } = parseRegisterInput(input);

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError(
        'An account with this email already exists',
        'EMAIL_TAKEN',
        { email }
      );
    }

    const passwordHash = await this.passwordHasher.hash(password);
    return this.userRepo.create({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      role,
      createdAt: this.clock().toISOString(),
    });
  }

  public async register(input: Record<string, unknown>): Promise<AuthResult> {
    const user = await this.createUserWithRole(input, 'USER');
    return this.buildAuthResult(user);
  }

  public async createAdmin(input: Record<string, unknown>): Promise<PublicUser> {
    const user = await this.createUserWithRole(input, 'ADMIN');
    return this.userRepo.toPublicUser(user);
  }

  public async login(input: Record<string, unknown>): Promise<AuthResult> {
    const { email, password } = parseLoginInput(input);

    const nowMs = this.clock().getTime();
    this.loginThrottle.assertNotLocked(email, nowMs);

    const user = this.userRepo.findByEmail(email);
    if (!user || !(await this.passwordHasher.compare(password, user.passwordHash))) {
      this.loginThrottle.recordFailure(email, nowMs);
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    this.loginThrottle.reset(email);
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
    const token = this.tokenService.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    return {
      token,
      user: this.userRepo.toPublicUser(user),
    };
  }
}
