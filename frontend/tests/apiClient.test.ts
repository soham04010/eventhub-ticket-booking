import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, ApiError } from '../src/api/client';

describe('apiClient error envelope mapping', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockErrorResponse(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> | null = null
  ) {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { code, message, details } }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  }

  it('maps EVENT_CODE_TAKEN to a user-friendly message and preserves code & details', async () => {
    mockErrorResponse(409, 'EVENT_CODE_TAKEN', 'Raw conflict message', {
      eventCode: 'EVT-99',
    });

    await expect(
      apiClient.createEvent('token', {
        eventCode: 'EVT-99',
        name: 'Test',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-06-01T18:00:00.000Z',
        ticketPrice: 20,
        seatsAvailable: 10,
      })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'EVENT_CODE_TAKEN',
      status: 409,
      details: { eventCode: 'EVT-99' },
      message: expect.stringMatching(/already in use/i),
    });
  });

  it('maps INSUFFICIENT_SEATS, EVENT_ALREADY_STARTED, BOOKING_ALREADY_CANCELLED, and ACCOUNT_LOCKED cleanly', async () => {
    mockErrorResponse(400, 'INSUFFICIENT_SEATS', 'Not enough', { available: 2 });
    let err: unknown;
    try {
      await apiClient.bookTickets('token', 'evt-1', 5);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toMatch(/2 seat\(s\) remain/i);

    mockErrorResponse(400, 'EVENT_ALREADY_STARTED', 'Started');
    await expect(apiClient.bookTickets('token', 'evt-1', 1)).rejects.toThrow(
      /already started/i
    );

    mockErrorResponse(400, 'BOOKING_ALREADY_CANCELLED', 'Cancelled');
    await expect(apiClient.cancelBooking('token', 'bk-1')).rejects.toThrow(
      /already been cancelled/i
    );

    mockErrorResponse(429, 'ACCOUNT_LOCKED', 'Locked', { retryAfterSeconds: 120 });
    await expect(
      apiClient.login({ email: 'a@b.com', password: 'wrong' })
    ).rejects.toThrow(/120 seconds/i);

    mockErrorResponse(400, 'VALIDATION_ERROR', 'Password must be at least 6 characters long');
    await expect(
      apiClient.register({ name: 'Alex', email: 'alex@example.com', password: '123' })
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: /at least 6 characters/i,
    });

    mockErrorResponse(404, 'USER_NOT_FOUND', 'No account');
    await expect(apiClient.me('token')).rejects.toThrow(/could not find an account/i);

    mockErrorResponse(400, 'INVALID_JSON', 'Unexpected token');
    await expect(
      apiClient.login({ email: 'a@b.com', password: 'pw' })
    ).rejects.toThrow(/unable to process/i);
  });
});
