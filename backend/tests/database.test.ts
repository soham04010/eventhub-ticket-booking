import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, initializeSchema } from '../src/db/database';
import { ensureBootstrapAdmin, seedDatabase } from '../src/db/seed';

interface IndexInfoRow {
  name: string;
  unique: number;
}

describe('Database Migrations & Low-Level Constraints', () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-db-constraints-'));
    dbPath = path.join(tmpDir, 'db.sqlite');
    db = createDatabase(dbPath);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects in-memory database paths', () => {
    expect(() => createDatabase(':memory:')).toThrow(/persistent/i);
    expect(() => createDatabase('')).toThrow(/persistent/i);
  });

  it('idempotently ensures fixed bootstrap admin credentials from config', () => {
    ensureBootstrapAdmin(db, {
      name: 'Platform Admin',
      email: 'fixedadmin@example.com',
      password: 'FixedPassword123!',
    });
    ensureBootstrapAdmin(db, {
      name: 'Platform Admin',
      email: 'fixedadmin@example.com',
      password: 'FixedPassword123!',
    });

    const admins = db
      .prepare('SELECT id, name, email, role FROM users WHERE email = ?')
      .all('fixedadmin@example.com') as Array<{
      id: string;
      name: string;
      email: string;
      role: string;
    }>;
    expect(admins).toHaveLength(1);
    expect(admins[0].role).toBe('ADMIN');
  });

  it('tracks applied migrations idempotently and creates search indexes', () => {
    initializeSchema(db);

    const migrations = db
      .prepare('SELECT id FROM schema_migrations ORDER BY id ASC')
      .all() as Array<{ id: string }>;
    expect(migrations.length).toBeGreaterThanOrEqual(2);

    const indexes = db.pragma('index_list(events)') as IndexInfoRow[];
    const indexNames = indexes.map((i) => i.name);

    expect(indexNames).toContain('idx_events_name');
    expect(indexNames).toContain('idx_events_venue');
    expect(indexNames).toContain('idx_events_category');
    expect(indexNames).toContain('idx_events_date_time');
    expect(indexNames).toContain('idx_events_ticket_price');
    expect(indexNames).toContain('idx_events_event_code_normalized');

    const normalizedIdx = indexes.find((i) => i.name === 'idx_events_event_code_normalized');
    expect(normalizedIdx?.unique).toBe(1);
  });

  it('enforces CHECK(seats_available >= 0) directly in SQLite even when service code is bypassed', () => {
    const now = new Date().toISOString();
    const eventId = crypto.randomUUID();

    expect(() =>
      db
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(eventId, 'NEG-01', 'Negative Seats', 'Hall', 'concert', now, 10, -1, null, now, now)
    ).toThrow(/CHECK constraint failed/i);

    db.prepare(
      `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(eventId, 'POS-01', 'Valid Seats', 'Hall', 'concert', now, 10, 2, null, now, now);

    expect(() =>
      db.prepare('UPDATE events SET seats_available = seats_available - 3 WHERE id = ?').run(eventId)
    ).toThrow(/CHECK constraint failed/i);
  });

  it('enforces UNIQUE(event_code) case-insensitively and ignoring surrounding whitespace in SQLite', () => {
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), 'EVT-100', 'First', 'Hall', 'concert', now, 20, 10, null, now, now);

    expect(() =>
      db
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          '  evt-100  ',
          'Duplicate Normalized',
          'Hall',
          'concert',
          now,
          20,
          10,
          null,
          now,
          now
        )
    ).toThrow(/UNIQUE constraint failed/i);
  });

  it('enforces CHECK on booking status and ticket count directly in SQLite', () => {
    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const eventId = crypto.randomUUID();
    const bookingId = crypto.randomUUID();

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(userId, 'Tester', 'dbcheck@example.com', 'hash', 'USER', now);

    db.prepare(
      `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(eventId, 'CHK-01', 'Check Event', 'Hall', 'concert', now, 25, 10, null, now, now);

    expect(() =>
      db
        .prepare(
          `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, ticket_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(bookingId, userId, eventId, 1, 25, now, 'pending', 'EVT-CHK1-CHK1')
    ).toThrow(/CHECK constraint failed/i);

    expect(() =>
      db
        .prepare(
          `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, ticket_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(bookingId, userId, eventId, 0, 0, now, 'confirmed', 'EVT-CHK2-CHK2')
    ).toThrow(/CHECK constraint failed/i);

    db.prepare(
      `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, ticket_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(bookingId, userId, eventId, 1, 25, now, 'confirmed', 'EVT-CHK3-CHK3');

    expect(() =>
      db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run('refunded', bookingId)
    ).toThrow(/CHECK constraint failed/i);
  });

  it('seeds sample events with neutral descriptions free of volatile availability copy', () => {
    seedDatabase(db);
    const rows = db
      .prepare('SELECT event_code, description FROM events')
      .all() as Array<{ event_code: string; description: string | null }>;

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.description ?? '').not.toMatch(/currently sold out/i);
    }
  });
});
