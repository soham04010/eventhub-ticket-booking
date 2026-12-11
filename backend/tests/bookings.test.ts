import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TestContext } from './helpers/testApp';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Bookings & Seat Management API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let upcomingEventId: string;
  let pastEventId: string;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = ctx.createUserWithToken({ role: 'ADMIN', email: 'admin@test.com' }).token;
    userToken = ctx.createUserWithToken({ role: 'USER', email: 'alice@test.com' }).token;
    otherUserToken = ctx.createUserWithToken({ role: 'USER', email: 'bob@test.com' }).token;

    const upcomingRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BOOK-01',
        name: 'Symphony Gala',
        venue: 'City Concert Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 50,
        seatsAvailable: 10,
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-01',
        name: 'Yesterday Show',
        venue: 'Old Theater',
        category: 'theatre',
        dateTime: pastIso(1),
        ticketPrice: 30,
        seatsAvailable: 20,
      });
    pastEventId = pastRes.body.event.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('requires authentication (401)', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .send({ tickets: 2 });
      expect(res.status).toBe(401);
    });

    it('books tickets, calculates totalPrice, stores confirmed booking, and decrements seatsAvailable', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        eventId: upcomingEventId,
        tickets: 3,
        totalPrice: 150,
        status: 'confirmed',
      });
      expect(res.body.booking.id).toEqual(expect.any(String));
      expect(res.body.booking.bookedAt).toEqual(expect.any(String));
      expect(res.body.event.seatsAvailable).toBe(7);

      const eventRes = await request(ctx.app)
        .get(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventRes.body.event.seatsAvailable).toBe(7);
    });

    it('preserves historical booking totalPrice even if event ticketPrice changes later', async () => {
      const bookingRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(bookingRes.body.booking.totalPrice).toBe(100);

      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 120 });

      const myBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(100);
    });

    it('rejects invalid ticket counts (0, negative, float, non-numeric) without altering seatsAvailable', async () => {
      for (const badPayload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
        const res = await request(ctx.app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
      }

      const eventRes = await request(ctx.app)
        .get(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventRes.body.event.seatsAvailable).toBe(10);
    });

    it('rejects booking more tickets than seatsAvailable without changing seatsAvailable', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'INSUFFICIENT_SEATS',
        message: expect.stringMatching(/seat/i),
        details: expect.objectContaining({ requested: 11, available: 10 }),
      });

      const eventRes = await request(ctx.app)
        .get(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventRes.body.event.seatsAvailable).toBe(10);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'EVENT_ALREADY_STARTED',
        message: expect.stringMatching(/past|started/i),
        details: expect.objectContaining({ eventId: pastEventId }),
      });

      const eventRes = await request(ctx.app)
        .get(`/api/events/${pastEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventRes.body.event.seatsAvailable).toBe(20);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(ctx.app)
        .post('/api/events/non-existent/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and rejects non-admin users with 403', async () => {
      const userAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(userAttempt.status).toBe(403);

      const adminAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(adminAttempt.status).toBe(200);
      expect(adminAttempt.body.event.seatsAvailable).toBe(60);
    });

    it('rejects non-positive or fractional seat additions with 400', async () => {
      const zero = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(zero.status).toBe(400);

      const fraction = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5.5 });
      expect(fraction.status).toBe(400);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('returns only the logged-in user bookings with event details', async () => {
      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 4 });

      const aliceBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(aliceBookings.status).toBe(200);
      expect(aliceBookings.body.bookings).toHaveLength(1);
      expect(aliceBookings.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
      });
      expect(aliceBookings.body.bookings[0].event).toMatchObject({
        id: upcomingEventId,
        eventCode: 'BOOK-01',
        name: 'Symphony Gala',
      });
    });

    it('cancels a booking for its owner, returns seats, and blocks cancelling twice', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');

      const eventRes = await request(ctx.app)
        .get(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(eventRes.body.event.seatsAvailable).toBe(10);

      const secondCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body.error).toMatchObject({
        code: 'BOOKING_ALREADY_CANCELLED',
        message: expect.stringMatching(/already cancelled/i),
        details: expect.objectContaining({ bookingId }),
      });
    });

    it('prevents another user (even admin) from cancelling someone else booking (403)', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      const otherCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherCancel.status).toBe(403);
      expect(otherCancel.body.error.code).toBe('BOOKING_FORBIDDEN');

      const adminCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);
    });

    it('prevents cancelling a booking after the event has already started', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      // Simulate event start time moving into the past
      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: pastIso(1) });

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatchObject({
        code: 'EVENT_ALREADY_STARTED',
        message: expect.stringMatching(/started|passed/i),
      });
    });
  });

  describe('Concurrency Safety', () => {
    it('never oversells when 30 concurrent booking requests target an event with 5 seats', async () => {
      const limitedRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'RACE-05',
          name: 'Intimate Jazz Session',
          venue: 'Velvet Room',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 40,
          seatsAvailable: 5,
        });
      const limitedEventId = limitedRes.body.event.id as string;

      const server = ctx.app.listen(0);
      try {
        const responses = await Promise.all(
          Array.from({ length: 30 }, () =>
            request(server)
              .post(`/api/events/${limitedEventId}/book`)
              .set('Authorization', `Bearer ${userToken}`)
              .send({ tickets: 1 })
          )
        );

        const succeeded = responses.filter((r) => r.status === 201);
        const rejected = responses.filter((r) => r.status === 400);

        expect(succeeded).toHaveLength(5);
        expect(rejected).toHaveLength(25);
        for (const r of rejected) {
          expect(r.body.error.code).toBe('INSUFFICIENT_SEATS');
          expect(r.body.error.message).toMatch(/seat/i);
        }

        const eventRes = await request(server)
          .get(`/api/events/${limitedEventId}`)
          .set('Authorization', `Bearer ${userToken}`);
        expect(eventRes.body.event.seatsAvailable).toBe(0);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('restores seats only once under parallel double-cancel requests', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id as string;

      const server = ctx.app.listen(0);
      try {
        const cancelResponses = await Promise.all(
          Array.from({ length: 10 }, () =>
            request(server)
              .post(`/api/bookings/${bookingId}/cancel`)
              .set('Authorization', `Bearer ${userToken}`)
          )
        );

        const succeeded = cancelResponses.filter((r) => r.status === 200);
        const rejected = cancelResponses.filter((r) => r.status === 400);

        expect(succeeded).toHaveLength(1);
        expect(rejected).toHaveLength(9);
        for (const r of rejected) {
          expect(r.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
          expect(r.body.error.message).toMatch(/already cancelled/i);
        }

        const eventRes = await request(server)
          .get(`/api/events/${upcomingEventId}`)
          .set('Authorization', `Bearer ${userToken}`);
        expect(eventRes.body.event.seatsAvailable).toBe(10);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });
});
