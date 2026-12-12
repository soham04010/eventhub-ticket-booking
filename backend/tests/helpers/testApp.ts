import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import { Express } from 'express';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import os from 'os';
import path from 'path';
import { createApp } from '../../src/app';
import { createDatabase } from '../../src/db/database';
import { Clock, UserRole } from '../../src/types';
import { TicketCodeGenerator } from '../../src/utils/ticketCode';

export interface TestContextOptions {
  clock?: Clock;
  ticketCodeGenerator?: TicketCodeGenerator;
  corsOrigin?: string;
  authRateLimitWindowMs?: number;
  authRateLimitMax?: number;
  maxLoginAttempts?: number;
  loginLockoutMs?: number;
}

export interface TestContext {
  app: Express;
  db: Database.Database;
  dbPath: string;
  jwtSecret: string;
  cleanup: () => void;
  createUserWithToken: (opts?: {
    name?: string;
    email?: string;
    role?: UserRole;
  }) => { userId: string; email: string; role: UserRole; token: string };
}

/**
 * Creates an isolated file-backed SQLite database and Express app for integration tests.
 */
export function createTestContext(options?: TestContextOptions): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const db = createDatabase(dbPath);
  const jwtSecret = 'test-jwt-secret-key';
  const app = createApp({
    db,
    jwtSecret,
    clock: options?.clock,
    ticketCodeGenerator: options?.ticketCodeGenerator,
    corsOrigin: options?.corsOrigin,
    authRateLimitWindowMs: options?.authRateLimitWindowMs,
    authRateLimitMax: options?.authRateLimitMax,
    maxLoginAttempts: options?.maxLoginAttempts,
    loginLockoutMs: options?.loginLockoutMs,
  });

  const createUserWithToken = (opts?: {
    name?: string;
    email?: string;
    role?: UserRole;
  }) => {
    const userId = crypto.randomUUID();
    const role: UserRole = opts?.role ?? 'USER';
    const email = (opts?.email ?? `${role.toLowerCase()}-${userId.slice(0, 6)}@example.com`).toLowerCase();
    const name = opts?.name ?? `${role} Tester`;
    const passwordHash = bcrypt.hashSync('Password123!', 4);

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(userId, name, email, passwordHash, role, new Date().toISOString());

    const token = jwt.sign({ userId, email, role }, jwtSecret, { expiresIn: '24h' });
    return { userId, email, role, token };
  };

  return {
    app,
    db,
    dbPath,
    jwtSecret,
    cleanup: () => {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
    createUserWithToken,
  };
}
