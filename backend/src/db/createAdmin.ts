import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import { getEnvConfig } from '../config/env';
import { PublicUser } from '../types';
import { createDatabase } from './database';

export interface CreateAdminOptions {
  name?: string;
  email: string;
  password: string;
}

/**
 * Idempotently creates or promotes an ADMIN account in SQLite for production CLI provisioning.
 */
export function createAdminAccount(
  db: Database.Database,
  options: CreateAdminOptions
): PublicUser {
  const normalizedEmail = options.email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Admin email is required');
  }
  if (!options.password || options.password.length < 6) {
    throw new Error('Admin password must be at least 6 characters long');
  }

  const displayName = options.name?.trim() || 'Platform Admin';
  const passwordHash = bcrypt.hashSync(options.password, 10);

  const existing = db
    .prepare('SELECT id, created_at FROM users WHERE email = ? COLLATE NOCASE')
    .get(normalizedEmail) as { id: string; created_at: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE users SET name = ?, password_hash = ?, role = 'ADMIN' WHERE id = ?`
    ).run(displayName, passwordHash, existing.id);

    return {
      id: existing.id,
      name: displayName,
      email: normalizedEmail,
      role: 'ADMIN',
      createdAt: existing.created_at,
    };
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, created_at)
     VALUES (?, ?, ?, ?, 'ADMIN', ?)`
  ).run(id, displayName, normalizedEmail, passwordHash, createdAt);

  return {
    id,
    name: displayName,
    email: normalizedEmail,
    role: 'ADMIN',
    createdAt,
  };
}

function readCliFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const config = getEnvConfig();
  const email = readCliFlag(args, '--email') ?? config.adminEmail;
  const password = readCliFlag(args, '--password') ?? config.adminPassword;
  const name = readCliFlag(args, '--name') ?? config.adminName;

  if (!email || !password) {
    console.error(
      'Missing credentials. Set ADMIN_EMAIL and ADMIN_PASSWORD or pass --email <email> --password <password>.'
    );
    process.exit(1);
  }

  const db = createDatabase(config.databasePath);
  try {
    const admin = createAdminAccount(db, { name, email, password });
    console.log(`Admin account ready: ${admin.email} (${admin.id})`);
  } finally {
    db.close();
  }
}
