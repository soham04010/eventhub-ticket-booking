import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TestContext } from './helpers/testApp';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API (/api/events)', () => {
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

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated requests to all event endpoints with 401', async () => {
      expect((await request(ctx.app).get('/api/events')).status).toBe(401);
      expect((await request(ctx.app).get('/api/events/search')).status).toBe(401);
      expect((await request(ctx.app).post('/api/events').send({})).status).toBe(401);
      expect((await request(ctx.app).put('/api/events/123').send({})).status).toBe(401);
      expect((await request(ctx.app).delete('/api/events/123')).status).toBe(401);
    });

    it('rejects non-admin users on POST, PUT, DELETE event routes with 403', async () => {
      const postRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-100',
          name: 'Rock Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 100,
        });
      expect(postRes.status).toBe(403);
      expect(postRes.body.error.code).toBe('ADMIN_REQUIRED');

      const putRes = await request(ctx.app)
        .put('/api/events/some-id')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated' });
      expect(putRes.status).toBe(403);

      const delRes = await request(ctx.app)
        .delete('/api/events/some-id')
        .set('Authorization', `Bearer ${userToken}`);
      expect(delRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows admin to create an event with all required fields', async () => {
      const payload = {
        eventCode: 'CON-2027-01',
        name: 'Neon Echoes Live',
        venue: 'Grand Civic Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 75.5,
        seatsAvailable: 250,
        description: 'Electronic symphony night',
      };

      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CON-2027-01',
        name: 'Neon Echoes Live',
        venue: 'Grand Civic Hall',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 250,
      });
      expect(res.body.event.id).toEqual(expect.any(String));
    });

    it('rejects duplicate eventCode (case-insensitive) with 409', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-01',
          name: 'Tech Summit',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: futureIso(7),
          ticketPrice: 120,
          seatsAvailable: 300,
        });

      const duplicate = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'conf-01',
          name: 'Another Summit',
          venue: 'Other Hall',
          category: 'conference',
          dateTime: futureIso(14),
          ticketPrice: 90,
          seatsAvailable: 100,
        });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatchObject({
        code: 'EVENT_CODE_TAKEN',
        message: expect.stringMatching(/event code/i),
        details: expect.objectContaining({ eventCode: 'conf-01' }),
      });
    });

    it('rejects invalid price, negative/fractional seats, or missing fields with 400', async () => {
      const badSeats = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-01',
          name: 'Bad Seats',
          venue: 'Hall',
          category: 'theatre',
          dateTime: futureIso(3),
          ticketPrice: 20,
          seatsAvailable: 10.5,
        });
      expect(badSeats.status).toBe(400);

      const badPrice = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'BAD-02',
          name: 'Bad Price',
          venue: 'Hall',
          category: 'theatre',
          dateTime: futureIso(3),
          ticketPrice: -5,
          seatsAvailable: 10,
        });
      expect(badPrice.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically by dateTime', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PAST-01',
          name: 'Past Gala',
          venue: 'Old Hall',
          category: 'theatre',
          dateTime: pastIso(2),
          ticketPrice: 40,
          seatsAvailable: 50,
        });

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-02',
          name: 'Later Show',
          venue: 'Stadium',
          category: 'sports',
          dateTime: futureIso(20),
          ticketPrice: 80,
          seatsAvailable: 500,
        });

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'FUT-01',
          name: 'Earlier Show',
          venue: 'Theater',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 45,
          seatsAvailable: 120,
        });

      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('FUT-01');
      expect(res.body.events[1].eventCode).toBe('FUT-02');
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
      });
    });

    it('supports pagination, sorting, and total count on GET /api/events', async () => {
      const items = [
        { eventCode: 'PG-1', name: 'Bravo', venue: 'V1', category: 'concert', dateTime: futureIso(2), ticketPrice: 100, seatsAvailable: 50 },
        { eventCode: 'PG-2', name: 'Alpha', venue: 'V2', category: 'concert', dateTime: futureIso(4), ticketPrice: 25, seatsAvailable: 200 },
        { eventCode: 'PG-3', name: 'Delta', venue: 'V3', category: 'sports', dateTime: futureIso(6), ticketPrice: 75, seatsAvailable: 10 },
        { eventCode: 'PG-4', name: 'Charlie', venue: 'V4', category: 'theatre', dateTime: futureIso(8), ticketPrice: 50, seatsAvailable: 80 },
      ];
      for (const item of items) {
        await request(ctx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(item);
      }

      const page2 = await request(ctx.app)
        .get('/api/events?page=2&limit=2&sortBy=ticketPrice&sortOrder=desc')
        .set('Authorization', `Bearer ${userToken}`);

      expect(page2.status).toBe(200);
      expect(page2.body.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 4,
        totalPages: 2,
      });
      expect(page2.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'PG-4',
        'PG-2',
      ]);

      const byName = await request(ctx.app)
        .get('/api/events?sortBy=name&sortOrder=asc&limit=2&page=1')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.body.events.map((e: { name: string }) => e.name)).toEqual([
        'Alpha',
        'Bravo',
      ]);
    });

    it('rejects invalid pagination and sorting query params with 400 VALIDATION_ERROR', async () => {
      for (const badQuery of [
        'page=0',
        'page=-1',
        'page=abc',
        'limit=0',
        'limit=101',
        'sortBy=passwordHash',
        'sortOrder=random',
      ]) {
        const res = await request(ctx.app)
          .get(`/api/events?${badQuery}`)
          .set('Authorization', `Bearer ${userToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const samples = [
        {
          eventCode: 'SRCH-01',
          name: 'Jazz Under Stars',
          venue: 'Blue Note Rooftop',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 35,
          seatsAvailable: 80,
        },
        {
          eventCode: 'SRCH-02',
          name: 'Cloud Architecture Conf',
          venue: 'Metro Convention Center',
          category: 'conference',
          dateTime: futureIso(15),
          ticketPrice: 199,
          seatsAvailable: 200,
        },
        {
          eventCode: 'SRCH-03',
          name: 'Championship Finals',
          venue: 'National Arena',
          category: 'sports',
          dateTime: futureIso(25),
          ticketPrice: 95,
          seatsAvailable: 1000,
        },
      ];

      for (const sample of samples) {
        await request(ctx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(sample);
      }
    });

    it('filters by name, venue, and category', async () => {
      const byName = await request(ctx.app)
        .get('/api/events/search?name=Jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('SRCH-01');

      const byVenue = await request(ctx.app)
        .get('/api/events/search?venue=Convention')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('SRCH-02');

      const byCategory = await request(ctx.app)
        .get('/api/events/search?category=sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('SRCH-03');
    });

    it('filters by comma-separated categories and excludes sold-out events when hideSoldOut=true', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SRCH-04',
          name: 'Sold Out Acoustic',
          venue: 'Pier Lounge',
          category: 'concert',
          dateTime: futureIso(8),
          ticketPrice: 40,
          seatsAvailable: 0,
        });

      const multiCat = await request(ctx.app)
        .get('/api/events/search?category=concert,sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(multiCat.status).toBe(200);
      expect(multiCat.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-01',
        'SRCH-04',
        'SRCH-03',
      ]);
      expect(multiCat.body.pagination.total).toBe(3);

      const hideSoldOut = await request(ctx.app)
        .get('/api/events/search?category=concert,sports&hideSoldOut=true')
        .set('Authorization', `Bearer ${userToken}`);
      expect(hideSoldOut.status).toBe(200);
      expect(hideSoldOut.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-01',
        'SRCH-03',
      ]);
      expect(hideSoldOut.body.pagination.total).toBe(2);

      const listHideSoldOut = await request(ctx.app)
        .get('/api/events?hideSoldOut=true')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listHideSoldOut.status).toBe(200);
      expect(
        listHideSoldOut.body.events.some(
          (e: { eventCode: string }) => e.eventCode === 'SRCH-04'
        )
      ).toBe(false);
    });

    it('filters by price range and date range', async () => {
      const byPrice = await request(ctx.app)
        .get('/api/events/search?minPrice=50&maxPrice=150')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('SRCH-03');

      const start = futureIso(10);
      const end = futureIso(20);
      const byDate = await request(ctx.app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe('SRCH-02');
      expect(byDate.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('paginates and sorts search results with filtered total count', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SRCH-04',
          name: 'Symphonic Jazz Night',
          venue: 'Grand Hall',
          category: 'concert',
          dateTime: futureIso(7),
          ticketPrice: 85,
          seatsAvailable: 120,
        });

      const res = await request(ctx.app)
        .get('/api/events/search?category=concert&page=2&limit=1&sortBy=ticketPrice&sortOrder=desc')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.pagination).toEqual({
        page: 2,
        limit: 1,
        total: 2,
        totalPages: 2,
      });
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-01');
    });

    it('rejects invalid pagination, price, or date filters on /api/events/search', async () => {
      for (const badQuery of [
        'category=concert&sortBy=invalidCol',
        'minPrice=-10',
        'maxPrice=notANumber',
        'startDate=not-a-date',
      ]) {
        const res = await request(ctx.app)
          .get(`/api/events/search?${badQuery}`)
          .set('Authorization', `Bearer ${userToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('supports date-only YYYY-MM-DD search bounds covering the full UTC day', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DAY-01',
          name: 'Midday Workshop',
          venue: 'Studio',
          category: 'workshop',
          dateTime: '2028-05-10T14:00:00.000Z',
          ticketPrice: 40,
          seatsAvailable: 25,
        });

      const res = await request(ctx.app)
        .get('/api/events/search?startDate=2028-05-10&endDate=2028-05-10')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toContain('DAY-01');
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    let eventId1: string;
    let eventId2: string;

    beforeEach(async () => {
      const res1 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-01',
          name: 'Hamlet',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: futureIso(8),
          ticketPrice: 60,
          seatsAvailable: 150,
        });
      eventId1 = res1.body.event.id;

      const res2 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-02',
          name: 'Macbeth',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: futureIso(9),
          ticketPrice: 65,
          seatsAvailable: 150,
        });
      eventId2 = res2.body.event.id;
    });

    it('updates event details including description and allows keeping its own eventCode', async () => {
      const res = await request(ctx.app)
        .put(`/api/events/${eventId1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-01',
          name: 'Hamlet Special Edition',
          ticketPrice: 70,
          description: 'Updated stage production',
        });

      expect(res.status).toBe(200);
      expect(res.body.event.name).toBe('Hamlet Special Edition');
      expect(res.body.event.ticketPrice).toBe(70);
      expect(res.body.event.description).toBe('Updated stage production');
    });

    it('returns 200 for existing event and 404 EVENT_NOT_FOUND for unknown ID on GET /api/events/:id', async () => {
      const found = await request(ctx.app)
        .get(`/api/events/${eventId1}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(found.status).toBe(200);
      expect(found.body.event.id).toBe(eventId1);

      const missing = await request(ctx.app)
        .get('/api/events/non-existent-id')
        .set('Authorization', `Bearer ${userToken}`);
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('rejects updating an eventCode to one belonging to another event with 409', async () => {
      const res = await request(ctx.app)
        .put(`/api/events/${eventId1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-02',
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'EVENT_CODE_TAKEN',
        message: expect.stringMatching(/event code/i),
        details: expect.objectContaining({ eventCode: 'UPD-02' }),
      });
    });

    it('returns 404 when updating or deleting a non-existent event', async () => {
      const upd = await request(ctx.app)
        .put('/api/events/non-existent')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost' });
      expect(upd.status).toBe(404);
      expect(upd.body.error.code).toBe('EVENT_NOT_FOUND');

      const del = await request(ctx.app)
        .delete('/api/events/non-existent')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(del.status).toBe(404);
    });

    it('deletes an existing event and removes it from listings', async () => {
      const del = await request(ctx.app)
        .delete(`/api/events/${eventId2}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(del.status).toBe(200);

      const list = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(list.body.events.map((e: { id: string }) => e.id)).not.toContain(eventId2);
    });
  });
});
