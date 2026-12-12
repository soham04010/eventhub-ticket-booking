import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { URGENCY_THRESHOLDS } from '../src/config/urgency';
import { runMigrations } from '../src/db/migrations';
import { EventRepository } from '../src/repositories/event.repository';
import { createTestContext, TestContext } from './helpers/testApp';

describe('Pricing, Discounts, Price History, Urgency & Migration 004', () => {
  let fixedNowMs: number;
  let ctx: TestContext;
  let adminToken: string;
  let adminId: string;
  let userToken: string;
  let userId: string;

  const isoFromNow = (hoursOffset: number) =>
    new Date(fixedNowMs + hoursOffset * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    fixedNowMs = Date.UTC(2026, 11, 15, 10, 0, 0); // 2026-12-15T10:00:00.000Z
    ctx = createTestContext({ clock: () => new Date(fixedNowMs) });
    const admin = ctx.createUserWithToken({ role: 'ADMIN' });
    const user = ctx.createUserWithToken({ role: 'USER' });
    adminToken = admin.token;
    adminId = admin.userId;
    userToken = user.token;
    userId = user.userId;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('Feature 1: Price Changes, original_price, price_history & expectedPrice Guard', () => {
    it('supports price decrease with markAsDiscount=true, clears originalPrice when false or increased, rejects negative price, and returns price fields', async () => {
      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PRC-01',
          name: 'Symphony Gala',
          venue: 'Grand Hall',
          category: 'concert',
          dateTime: isoFromNow(24 * 10),
          ticketPrice: 1000,
          seatsAvailable: 100,
        });
      expect(created.status).toBe(201);
      expect(created.body.event).toMatchObject({
        price: 1000,
        ticketPrice: 1000,
        originalPrice: null,
        discountPercent: null,
      });

      const eventId = created.body.event.id;

      // Negative price rejected
      const neg = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: -10 });
      expect(neg.status).toBe(400);

      // Decrease WITH markAsDiscount: true -> sets originalPrice=1000, discountPercent=25
      const disc = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 750, markAsDiscount: true });
      expect(disc.status).toBe(200);
      expect(disc.body.event).toMatchObject({
        price: 750,
        ticketPrice: 750,
        originalPrice: 1000,
        discountPercent: 25,
      });

      // Verify GET /api/events and GET /api/events/:id return price, originalPrice, discountPercent
      const detail = await request(ctx.app)
        .get(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(detail.status).toBe(200);
      expect(detail.body.event).toMatchObject({
        price: 750,
        originalPrice: 1000,
        discountPercent: 25,
      });

      // Increase price (even if markAsDiscount: true sent) -> clears originalPrice!
      const inc = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 900, markAsDiscount: true });
      expect(inc.status).toBe(200);
      expect(inc.body.event).toMatchObject({
        price: 900,
        originalPrice: null,
        discountPercent: null,
      });

      // Decrease WITHOUT markAsDiscount -> originalPrice stays null
      const noMark = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 600 });
      expect(noMark.status).toBe(200);
      expect(noMark.body.event).toMatchObject({
        price: 600,
        originalPrice: null,
        discountPercent: null,
      });

      // Search minPrice/maxPrice and sortBy=ticketPrice use CURRENT price (600)
      const searchMiss = await request(ctx.app)
        .get('/api/events/search?minPrice=800')
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchMiss.body.events.map((e: { id: string }) => e.id)).not.toContain(eventId);

      const searchHit = await request(ctx.app)
        .get('/api/events/search?maxPrice=650')
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchHit.body.events.map((e: { id: string }) => e.id)).toContain(eventId);
    });

    it('enforces original_price > ticket_price at the SQLite DB level even when service is bypassed', () => {
      const now = isoFromNow(0);
      const eventId = crypto.randomUUID();

      ctx.db
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, original_price, seats_available, description, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(eventId, 'CHK-PRC', 'Price Guard', 'Hall', 'concert', isoFromNow(72), 500, 700, 20, null, now, now);

      // Equal original_price == ticket_price rejected by DB
      expect(() =>
        ctx.db.prepare('UPDATE events SET original_price = 500 WHERE id = ?').run(eventId)
      ).toThrow(/constraint/i);

      // Lower original_price < ticket_price rejected by DB
      expect(() =>
        ctx.db.prepare('UPDATE events SET original_price = 400 WHERE id = ?').run(eventId)
      ).toThrow(/constraint/i);
    });

    it('records price_history on every price change in one atomic transaction, rolls back on failure, restricts history route to admins, and preserves old bookings', async () => {
      const createRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'HIS-01',
          name: 'Tech Forum',
          venue: 'Arena',
          category: 'conference',
          dateTime: isoFromNow(24 * 5),
          ticketPrice: 1200,
          seatsAvailable: 50,
        });
      const eventId = createRes.body.event.id;

      // Book 2 tickets at original price 1200 -> totalPrice 2400
      const oldBook = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(oldBook.status).toBe(201);
      expect(oldBook.body.booking.totalPrice).toBe(2400);

      // Admin lowers price to 800 with discount
      fixedNowMs += 60 * 60 * 1000;
      const upd1 = await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 800, markAsDiscount: true });
      expect(upd1.status).toBe(200);

      // Old booking total remains 2400 (immutable)
      const myBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(2400);

      // Non-admin gets 403 on price-history
      const forbiddenHist = await request(ctx.app)
        .get(`/api/events/${eventId}/price-history`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenHist.status).toBe(403);

      // Admin sees recorded history row
      const adminHist = await request(ctx.app)
        .get(`/api/events/${eventId}/price-history`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminHist.status).toBe(200);
      expect(adminHist.body.priceHistory).toHaveLength(1);
      expect(adminHist.body.priceHistory[0]).toMatchObject({
        eventId,
        oldPrice: 1200,
        newPrice: 800,
        changedBy: adminId,
      });

      // Simulate DB failure on price_history insert -> verify full rollback of ticket_price
      ctx.db.exec(`
        CREATE TRIGGER fail_price_history_tx
        BEFORE INSERT ON price_history
        WHEN NEW.new_price = 444
        BEGIN
          SELECT RAISE(ABORT, 'Simulated price_history write error');
        END;
      `);

      const eventRepo = new EventRepository(ctx.db);
      const before = eventRepo.findById(eventId)!;
      expect(() =>
        eventRepo.update(
          {
            ...before,
            ticketPrice: 444,
            originalPrice: 800,
            updatedAt: isoFromNow(1),
          },
          {
            replacePerformers: false,
            priceChange: {
              oldPrice: 800,
              newPrice: 444,
              changedAt: isoFromNow(1),
              changedBy: adminId,
            },
          }
        )
      ).toThrow(/Simulated price_history write error/);

      const after = eventRepo.findById(eventId)!;
      expect(after.ticketPrice).toBe(800);
      expect(after.originalPrice).toBe(1200);
    });

    it('rejects booking with 409 PRICE_CHANGED and leaves seats intact when expectedPrice is stale', async () => {
      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'GRD-01',
          name: 'Guarded Show',
          venue: 'Club Stage',
          category: 'concert',
          dateTime: isoFromNow(48),
          ticketPrice: 500,
          seatsAvailable: 20,
        });
      const eventId = created.body.event.id;

      // Price increases to 650 before user submits stale checkout
      await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 650 });

      const staleBook = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2, expectedPrice: 500 });
      expect(staleBook.status).toBe(409);
      expect(staleBook.body.error.code).toBe('PRICE_CHANGED');
      expect(staleBook.body.error.details).toMatchObject({
        currentPrice: 650,
      });

      // Verify seats remained untouched at 20
      const checkEvt = await request(ctx.app)
        .get(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(checkEvt.body.event.seatsAvailable).toBe(20);

      // Retrying with matching expectedPrice=650 succeeds
      const okBook = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2, expectedPrice: 650 });
      expect(okBook.status).toBe(201);
      expect(okBook.body.booking.totalPrice).toBe(1300);
    });
  });

  describe('Feature 2: Honest FOMO / Urgency & Time Labels', () => {
    const insertEventWithBookings = (opts: {
      seatsAvailable: number;
      hoursAhead?: number;
      bookings?: Array<{ tickets: number; status: 'confirmed' | 'cancelled'; hoursAgo: number }>;
    }) => {
      const eventId = crypto.randomUUID();
      const nowIso = isoFromNow(0);
      ctx.db
        .prepare(
          `INSERT INTO events (id, event_code, name, venue, category, date_time, ticket_price, seats_available, description, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          eventId,
          `URG-${eventId.slice(0, 6)}`,
          'Urgency Test Event',
          'Hall',
          'concert',
          isoFromNow(opts.hoursAhead ?? 24 * 10),
          100,
          opts.seatsAvailable,
          null,
          nowIso,
          nowIso
        );

      for (const b of opts.bookings ?? []) {
        const bkId = crypto.randomUUID();
        ctx.db
          .prepare(
            `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status, ticket_code)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            bkId,
            userId,
            eventId,
            b.tickets,
            b.tickets * 100,
            isoFromNow(-b.hoursAgo),
            b.status,
            `EVT-${bkId.slice(0, 4).toUpperCase()}-${bkId.slice(4, 8).toUpperCase()}`
          );
      }
      return eventId;
    };

    it('exposes tunable urgency constants and computes sold_out, almost_gone, selling_fast, filling_up, none boundaries accurately', async () => {
      expect(URGENCY_THRESHOLDS).toMatchObject({
        almostGoneSeats: 5,
        almostGoneRatio: 0.1,
        sellingFastRatio: 0.7,
        sellingFastBooked24h: 10,
        fillingUpRatio: 0.4,
      });

      // 1. sold_out (seats=0 beats selling_fast / almost_gone)
      const soldOutId = insertEventWithBookings({
        seatsAvailable: 0,
        bookings: [{ tickets: 20, status: 'confirmed', hoursAgo: 2 }],
      });

      // 2. almost_gone via <= 5 seats (exact boundary 5)
      const fiveLeftId = insertEventWithBookings({
        seatsAvailable: 5,
        bookings: [{ tickets: 5, status: 'confirmed', hoursAgo: 30 }],
      });

      // 3. almost_gone via exact <= 10% capacity (10 left of 100 capacity)
      const tenPctLeftId = insertEventWithBookings({
        seatsAvailable: 10,
        bookings: [{ tickets: 90, status: 'confirmed', hoursAgo: 30 }],
      });

      // 4. selling_fast via exact >= 70% sold ratio (70 confirmed, 30 left)
      const ratio70Id = insertEventWithBookings({
        seatsAvailable: 30,
        bookings: [{ tickets: 70, status: 'confirmed', hoursAgo: 48 }],
      });

      // 5. selling_fast via exact bookedLast24h >= 10 (even when sold ratio is low)
      const fast24hId = insertEventWithBookings({
        seatsAvailable: 100,
        bookings: [
          { tickets: 10, status: 'confirmed', hoursAgo: 12 },
          { tickets: 15, status: 'cancelled', hoursAgo: 2 }, // excluded!
          { tickets: 20, status: 'confirmed', hoursAgo: 26 }, // >24h excluded from 24h count!
        ],
      });

      // 6. filling_up via exact >= 40% sold ratio (40 confirmed, 60 left)
      const ratio40Id = insertEventWithBookings({
        seatsAvailable: 60,
        bookings: [{ tickets: 40, status: 'confirmed', hoursAgo: 40 }],
      });

      // 7. none (< 40% sold, > 5 seats, > 10% capacity, < 10 in 24h)
      const noneId = insertEventWithBookings({
        seatsAvailable: 70,
        bookings: [
          { tickets: 30, status: 'confirmed', hoursAgo: 40 },
          { tickets: 50, status: 'cancelled', hoursAgo: 1 },
        ],
      });

      const getUrgency = async (id: string) => {
        const res = await request(ctx.app)
          .get(`/api/events/${id}`)
          .set('Authorization', `Bearer ${userToken}`);
        expect(res.status).toBe(200);
        return res.body.event;
      };

      expect((await getUrgency(soldOutId)).urgency).toMatchObject({
        level: 'sold_out',
        label: 'Sold out',
        seatsLeft: 0,
        soldPercent: 100,
      });

      expect((await getUrgency(fiveLeftId)).urgency).toMatchObject({
        level: 'almost_gone',
        label: 'Only 5 left!',
        seatsLeft: 5,
      });

      expect((await getUrgency(tenPctLeftId)).urgency).toMatchObject({
        level: 'almost_gone',
        label: 'Only 10 left!',
        seatsLeft: 10,
        soldPercent: 90,
      });

      expect((await getUrgency(ratio70Id)).urgency).toMatchObject({
        level: 'selling_fast',
        label: 'Selling fast',
        soldPercent: 70,
      });

      expect((await getUrgency(fast24hId)).urgency).toMatchObject({
        level: 'selling_fast',
        label: 'Selling fast',
        bookedLast24h: 10,
      });

      expect((await getUrgency(ratio40Id)).urgency).toMatchObject({
        level: 'filling_up',
        label: 'Filling up',
        soldPercent: 40,
      });

      expect((await getUrgency(noneId)).urgency).toMatchObject({
        level: 'none',
        label: null,
        seatsLeft: 70,
        soldPercent: 30,
        bookedLast24h: 0,
      });
    });

    it('lowers urgency level when add-seats increases capacity and computes startsInLabel within 7 days', async () => {
      const eventId = insertEventWithBookings({
        seatsAvailable: 0,
        hoursAhead: 24 * 3, // Starts in 3 days
        bookings: [{ tickets: 10, status: 'confirmed', hoursAgo: 30 }],
      });

      const initial = await request(ctx.app)
        .get(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(initial.body.event.urgency.level).toBe('sold_out');
      expect(initial.body.event.startsInLabel).toBe('Starts in 3 days');

      // Admin adds 90 seats -> capacity=100, confirmed=10, sold=10% -> level becomes none
      const added = await request(ctx.app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 90 });
      expect(added.status).toBe(200);
      expect(added.body.event.urgency.level).toBe('none');
      expect(added.body.event.urgency.seatsLeft).toBe(90);

      // Today & tomorrow labels
      const todayId = insertEventWithBookings({ seatsAvailable: 20, hoursAhead: 4 });
      const tomorrowId = insertEventWithBookings({ seatsAvailable: 20, hoursAhead: 24 });
      const farId = insertEventWithBookings({ seatsAvailable: 20, hoursAhead: 24 * 9 });

      const todayEvt = await request(ctx.app)
        .get(`/api/events/${todayId}`)
        .set('Authorization', `Bearer ${userToken}`);
      const tomorrowEvt = await request(ctx.app)
        .get(`/api/events/${tomorrowId}`)
        .set('Authorization', `Bearer ${userToken}`);
      const farEvt = await request(ctx.app)
        .get(`/api/events/${farId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(todayEvt.body.event.startsInLabel).toBe('Starts today');
      expect(tomorrowEvt.body.event.startsInLabel).toBe('Starts tomorrow');
      expect(farEvt.body.event.startsInLabel).toBeNull();
    });
  });

  describe('Migration 004 Idempotency on Pre-004 Database', () => {
    it('upgrades existing pre-004 database cleanly without losing existing events or bookings', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-004-db-'));
      const dbPath = path.join(tmpDir, 'legacy.db');
      const db = new Database(dbPath);
      db.pragma('foreign_keys = ON');

      db.exec(`
        CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
        CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'USER', created_at TEXT NOT NULL);
        CREATE TABLE events (id TEXT PRIMARY KEY, event_code TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL, date_time TEXT NOT NULL, ticket_price REAL NOT NULL, seats_available INTEGER NOT NULL, description TEXT, address TEXT, latitude REAL, longitude REAL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
        CREATE TABLE event_performers (id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL, display_order INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE bookings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE, tickets INTEGER NOT NULL, total_price REAL NOT NULL, booked_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed');
      `);

      const now = isoFromNow(0);
      for (const id of [
        '001_initial_schema',
        '002_search_indexes_and_event_code_normalization',
        '003_event_details_performers_and_location',
      ]) {
        db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(id, now);
      }

      const uId = crypto.randomUUID();
      const eId = crypto.randomUUID();
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(uId, 'Bob', 'bob@example.com', 'hash', 'USER', now);
      db.prepare('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        eId, 'OLD-04', 'Pre-004 Show', 'Arena', 'concert', isoFromNow(48), 500, 10, null, null, null, null, now, now
      );
      db.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        crypto.randomUUID(), uId, eId, 2, 1000, isoFromNow(-2), 'confirmed'
      );

      // Run migration twice
      runMigrations(db, () => new Date(fixedNowMs));
      runMigrations(db, () => new Date(fixedNowMs));

      const repo = new EventRepository(db, () => new Date(fixedNowMs));
      const evt = repo.findById(eId);
      expect(evt).not.toBeNull();
      expect(evt?.originalPrice).toBeNull();
      expect(evt?.discountPercent).toBeNull();
      expect(evt?.urgency).toBeDefined();

      const bookedRow = db.prepare('SELECT total_price FROM bookings WHERE event_id = ?').get(eId) as {
        total_price: number;
      };
      expect(bookedRow.total_price).toBe(1000);

      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });
});
