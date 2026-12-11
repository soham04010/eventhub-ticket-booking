import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { expectNoAxeViolations } from './a11yHelper';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

describe('App Semantic Landmarks & Optimistic Cancellation with Rollback', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders semantic landmarks, aria-current nav, and rolls back optimistic cancel on API failure', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'valid-jwt');

    const cancelShouldFail = true;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method || 'GET';

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u1', name: 'Alex', email: 'alex@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/events') && method === 'GET') {
        return new Response(
          JSON.stringify({
            events: [
              {
                id: 'evt-1',
                eventCode: 'CON-01',
                name: 'Live Concert',
                venue: 'Arena',
                category: 'concert',
                dateTime: futureDate,
                ticketPrice: 50,
                seatsAvailable: 8,
                description: null,
              },
            ],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/me')) {
        return new Response(
          JSON.stringify({
            bookings: [
              {
                id: 'bk-1',
                userId: 'u1',
                eventId: 'evt-1',
                tickets: 2,
                totalPrice: 100,
                bookedAt: new Date().toISOString(),
                status: 'confirmed',
                event: {
                  id: 'evt-1',
                  eventCode: 'CON-01',
                  name: 'Live Concert',
                  venue: 'Arena',
                  category: 'concert',
                  dateTime: futureDate,
                  ticketPrice: 50,
                  seatsAvailable: 8,
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/bk-1/cancel') && method === 'POST') {
        if (cancelShouldFail) {
          return new Response(
            JSON.stringify({
              error: {
                code: 'EVENT_ALREADY_STARTED',
                message: 'Event has already started',
                details: null,
              },
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }

      return new Response('{}', { status: 404 });
    });

    const { container } = render(<App />);

    await screen.findByRole('heading', { name: /explore upcoming events/i });

    // Semantic landmarks & skip link
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument();

    const eventsTab = screen.getByRole('button', { name: /upcoming events/i });
    expect(eventsTab).toHaveAttribute('aria-current', 'page');

    await expectNoAxeViolations(container);

    // Switch to My Bookings
    await user.click(screen.getByRole('button', { name: /my bookings/i }));
    await screen.findByText('Live Concert');

    // Attempt cancel -> confirm -> fails -> rolls back to 'confirmed' and shows error toast
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/already started/i);
    });
    // Rollback verified: booking remains confirmed and Cancel Booking button is back
    expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();
  });
});
