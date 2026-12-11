import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestContext, TestContext } from './helpers/testApp';

describe('UTC ISO-8601 Normalization & Injectable Clock Boundaries', () => {
  let ctx: TestContext | null = null;

  afterEach(() => {
    ctx?.cleanup();
    ctx = null;
  });

  describe('UTC ISO-8601 Normalization', () => {
    it('normalizes offset and naive ISO datetimes to canonical UTC ISO-8601 strings', async () => {
      const currentNow = new Date('2027-06-01T00:00:00.000Z');
      ctx = createTestContext({ clock: () => currentNow });
      const adminToken = ctx.createUserWithToken({ role: 'ADMIN' }).token;
      const userToken = ctx.createUserWithToken({ role: 'USER' }).token;

      // +05:30 offset: 2027-06-15T23:30:00+05:30 === 2027-06-15T18:00:00.000Z
      const offsetRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TZ-01',
          name: 'Offset Event',
          venue: 'UTC Hall',
          category: 'conference',
          dateTime: '2027-06-15T23:30:00+05:30',
          ticketPrice: 50,
          seatsAvailable: 20,
        });

      expect(offsetRes.status).toBe(201);
      expect(offsetRes.body.event.dateTime).toBe('2027-06-15T18:00:00.000Z');

      // Naive ISO without offset must normalize deterministically as UTC (independent of server TZ)
      const naiveRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TZ-02',
          name: 'Naive UTC Event',
          venue: 'UTC Hall',
          category: 'conference',
          dateTime: '2027-06-16T12:30:00',
          ticketPrice: 60,
          seatsAvailable: 20,
        });

      expect(naiveRes.status).toBe(201);
      expect(naiveRes.body.event.dateTime).toBe('2027-06-16T12:30:00.000Z');

      // Search with offset query parameters normalizes to UTC range accurately
      const searchRes = await request(ctx.app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent('2027-06-15T23:00:00+05:30')}&endDate=${encodeURIComponent('2027-06-16T00:00:00+05:30')}`
        )
        .set('Authorization', `Bearer ${userToken}`);

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.events).toHaveLength(1);
      expect(searchRes.body.events[0].eventCode).toBe('TZ-01');
    });

    it('rejects impossible calendar dates such as Feb 30', async () => {
      ctx = createTestContext({ clock: () => new Date('2027-06-01T00:00:00.000Z') });
      const adminToken = ctx.createUserWithToken({ role: 'ADMIN' }).token;

      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-DATE',
          name: 'Impossible Date',
          venue: 'Hall',
          category: 'concert',
          dateTime: '2027-02-30T10:00:00Z',
          ticketPrice: 20,
          seatsAvailable: 10,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('Event-Started Boundary Conditions via Injectable Clock', () => {
    it('handles one second before, exact start second (now == start), and one second after deterministically', async () => {
      const eventStart = '2027-06-15T18:00:00.000Z';
      let currentNow = new Date('2027-06-15T17:59:59.000Z'); // 1 second before start
      ctx = createTestContext({ clock: () => currentNow });

      const adminToken = ctx.createUserWithToken({ role: 'ADMIN' }).token;
      const userToken = ctx.createUserWithToken({ role: 'USER' }).token;

      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BOUND-01',
          name: 'Boundary Show',
          venue: 'Clock Arena',
          category: 'concert',
          dateTime: eventStart,
          ticketPrice: 40,
          seatsAvailable: 10,
        });
      const eventId = created.body.event.id as string;

      // 1) One second BEFORE start: listed as upcoming, booking & cancellation succeed
      const listBefore = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listBefore.body.events.map((e: { id: string }) => e.id)).toContain(eventId);

      const bookBefore = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(bookBefore.status).toBe(201);
      expect(bookBefore.body.booking.bookedAt).toBe('2027-06-15T17:59:59.000Z');

      const cancelBefore = await request(ctx.app)
        .post(`/api/bookings/${bookBefore.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelBefore.status).toBe(200);

      // Book again while still 1s before start so we can test cancellation at exact start & 1s after
      const activeBooking = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(activeBooking.status).toBe(201);
      const activeBookingId = activeBooking.body.booking.id as string;

      // 2) EXACT start time (now == start time): NOT upcoming, booking & cancellation rejected
      currentNow = new Date('2027-06-15T18:00:00.000Z');

      const listAtStart = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listAtStart.body.events.map((e: { id: string }) => e.id)).not.toContain(eventId);

      const bookAtStart = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(bookAtStart.status).toBe(400);

      const cancelAtStart = await request(ctx.app)
        .post(`/api/bookings/${activeBookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelAtStart.status).toBe(400);

      // 3) One second AFTER start: NOT upcoming, booking & cancellation rejected
      currentNow = new Date('2027-06-15T18:00:01.000Z');

      const listAfter = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listAfter.body.events.map((e: { id: string }) => e.id)).not.toContain(eventId);

      const bookAfter = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(bookAfter.status).toBe(400);

      const cancelAfter = await request(ctx.app)
        .post(`/api/bookings/${activeBookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelAfter.status).toBe(400);
    });
  });
});
