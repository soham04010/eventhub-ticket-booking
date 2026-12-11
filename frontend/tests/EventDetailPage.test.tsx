import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { BookingItem, EventItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CON-101',
  name: 'Midnight Synthwave Live',
  venue: 'Skyline Amphitheatre',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 65,
  seatsAvailable: 3,
  description: 'An immersive electronic music and laser light experience.',
};

describe('Event Detail Page (/events/:id)', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('enforces stepper limits (1..seatsAvailable), shows live price breakdown, venue, and cancellation rules', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );

    expect(screen.getByTestId('category-cover-concert')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: /midnight synthwave live/i })
    ).toBeInTheDocument();
    expect(screen.getAllByText('Skyline Amphitheatre').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/cancellation policy/i)).toBeInTheDocument();
    expect(screen.getByText(/3 seats? left/i)).toBeInTheDocument();

    const decreaseBtn = screen.getByRole('button', { name: /decrease tickets/i });
    const increaseBtn = screen.getByRole('button', { name: /increase tickets/i });

    expect(decreaseBtn).toBeDisabled();
    expect(increaseBtn).toBeEnabled();
    expect(screen.getByText(/\$65\.00 × 1 ticket/i)).toBeInTheDocument();
    const bookingAside = screen.getByRole('complementary', {
      name: /ticket booking summary/i,
    });
    expect(within(bookingAside).getAllByText('$65.00').length).toBeGreaterThanOrEqual(1);

    await user.click(increaseBtn);
    expect(decreaseBtn).toBeEnabled();
    expect(increaseBtn).toBeEnabled();
    expect(screen.getByText(/\$65\.00 × 2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('$130.00')).toBeInTheDocument();

    await user.click(increaseBtn);
    // Reached max = 3 seatsAvailable -> increase must disable
    expect(increaseBtn).toBeDisabled();
    expect(screen.getByText(/\$65\.00 × 3 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('$195.00')).toBeInTheDocument();

    await user.click(decreaseBtn);
    expect(increaseBtn).toBeEnabled();
    expect(screen.getByText('$130.00')).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it('disables stepper and Book button with clear reasons for Sold out and Event has started', async () => {
    const onBookTickets = vi.fn();

    const { rerender, container } = render(
      <EventDetailPage
        event={{ ...sampleEvent, seatsAvailable: 0 }}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={onBookTickets}
        onGoToMyBookings={vi.fn()}
      />
    );

    const soldOutBtn = screen.getByRole('button', { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();
    expect(soldOutBtn).toHaveAttribute('title', 'Sold out');
    expect(screen.getByRole('button', { name: /increase tickets/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /decrease tickets/i })).toBeDisabled();
    expect(screen.getByText(/0 seats? left/i)).toBeInTheDocument();

    await expectNoAxeViolations(container);

    rerender(
      <EventDetailPage
        event={{ ...sampleEvent, dateTime: pastDate, seatsAvailable: 12 }}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={onBookTickets}
        onGoToMyBookings={vi.fn()}
      />
    );

    const startedBtn = screen.getByRole('button', { name: /event has started/i });
    expect(startedBtn).toBeDisabled();
    expect(startedBtn).toHaveAttribute('title', 'Event has started');
    expect(screen.getByRole('button', { name: /increase tickets/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /decrease tickets/i })).toBeDisabled();
  });

  it('shows booking confirmation with reference, total paid, and My Bookings link after successful booking', async () => {
    const user = userEvent.setup();
    const onGoToMyBookings = vi.fn();
    const bookingResult: { booking: BookingItem; event: EventItem } = {
      booking: {
        id: 'bk-ref-2027',
        userId: 'u-1',
        eventId: 'evt-1',
        tickets: 2,
        totalPrice: 130,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        event: {
          id: 'evt-1',
          eventCode: 'CON-101',
          name: 'Midnight Synthwave Live',
          venue: 'Skyline Amphitheatre',
          category: 'concert',
          dateTime: futureDate,
          ticketPrice: 65,
          seatsAvailable: 1,
        },
      },
      event: { ...sampleEvent, seatsAvailable: 1 },
    };

    const onBookTickets = vi.fn().mockResolvedValue(bookingResult);

    render(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={onBookTickets}
        onGoToMyBookings={onGoToMyBookings}
      />
    );

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(onBookTickets).toHaveBeenCalledWith('evt-1', 2);

    const confirmation = await screen.findByRole('status');
    expect(within(confirmation).getByText(/bk-ref-2027/i)).toBeInTheDocument();
    expect(within(confirmation).getByText('$130.00')).toBeInTheDocument();

    await user.click(within(confirmation).getByRole('button', { name: /my bookings/i }));
    expect(onGoToMyBookings).toHaveBeenCalledTimes(1);
  });

  it('hydrates /events/:id from real GET /api/events/:id endpoint and navigates from /events cards while preserving list Book button', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/events');
    localStorage.setItem('eventpulse_token', 'valid-jwt');
    const fetchedUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      fetchedUrls.push(url);

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u1', name: 'Alex', email: 'alex@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/events/evt-1')) {
        return new Response(JSON.stringify({ event: sampleEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('/events')) {
        return new Response(
          JSON.stringify({
            events: [sampleEvent],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/me')) {
        return new Response(JSON.stringify({ bookings: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('{}', { status: 404 });
    });

    render(<App />);

    // On /events list card: Book button remains visible AND title/details link navigates to /events/evt-1
    await screen.findByRole('button', { name: /book tickets for midnight synthwave live/i });
    const detailLink = screen.getByRole('link', { name: /midnight synthwave live/i });
    await user.click(detailLink);

    await screen.findByText(/cancellation policy/i);
    expect(window.location.pathname).toBe('/events/evt-1');
    expect(fetchedUrls.some((u) => u.endsWith('/api/events/evt-1'))).toBe(true);
  });
});
