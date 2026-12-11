import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TestContext } from './helpers/testApp';

describe('Auth API (/api/auth)', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT token without password', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user.id).toBeDefined();
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects duplicate email registration (case-insensitive)', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice Clone',
        email: 'ALICE@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'EMAIL_TAKEN',
        message: expect.stringMatching(/already/i),
        details: expect.any(Object),
      });
    });

    it('rejects invalid input (missing fields, bad email, short password)', async () => {
      const missingName = await request(ctx.app).post('/api/auth/register').send({
        email: 'bob@example.com',
        password: 'Password123!',
      });
      expect(missingName.status).toBe(400);
      expect(missingName.body.error.code).toBe('VALIDATION_ERROR');

      const badEmail = await request(ctx.app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(badEmail.status).toBe(400);

      const shortPass = await request(ctx.app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: '123',
      });
      expect(shortPass.status).toBe(400);
    });

    it('always assigns USER role even if role is supplied in payload', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('USER');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Bob Builder',
        email: 'bob@example.com',
        password: 'Password123!',
      });
    });

    it('logs in an existing user with valid credentials and returns JWT', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Bob Builder',
        email: 'bob@example.com',
        role: 'USER',
      });
    });

    it('rejects wrong password or unknown email with 401', async () => {
      const wrongPass = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword',
      });
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.body.error).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: expect.any(String),
        details: null,
      });

      const unknownEmail = await request(ctx.app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'Password123!',
      });
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects missing credentials with 400', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 when token is missing or invalid', async () => {
      const noHeader = await request(ctx.app).get('/api/auth/me');
      expect(noHeader.status).toBe(401);
      expect(noHeader.body.error.code).toBe('UNAUTHORIZED');

      const badToken = await request(ctx.app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);
      expect(badToken.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns the authenticated user profile when JWT is valid', async () => {
      const reg = await request(ctx.app).post('/api/auth/register').send({
        name: 'Carol Danvers',
        email: 'carol@example.com',
        password: 'Password123!',
      });

      const res = await request(ctx.app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: 'Carol Danvers',
        email: 'carol@example.com',
        role: 'USER',
      });
    });

    it('returns 404 USER_NOT_FOUND if the token user no longer exists in the database', async () => {
      const reg = await request(ctx.app).post('/api/auth/register').send({
        name: 'Deleted User',
        email: 'deleted@example.com',
        password: 'Password123!',
      });

      ctx.db.prepare('DELETE FROM users WHERE id = ?').run(reg.body.user.id);

      const res = await request(ctx.app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('POST /api/auth/admins (Admin creates another Admin)', () => {
    it('rejects unauthenticated requests (401) and non-admin users (403 ADMIN_REQUIRED)', async () => {
      const noAuth = await request(ctx.app).post('/api/auth/admins').send({
        name: 'New Admin',
        email: 'newadmin@example.com',
        password: 'Password123!',
      });
      expect(noAuth.status).toBe(401);

      const reg = await request(ctx.app).post('/api/auth/register').send({
        name: 'Regular User',
        email: 'user@example.com',
        password: 'Password123!',
      });
      const nonAdmin = await request(ctx.app)
        .post('/api/auth/admins')
        .set('Authorization', `Bearer ${reg.body.token}`)
        .send({
          name: 'New Admin',
          email: 'newadmin@example.com',
          password: 'Password123!',
        });
      expect(nonAdmin.status).toBe(403);
      expect(nonAdmin.body.error.code).toBe('ADMIN_REQUIRED');
    });

    it('allows an admin to create credentials for another admin who can log in immediately', async () => {
      const adminReg = await request(ctx.app).post('/api/auth/register').send({
        name: 'Root Admin',
        email: 'root@example.com',
        password: 'Password123!',
      });
      ctx.db
        .prepare("UPDATE users SET role = 'ADMIN' WHERE id = ?")
        .run(adminReg.body.user.id);
      const adminLogin = await request(ctx.app).post('/api/auth/login').send({
        email: 'root@example.com',
        password: 'Password123!',
      });

      const createRes = await request(ctx.app)
        .post('/api/auth/admins')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({
          name: 'Ops Admin',
          email: 'ops@example.com',
          password: 'OpsPassword123!',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.user).toMatchObject({
        name: 'Ops Admin',
        email: 'ops@example.com',
        role: 'ADMIN',
      });
      expect(createRes.body.user.passwordHash).toBeUndefined();

      const loginNewAdmin = await request(ctx.app).post('/api/auth/login').send({
        email: 'ops@example.com',
        password: 'OpsPassword123!',
      });
      expect(loginNewAdmin.status).toBe(200);
      expect(loginNewAdmin.body.user.role).toBe('ADMIN');

      const dup = await request(ctx.app)
        .post('/api/auth/admins')
        .set('Authorization', `Bearer ${adminLogin.body.token}`)
        .send({
          name: 'Duplicate Admin',
          email: 'OPS@example.com',
          password: 'OpsPassword123!',
        });
      expect(dup.status).toBe(409);
      expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    });
  });
});
