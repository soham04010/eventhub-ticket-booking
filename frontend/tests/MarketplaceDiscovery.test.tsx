import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { EventCard } from '../src/components/EventCard';
import { EventsDashboard } from '../src/components/EventsDashboard';
import { EventItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
const inFiveDays = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const inTenDays = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const discoveryEvents: EventItem[] = [
  {
    id: 'evt-late',
    eventCode: 'SPO-10',
    name: 'Championship Finals',
    venue: 'Olympic Stadium',
    category: 'sports',
    dateTime: inTenDays,
    ticketPrice: 95,
    seatsAvailable: 11,
    description: 'Finals night',
  },
  {
    id: 'evt-soon',
    eventCode: 'CON-02',
    name: 'Harbor Acoustic Evening',
    venue: 'Pier Stage',
    category: 'concert',
    dateTime: inTwoDays,
    ticketPrice: 55,
    seatsAvailable: 10,
    description: 'Soonest show',
  },
  {
    id: 'evt-mid',
    eventCode: 'CNF-05',
    name: 'Cloud Architecture Forum',
    venue: 'Tech Center',
    category: 'conference',
    dateTime: inFiveDays,
    ticketPrice: 120,
    seatsAvailable: 4,
    description: 'Keynote day',
  },
  {
    id: 'evt-past',
    eventCode: 'THE-99',
    name: 'Earlier Stage Play',
    venue: 'Old Theatre',
    category: 'theatre',
    dateTime: pastDate,
    ticketPrice: 40,
    seatsAvailable: 8,
    description: 'Already started',
  },
];

describe('Marketplace Discovery Below Hero', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders truthful trust strip, clickable category tiles, and Happening soon scroll-snap carousel', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();

    const { container } = render(
      <EventsDashboard
        events={discoveryEvents}
        loading={false}
        onSearch={onSearch}
        onBookTickets={vi.fn()}
      />
    );

    // Truthful static trust strip
    expect(screen.getByText(/instant confirmation/i)).toBeInTheDocument();
    expect(
      screen.getByText(/free cancellation until the event starts/i)
    ).toBeInTheDocument();

    // Category tiles with lucide icons
    const categoryRegion = screen.getByRole('region', { name: /browse by category/i });
    const sportsTile = within(categoryRegion).getByRole('button', { name: /sports/i });
    expect(sportsTile.querySelector('svg')).toBeTruthy();

    await user.click(sportsTile);
    expect(onSearch).toHaveBeenCalledWith(expect.objectContaining({ category: 'sports' }));

    // Happening soon horizontal scroll-snap carousel shows upcoming events chronologically (excludes past)
    const carouselRegion = screen.getByRole('region', { name: /happening soon/i });
    expect(carouselRegion).toBeInTheDocument();
    const track = within(carouselRegion).getByTestId('happening-soon-track');
    expect(track.className).toContain('snap-x');

    const carouselTitles = within(carouselRegion)
      .getAllByRole('heading', { level: 3 })
      .map((el) => el.textContent);
    expect(carouselTitles).toEqual([
      'Harbor Acoustic Evening',
      'Cloud Architecture Forum',
      'Championship Finals',
    ]);
    expect(within(carouselRegion).queryByText('Earlier Stage Play')).not.toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it('renders SVG category cover art (no photos), "per ticket" price, and "Only N seats left" badge only when 1 <= seats <= 10', () => {
    const { rerender } = render(
      <EventCard event={discoveryEvents[1]} onBookClick={vi.fn()} />
    );

    // SVG pattern cover art present, zero external/fake <img> photos
    expect(screen.getByTestId('category-cover-concert').querySelector('svg')).toBeTruthy();
    expect(document.querySelectorAll('img')).toHaveLength(0);

    // Bold price with "per ticket"
    expect(screen.getByText('$55.00')).toBeInTheDocument();
    expect(screen.getByText(/per ticket/i)).toBeInTheDocument();

    // Exact boundary: seatsAvailable === 10 shows "Only 10 seats left"
    expect(screen.getByText(/only 10 seats left/i)).toBeInTheDocument();

    // seatsAvailable === 11 -> badge MUST NOT appear
    rerender(<EventCard event={discoveryEvents[0]} onBookClick={vi.fn()} />);
    expect(screen.queryByText(/only \d+ seats? left/i)).not.toBeInTheDocument();

    // seatsAvailable === 0 -> "Sold Out", no "Only 0 seats left"
    rerender(
      <EventCard
        event={{ ...discoveryEvents[0], seatsAvailable: 0 }}
        onBookClick={vi.fn()}
      />
    );
    expect(screen.queryByText(/only \d+ seats? left/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('renders error state with retry callback and executes retry click', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { container } = render(
      <EventsDashboard
        events={[]}
        loading={false}
        error="Unable to load upcoming events right now."
        onRetry={onRetry}
        onSearch={vi.fn()}
        onBookTickets={vi.fn()}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/unable to load upcoming events/i);

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await expectNoAxeViolations(container);
  });

  it('clicking a category tile in App filters via /api/events/search and updates URL query params', async () => {
    const user = userEvent.setup();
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

      if (url.includes('/events/search')) {
        return new Response(
          JSON.stringify({
            events: [discoveryEvents[0]],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/events')) {
        return new Response(
          JSON.stringify({
            events: discoveryEvents,
            pagination: { page: 1, limit: 20, total: 4, totalPages: 1 },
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

    await screen.findByRole('region', { name: /browse by category/i });
    const categoryRegion = screen.getByRole('region', { name: /browse by category/i });
    await user.click(within(categoryRegion).getByRole('button', { name: /sports/i }));

    await screen.findByRole('heading', { name: /search results/i });
    expect(window.location.pathname).toBe('/results');
    expect(new URLSearchParams(window.location.search).get('category')).toBe('sports');
    expect(fetchedUrls.some((u) => u.includes('/api/events/search?category=sports'))).toBe(true);
  });
});
