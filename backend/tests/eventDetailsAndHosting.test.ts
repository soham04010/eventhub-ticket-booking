import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { getEnvConfig } from '../src/config/env';
import { createDatabase } from '../src/db/database';
import { runMigrations } from '../src/db/migrations';
import { createAdminAccount } from '../src/db/createAdmin';
import { EventRepository } from '../src/repositories/event.repository';
import { createTestContext, TestContext } from './helpers/testApp';

function futureIso(daysFromNow = 5): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

describe('Event Details, Performers, Location & Production SQLite Hosting', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(() => {
    ctx = createTestContext();
    adminToken = ctx.createUserWithToken({ role: 'ADMIN' }).token;
    userToken = ctx.createUserWithToken({ role: 'USER' }).token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('Database Migration Idempotency, Cascade & Constraints', () => {
    it('safely migrates an existing pre-003 SQLite database without losing old events and stays idempotent', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-db-'));
      const dbPath = path.join(tmpDir, 'legacy.db');
      const legacyDb = new Database(dbPath);
      legacyDb.pragma('foreign_keys = ON');

      // Simulate an older DB before migration 003
      legacyDb.exec(`
        CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
        CREATE TABLE users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('USER', 'ADMIN')) DEFAULT 'USER',
          created_at TEXT NOT NULL
        );
        CREATE TABLE events (
          id TEXT PRIMARY KEY,
          event_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
          name TEXT NOT NULL,
          venue TEXT NOT NULL,
          category TEXT NOT NULL,
          date_time TEXT NOT NULL,
          ticket_price REAL NOT NULL CHECK(ticket_price >= 0),
          seats_available INTEGER NOT NULL CHECK(seats_available >= 0),
          description TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE bookings (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          event_id TEXT NOT NULL,
          tickets INTEGER NOT NULL CHECK(tickets >= 1),
          total_price REAL NOT NULL CHECK(total_price >= 0),
          booked_at TEXT NOT NULL,
          status TEXT NOT NULL CHECK(status IN ('confirmed', 'cancelled')) DEFAULT 'confirmed'
        );
      `);
      const now = new Date().toISOString();
      legacyDb
        .prepare(`INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)`)
        .run('001_initial_schema', now);
      legacyDb
        .prepare(`INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)`)
        .run('002_search_indexes_and_event_code_normalization', now);

      const oldEventId = crypto.randomUUID();
      legacyDb
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          oldEventId,
          'LEG-01',
          'Legacy Jazz Night',
          'Old Opera Hall',
          'concert',
          futureIso(3),
          500,
          40,
          'Existing description',
          now,
          now
        );

      // Running migrations twice must succeed safely and preserve legacy data
      runMigrations(legacyDb);
      runMigrations(legacyDb);

      const eventRepo = new EventRepository(legacyDb);
      const loaded = eventRepo.findById(oldEventId);
      expect(loaded).not.toBeNull();
      expect(loaded).toMatchObject({
        id: oldEventId,
        eventCode: 'LEG-01',
        name: 'Legacy Jazz Night',
        address: null,
        latitude: null,
        longitude: null,
        performers: [],
      });

      const columns = legacyDb.prepare('PRAGMA table_info(events)').all() as Array<{
        name: string;
      }>;
      const colNames = columns.map((c) => c.name);
      expect(colNames).toEqual(
        expect.arrayContaining(['address', 'latitude', 'longitude'])
      );

      legacyDb.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('cascades event deletion to event_performers and enforces coordinate & performer DB CHECK constraints', () => {
      const now = new Date().toISOString();
      const eventId = crypto.randomUUID();

      ctx.db
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, address, latitude, longitude, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          eventId,
          'CAS-01',
          'Cascade Check',
          'Hall',
          'concert',
          futureIso(4),
          100,
          20,
          null,
          '100 Harbor St',
          19.076,
          72.8777,
          now,
          now
        );

      ctx.db
        .prepare(
          `INSERT INTO event_performers (id, event_id, name, role, display_order)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(crypto.randomUUID(), eventId, 'Ravi Shankar Ensemble', 'band', 0);

      // DB rejects invalid performer role
      expect(() =>
        ctx.db
          .prepare(
            `INSERT INTO event_performers (id, event_id, name, role, display_order)
             VALUES (?, ?, ?, ?, ?)`
          )
          .run(crypto.randomUUID(), eventId, 'DJ Test', 'magician', 1)
      ).toThrow(/CHECK constraint failed/i);

      // DB rejects duplicate (event_id, name, role) case-insensitively
      expect(() =>
        ctx.db
          .prepare(
            `INSERT INTO event_performers (id, event_id, name, role, display_order)
             VALUES (?, ?, ?, ?, ?)`
          )
          .run(crypto.randomUUID(), eventId, '  ravi shankar ensemble ', 'band', 1)
      ).toThrow(/UNIQUE constraint failed/i);

      // DB rejects partial coordinates and out-of-range coordinates directly
      expect(() =>
        ctx.db
          .prepare('UPDATE events SET longitude = NULL WHERE id = ?')
          .run(eventId)
      ).toThrow(/constraint/i);

      expect(() =>
        ctx.db
          .prepare('UPDATE events SET latitude = 95 WHERE id = ?')
          .run(eventId)
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        ctx.db
          .prepare('UPDATE events SET longitude = -185 WHERE id = ?')
          .run(eventId)
      ).toThrow(/CHECK constraint failed/i);

      // Deleting the event cascades to remove rows in event_performers
      ctx.db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
      const remaining = ctx.db
        .prepare('SELECT COUNT(*) AS cnt FROM event_performers WHERE event_id = ?')
        .get(eventId) as { cnt: number };
      expect(remaining.cnt).toBe(0);
    });
  });

  describe('Feature 2: Description & Performers API Rules', () => {
    it('creates event with trimmed description & ordered performers and returns them on list, detail, and performer search', async () => {
      const createRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PERF-01',
          name: 'Systems Summit Live',
          venue: 'Tech Hub Hall',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 999,
          seatsAvailable: 120,
          description: '  Deep-dive distributed systems day.  ',
          performers: [
            { name: '  Dr. Maya Lin  ', role: 'speaker' },
            { name: 'Arjun Mehta', role: 'host' },
          ],
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.event.description).toBe('Deep-dive distributed systems day.');
      expect(createRes.body.event.performers).toHaveLength(2);
      expect(createRes.body.event.performers[0]).toMatchObject({
        name: 'Dr. Maya Lin',
        role: 'speaker',
        displayOrder: 0,
      });

      const eventId = createRes.body.event.id;

      // GET /api/events/:id
      const detailRes = await request(ctx.app)
        .get(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.event.performers).toHaveLength(2);

      // GET /api/events
      const listRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      const foundInList = listRes.body.events.find((e: { id: string }) => e.id === eventId);
      expect(foundInList.performers).toHaveLength(2);

      // GET /api/events/search matches performer names!
      const searchRes = await request(ctx.app)
        .get('/api/events/search?name=Maya%20Lin')
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.events.map((e: { id: string }) => e.id)).toContain(eventId);
    });

    it('rejects description > 2000 chars, invalid performer roles, empty names, duplicates, and > 20 performers', async () => {
      const basePayload = {
        eventCode: 'VAL-01',
        name: 'Validation Showcase',
        venue: 'City Hall',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 500,
        seatsAvailable: 50,
      };

      // Description > 2000 chars
      const longDesc = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...basePayload, description: 'a'.repeat(2001) });
      expect(longDesc.status).toBe(400);

      // Empty performer name after trim
      const emptyPerf = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          performers: [{ name: '   ', role: 'artist' }],
        });
      expect(emptyPerf.status).toBe(400);

      // Performer name > 100 chars
      const longPerfName = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          performers: [{ name: 'x'.repeat(101), role: 'artist' }],
        });
      expect(longPerfName.status).toBe(400);

      // Invalid role
      const badRole = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          performers: [{ name: 'Neha', role: 'dj_wizard' }],
        });
      expect(badRole.status).toBe(400);

      // Duplicate name + role within one event (trimmed & case-insensitive)
      const dupPerf = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...basePayload,
          performers: [
            { name: 'Sonic Wave', role: 'band' },
            { name: '  sonic wave  ', role: 'band' },
          ],
        });
      expect(dupPerf.status).toBe(400);

      // > 20 performers
      const tooMany = Array.from({ length: 21 }, (_, idx) => ({
        name: `Artist ${idx + 1}`,
        role: 'artist',
      }));
      const tooManyRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...basePayload, performers: tooMany });
      expect(tooManyRes.status).toBe(400);
    });

    it('replaces performers atomically on PUT and rolls back event updates completely if performer persistence fails', async () => {
      const createRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TX-01',
          name: 'Original Title',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureIso(6),
          ticketPrice: 700,
          seatsAvailable: 80,
          performers: [{ name: 'Original Artist', role: 'artist' }],
        });
      expect(createRes.status).toBe(201);
      const eventId = createRes.body.event.id;

      // Partial PUT without performers preserves existing performers
      const patchTitle = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Renamed Title' });
      expect(patchTitle.status).toBe(200);
      expect(patchTitle.body.event.performers).toHaveLength(1);
      expect(patchTitle.body.event.performers[0].name).toBe('Original Artist');

      // PUT with performers replaces full list
      const replaceRes = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          performers: [
            { name: 'New Headliner', role: 'band' },
            { name: 'Opening Guest', role: 'guest' },
          ],
        });
      expect(replaceRes.status).toBe(200);
      expect(replaceRes.body.event.performers.map((p: { name: string }) => p.name)).toEqual([
        'New Headliner',
        'Opening Guest',
      ]);

      // Simulate mid-transaction DB failure during performer insert via a SQLite trigger
      ctx.db.exec(`
        CREATE TRIGGER fail_tx_test_performer
        BEFORE INSERT ON event_performers
        WHEN NEW.name = 'TriggerBoom'
        BEGIN
          SELECT RAISE(ABORT, 'Simulated performer insert failure');
        END;
      `);

      const eventRepo = new EventRepository(ctx.db);
      const current = eventRepo.findById(eventId)!;

      expect(() =>
        eventRepo.update({
          ...current,
          name: 'Should Roll Back Name',
          performers: [
            { id: crypto.randomUUID(), name: 'Safe First', role: 'speaker', displayOrder: 0 },
            { id: crypto.randomUUID(), name: 'TriggerBoom', role: 'speaker', displayOrder: 1 },
          ],
        })
      ).toThrow(/Simulated performer insert failure/);

      // Event name and previous 2 performers must be completely intact!
      const afterRollback = eventRepo.findById(eventId)!;
      expect(afterRollback.name).toBe('Renamed Title');
      expect(afterRollback.performers.map((p) => p.name)).toEqual([
        'New Headliner',
        'Opening Guest',
      ]);
    });
  });

  describe('Feature 3: Location Coordinates & Address Rules', () => {
    const baseEvent = {
      eventCode: 'LOC-01',
      name: 'Harbor Stage Live',
      venue: 'Marine Drive Amphitheatre',
      category: 'concert',
      dateTime: futureIso(7),
      ticketPrice: 1200,
      seatsAvailable: 150,
    };

    it('accepts valid coordinates + address, clears them together when null, and rejects invalid or half-coordinates', async () => {
      // Partial coordinate on POST (latitude without longitude)
      const latOnly = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...baseEvent, latitude: 18.922 });
      expect(latOnly.status).toBe(400);

      // Out-of-range coordinates
      const badLat = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...baseEvent, latitude: 90.5, longitude: 72.8 });
      expect(badLat.status).toBe(400);

      const badLng = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...baseEvent, latitude: 19.0, longitude: -180.1 });
      expect(badLng.status).toBe(400);

      // Valid creation
      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...baseEvent,
          address: '  Nariman Point, Mumbai 400021  ',
          latitude: 18.9256,
          longitude: 72.8242,
        });
      expect(created.status).toBe(201);
      expect(created.body.event).toMatchObject({
        address: 'Nariman Point, Mumbai 400021',
        latitude: 18.9256,
        longitude: 72.8242,
      });

      const id = created.body.event.id;

      // Partial PUT (clearing only longitude) fails
      const halfClear = await request(ctx.app)
        .put(`/api/events/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ longitude: null });
      expect(halfClear.status).toBe(400);

      // Clearing both together succeeds
      const fullClear = await request(ctx.app)
        .put(`/api/events/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ address: '', latitude: null, longitude: null });
      expect(fullClear.status).toBe(200);
      expect(fullClear.body.event).toMatchObject({
        address: null,
        latitude: null,
        longitude: null,
      });
    });
  });

  describe('Hosting: DB_PATH, Production JWT Guard, /api/health & create-admin', () => {
    it('reads DB_PATH env var with fallback and fails fast in production when JWT_SECRET is missing', () => {
      const prevEnv = { ...process.env };
      try {
        process.env.DB_PATH = '/data/event_booking.db';
        process.env.DATABASE_PATH = '/ignored/path.db';
        process.env.NODE_ENV = 'development';
        delete process.env.JWT_SECRET;

        const devCfg = getEnvConfig();
        expect(devCfg.databasePath).toBe('/data/event_booking.db');

        process.env.NODE_ENV = 'production';
        expect(() => getEnvConfig()).toThrow(/JWT_SECRET/i);

        process.env.JWT_SECRET = 'super-strong-prod-secret-value';
        const prodCfg = getEnvConfig();
        expect(prodCfg.jwtSecret).toBe('super-strong-prod-secret-value');
      } finally {
        process.env = prevEnv;
      }
    });

    it('creates nested directories automatically for DB_PATH and reports database status on /api/health', async () => {
      const okRes = await request(ctx.app).get('/api/health');
      expect(okRes.status).toBe(200);
      expect(okRes.body).toMatchObject({ status: 'ok', database: 'ok' });

      // Isolated temp DB inside nested non-existent directory
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vol-test-'));
      const nestedDbPath = path.join(tmpRoot, 'nested', 'volume', 'prod.db');
      const volDb = createDatabase(nestedDbPath);
      expect(fs.existsSync(nestedDbPath)).toBe(true);

      const isolatedApp = createApp({ db: volDb, jwtSecret: 'secret-123' });
      volDb.close();

      const failRes = await request(isolatedApp).get('/api/health');
      expect(failRes.status).toBe(503);
      expect(failRes.body.status).toBe('error');

      fs.rmSync(tmpRoot, { recursive: true, force: true });
    });

    it('creates or promotes admin account idempotently via createAdminAccount', () => {
      const created = createAdminAccount(ctx.db, {
        name: 'Soham Admin',
        email: 'soham-ops@passharbor.com',
        password: 'StrongPassword@2027',
      });
      expect(created.role).toBe('ADMIN');
      expect(created.email).toBe('soham-ops@passharbor.com');

      const again = createAdminAccount(ctx.db, {
        name: 'Soham Admin Updated',
        email: 'SOHAM-OPS@passharbor.com',
        password: 'StrongPassword@2027',
      });
      expect(again.id).toBe(created.id);
    });
  });
});
