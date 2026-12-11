import { TooManyRequestsError } from '../errors/AppError';
import { ILoginThrottle } from '../ports';

interface LoginAttemptRecord {
  failures: number;
  lockedUntilMs: number | null;
}

export class LoginThrottle implements ILoginThrottle {
  private readonly attempts = new Map<string, LoginAttemptRecord>();

  constructor(
    private readonly maxAttempts = 5,
    private readonly lockoutDurationMs = 15 * 60 * 1000
  ) {}

  public assertNotLocked(email: string, nowMs: number): void {
    const record = this.attempts.get(email);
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

    this.attempts.delete(email);
  }

  public recordFailure(email: string, nowMs: number): void {
    const current = this.attempts.get(email) ?? {
      failures: 0,
      lockedUntilMs: null,
    };
    const failures = current.failures + 1;
    const lockedUntilMs =
      failures >= this.maxAttempts ? nowMs + this.lockoutDurationMs : null;
    this.attempts.set(email, { failures, lockedUntilMs });
  }

  public reset(email: string): void {
    this.attempts.delete(email);
  }
}
