import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../src/db/migrations';
import { generateTicketCode, TICKET_CODE_ALPHABET } from '../src/utils/ticketCode';
import { createTestContext, TestContext } from './helpers/testApp';

describe('Unique Ticket Code, Migration Backfill & Admin Check-In', () => {
  let fixedNowMs: number;
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  const isoFromNow = (hoursOffset: number) =>
    new Date(fixedNowMs + hoursOffset * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    fixedNowMs = Date.UTC(2026, 11, 15, 10, 0, 0);
    ctx = createTestContext({ clock: () => new Date(fixedNowMs) });
    adminToken = ctx.createUserWithToken({ name: 'Ops Admin', role: 'ADMIN' }).token;
    userToken = ctx.createUserWithToken({ name: 'Riya Sharma', role: 'USER' }).token;
    otherUserToken = ctx.createUserWithToken({ name: 'Other User', role: 'USER' }).token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('Ticket Code Generation & Uniqueness', () => {
    it('generates EVT-XXXX-XXXX codes over an unambiguous alphabet (no 0/O/1/I/L) without duplicates', () => {
      for (const forbidden of ['0', 'O', '1', 'I', 'L']) {
        expect(TICKET_CODE_ALPHABET).not.toContain(forbidden);
      }

      const codes = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const code = generateTicketCode();
        expect(code).toMatch(/^EVT-[2-9A-HJ-KM-NP-Z]{4}-[2-9A-HJ-KM-NP-Z]{4}$/);
        codes.add(code);
      }
      expect(codes.size).toBe(200);
    });

    it('retries up to 5 times on unique collision and leaves seats intact if all retries fail', async () => {
      const sequence = [
        'EVT-COLL-1111', // Booking 1 succeeds
        'EVT-COLL-1111', // Booking 2 collision #1
        'EVT-COLL-1111', // Booking 2 collision #2
        'EVT-GOOD-2222', // Booking 2 succeeds on retry!
        // Booking 3: 6 collisions (initial + 5 retries -> fail!)
        'EVT-COLL-1111',
        'EVT-COLL-1111',
        'EVT-COLL-1111',
        'EVT-COLL-1111',
        'EVT-COLL-1111',
        'EVT-COLL-1111',
      ];
      let idx = 0;
      const customCtx = createTestContext({
        clock: () => new Date(fixedNowMs),
        ticketCodeGenerator: () => sequence[idx++] ?? 'EVT-FALL-9999',
      });

      try {
        const adm = customCtx.createUserWithToken({ role: 'ADMIN' }).token;
        const usr = customCtx.createUserWithToken({ name: 'Tester', role: 'USER' }).token;

        const evtRes = await request(customCtx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adm}`)
          .send({
            eventCode: 'COL-01',
            name: 'Collision Test Show',
            venue: 'Grand Hall',
            category: 'concert',
            dateTime: isoFromNow(48),
            ticketPrice: 500,
            seatsAvailable: 10,
          });
        const eventId = evtRes.body.event.id;

        const b1 = await request(customCtx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${usr}`)
          .send({ tickets: 2 });
        expect(b1.status).toBe(201);
        expect(b1.body.booking.ticketCode).toBe('EVT-COLL-1111');

        const b2 = await request(customCtx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${usr}`)
          .send({ tickets: 2 });
        expect(b2.status).toBe(201);
        expect(b2.body.booking.ticketCode).toBe('EVT-GOOD-2222');

        // 6 seats left right now
        const b3 = await request(customCtx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${usr}`)
          .send({ tickets: 3 });
        expect(b3.status).toBe(500);
        expect(b3.body.error.code).toBe('TICKET_CODE_GENERATION_FAILED');

        // Seats must remain untouched at 6
        const evtAfter = await request(customCtx.app)
          .get(`/api/events/${eventId}`)
          .set('Authorization', `Bearer ${usr}`);
        expect(evtAfter.body.event.seatsAvailable).toBe(6);
      } finally {
        customCtx.cleanup();
      }
    });
  });

  describe('Migration 005 Backfill & Idempotency', () => {
    it('backfills unique ticket codes onto existing bookings in a pre-005 DB and runs idempotently', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-005-db-'));
      const dbPath = path.join(tmpDir, 'legacy.db');
      const db = new Database(dbPath);
      db.pragma('foreign_keys = ON');

      db.exec(`
        CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
        CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'USER', created_at TEXT NOT NULL);
        CREATE TABLE events (id TEXT PRIMARY KEY, event_code TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL, date_time TEXT NOT NULL, ticket_price REAL NOT NULL, original_price REAL, seats_available INTEGER NOT NULL, description TEXT, address TEXT, latitude REAL, longitude REAL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
        CREATE TABLE event_performers (id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL, display_order INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE price_history (id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, old_price REAL NOT NULL, new_price REAL NOT NULL, changed_at TEXT NOT NULL, changed_by TEXT);
        CREATE TABLE bookings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, tickets INTEGER NOT NULL, total_price REAL NOT NULL, booked_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed');
      `);

      const now = isoFromNow(0);
      for (const m of [
        '001_initial_schema',
        '002_search_indexes_and_event_code_normalization',
        '003_event_details_performers_and_location',
        '004_pricing_and_price_history',
      ]) {
        db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(m, now);
      }

      const uId = crypto.randomUUID();
      const eId = crypto.randomUUID();
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(uId, 'Alice', 'alice@example.com', 'hash', 'USER', now);
      db.prepare('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        eId, 'M5-01', 'Legacy Concert', 'Hall', 'concert', isoFromNow(24), 500, null, 20, null, null, null, null, now, now
      );
      for (let i = 0; i < 5; i++) {
        db.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          crypto.randomUUID(), uId, eId, 1, 500, isoFromNow(-i), 'confirmed'
        );
      }

      runMigrations(db, () => new Date(fixedNowMs));
      runMigrations(db, () => new Date(fixedNowMs));

      const rows = db.prepare('SELECT ticket_code, checked_in_at FROM bookings').all() as Array<{
        ticket_code: string;
        checked_in_at: string | null;
      }>;
      expect(rows).toHaveLength(5);
      const uniqueCodes = new Set(rows.map((r) => r.ticket_code));
      expect(uniqueCodes.size).toBe(5);
      for (const row of rows) {
        expect(row.ticket_code).toMatch(/^EVT-[2-9A-HJ-KM-NP-Z]{4}-[2-9A-HJ-KM-NP-Z]{4}$/);
        expect(row.checked_in_at).toBeNull();
      }

      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });

  describe('Owner Privacy, Admin Verification, Check-In & Cancellation Rules', () => {
    it('enforces owner-only GET /api/bookings/:id and exposes full ticket + event details', async () => {
      const evtRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TKT-01',
          name: 'Acoustic Night',
          venue: 'Harbor Pavilion',
          address: '10 Waterfront Rd, Mumbai',
          category: 'concert',
          dateTime: isoFromNow(48),
          ticketPrice: 800,
          seatsAvailable: 30,
        });
      const eventId = evtRes.body.event.id;

      const bookRes = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);

      const booking = bookRes.body.booking;
      expect(booking.ticketCode).toMatch(/^EVT-/);
      expect(booking.checkedInAt).toBeNull();
      expect(booking.holderName).toBe('Riya Sharma');

      // Owner reads full ticket data
      const ownerGet = await request(ctx.app)
        .get(`/api/bookings/${booking.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(ownerGet.status).toBe(200);
      expect(ownerGet.body.booking).toMatchObject({
        id: booking.id,
        ticketCode: booking.ticketCode,
        checkedInAt: null,
        holderName: 'Riya Sharma',
        tickets: 2,
        totalPrice: 1600,
        event: {
          name: 'Acoustic Night',
          venue: 'Harbor Pavilion',
          address: '10 Waterfront Rd, Mumbai',
        },
      });

      // Another user cannot read someone else's booking or ticket code
      const otherGet = await request(ctx.app)
        .get(`/api/bookings/${booking.id}`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherGet.status).toBe(403);
    });

    it('restricts GET/POST /api/tickets/:code to admins, checks in once via clock, blocks double check-in, blocks cancel after check-in, and marks cancelled tickets invalid', async () => {
      const evtRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'VRF-01',
          name: 'Gate Check Concert',
          venue: 'City Dome',
          category: 'concert',
          dateTime: isoFromNow(72),
          ticketPrice: 600,
          seatsAvailable: 50,
        });
      const eventId = evtRes.body.event.id;

      const b1 = (
        await request(ctx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 3 })
      ).body.booking;

      const b2 = (
        await request(ctx.app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 })
      ).body.booking;

      // Auth guards on verify/check-in
      expect((await request(ctx.app).get(`/api/tickets/${b1.ticketCode}`)).status).toBe(401);
      expect(
        (
          await request(ctx.app)
            .get(`/api/tickets/${b1.ticketCode}`)
            .set('Authorization', `Bearer ${userToken}`)
        ).status
      ).toBe(403);
      expect(
        (
          await request(ctx.app)
            .post(`/api/tickets/${b1.ticketCode}/check-in`)
            .set('Authorization', `Bearer ${otherUserToken}`)
        ).status
      ).toBe(403);

      // Unknown ticket code -> 404
      expect(
        (
          await request(ctx.app)
            .get('/api/tickets/EVT-XXXX-YYYY')
            .set('Authorization', `Bearer ${adminToken}`)
        ).status
      ).toBe(404);

      // Admin verifies valid ticket
      const verifyOk = await request(ctx.app)
        .get(`/api/tickets/${b1.ticketCode}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(verifyOk.status).toBe(200);
      expect(verifyOk.body.ticket).toMatchObject({
        ticketCode: b1.ticketCode,
        verificationState: 'VALID',
        status: 'confirmed',
        checkedInAt: null,
        tickets: 3,
        holderName: 'Riya Sharma',
        eventName: 'Gate Check Concert',
      });

      // Admin checks in at fixed clock time -> succeeds once
      fixedNowMs += 30 * 60 * 1000;
      const expectedCheckInIso = new Date(fixedNowMs).toISOString();
      const checkInRes = await request(ctx.app)
        .post(`/api/tickets/${b1.ticketCode}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(checkInRes.status).toBe(200);
      expect(checkInRes.body.ticket.checkedInAt).toBe(expectedCheckInIso);

      // Second check-in fails with 409 ALREADY_CHECKED_IN including timestamp
      const doubleScan = await request(ctx.app)
        .post(`/api/tickets/${b1.ticketCode}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(doubleScan.status).toBe(409);
      expect(doubleScan.body.error.code).toBe('ALREADY_CHECKED_IN');
      expect(doubleScan.body.error.details.checkedInAt).toBe(expectedCheckInIso);

      // Owner cannot cancel a ticket that has already checked in
      const cancelAfterCheckIn = await request(ctx.app)
        .post(`/api/bookings/${b1.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelAfterCheckIn.status).toBe(409);
      expect(cancelAfterCheckIn.body.error.code).toBe('TICKET_ALREADY_CHECKED_IN');

      // Cancel second booking -> keeps code, reports CANCELLED on verify, cannot be checked in
      await request(ctx.app)
        .post(`/api/bookings/${b2.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const verifyCancelled = await request(ctx.app)
        .get(`/api/tickets/${b2.ticketCode}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(verifyCancelled.status).toBe(200);
      expect(verifyCancelled.body.ticket).toMatchObject({
        ticketCode: b2.ticketCode,
        status: 'cancelled',
        verificationState: 'CANCELLED',
      });

      const scanCancelled = await request(ctx.app)
        .post(`/api/tickets/${b2.ticketCode}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(scanCancelled.status).toBe(409);
      expect(scanCancelled.body.error.code).toBe('TICKET_CANCELLED');
    });
  });
});
