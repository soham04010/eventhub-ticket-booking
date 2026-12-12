import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestContext, TestContext } from './helpers/testApp';

describe('Security Hardening (Helmet, Strict CORS, Rate Limiting, Brute-Force Protection)', () => {
  let ctx: TestContext | null = null;

  afterEach(() => {
    ctx?.cleanup();
    ctx = null;
  });

  describe('Helmet & Strict CORS', () => {
    it('sets Helmet security headers and strips X-Powered-By', async () => {
      ctx = createTestContext();
      const res = await request(ctx.app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('allows configured CORS origins and blocks unauthorized origins', async () => {
      ctx = createTestContext({
        corsOrigin: 'https://app.example.com, https://admin.example.com/',
      });

      const allowed = await request(ctx.app)
        .get('/api/health')
        .set('Origin', 'https://admin.example.com');
      expect(allowed.status).toBe(200);
      expect(allowed.headers['access-control-allow-origin']).toBe(
        'https://admin.example.com'
      );

      const disallowed = await request(ctx.app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      expect(disallowed.status).toBe(403);
      expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
      expect(disallowed.body.error.code).toBe('CORS_FORBIDDEN');
    });
  });

  describe('Auth Route Rate Limiting', () => {
    it('returns 429 RATE_LIMIT_EXCEEDED after exceeding auth request threshold', async () => {
      ctx = createTestContext({
        authRateLimitMax: 3,
        authRateLimitWindowMs: 60_000,
      });

      for (let i = 0; i < 3; i++) {
        const res = await request(ctx.app).post('/api/auth/login').send({
          email: 'nobody@example.com',
          password: 'Password123!',
        });
        expect(res.status).toBe(401);
      }

      const limited = await request(ctx.app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });
      expect(limited.status).toBe(429);
      expect(limited.body.error).toMatchObject({
        code: 'RATE_LIMIT_EXCEEDED',
        message: expect.any(String),
      });

      // Non-auth health route remains unaffected
      const health = await request(ctx.app).get('/api/health');
      expect(health.status).toBe(200);
    });

    it('isolates rate limits per X-Forwarded-For client IP behind a reverse proxy without throwing validation errors', async () => {
      ctx = createTestContext({
        authRateLimitMax: 2,
        authRateLimitWindowMs: 60_000,
      });

      for (let i = 0; i < 2; i++) {
        const res = await request(ctx.app)
          .post('/api/auth/login')
          .set('X-Forwarded-For', '203.0.113.10')
          .send({
            email: 'nobody@example.com',
            password: 'Password123!',
          });
        expect(res.status).toBe(401);
      }

      const blockedClientA = await request(ctx.app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.10')
        .send({
          email: 'nobody@example.com',
          password: 'Password123!',
        });
      expect(blockedClientA.status).toBe(429);

      const clientB = await request(ctx.app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.11')
        .send({
          email: 'nobody@example.com',
          password: 'Password123!',
        });
      expect(clientB.status).toBe(401);
    });
  });

  describe('Login Brute-Force Protection', () => {
    it('locks account after repeated failed logins and unlocks after lockout duration via injectable clock', async () => {
      let currentNow = new Date('2027-06-01T10:00:00.000Z');
      ctx = createTestContext({
        clock: () => currentNow,
        authRateLimitMax: 50,
        maxLoginAttempts: 3,
        loginLockoutMs: 120_000,
      });

      await request(ctx.app).post('/api/auth/register').send({
        name: 'Target User',
        email: 'target@example.com',
        password: 'CorrectPassword1!',
      });

      for (let i = 0; i < 3; i++) {
        const failed = await request(ctx.app).post('/api/auth/login').send({
          email: 'target@example.com',
          password: 'WrongPassword!',
        });
        expect(failed.status).toBe(401);
        expect(failed.body.error.code).toBe('INVALID_CREDENTIALS');
      }

      // Even with the correct password, account is locked until clock advances past lockout
      const locked = await request(ctx.app).post('/api/auth/login').send({
        email: 'target@example.com',
        password: 'CorrectPassword1!',
      });
      expect(locked.status).toBe(429);
      expect(locked.body.error).toMatchObject({
        code: 'ACCOUNT_LOCKED',
        details: { retryAfterSeconds: 120 },
      });

      // Advance clock past lockout window -> login succeeds and resets attempts
      currentNow = new Date('2027-06-01T10:02:01.000Z');
      const unlocked = await request(ctx.app).post('/api/auth/login').send({
        email: 'target@example.com',
        password: 'CorrectPassword1!',
      });
      expect(unlocked.status).toBe(200);
      expect(unlocked.body.token).toEqual(expect.any(String));
    });
  });
});
