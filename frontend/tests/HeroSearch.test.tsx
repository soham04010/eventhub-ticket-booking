import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { EventFilters } from '../src/components/EventFilters';
import { expectNoAxeViolations } from './a11yHelper';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

describe('Hero Floating Search Card & URL Query-String Navigation', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders What, Where, Category pill selector, Date range, Max price, collapsible mobile filters, and Search Events CTA', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();

    const { container } = render(<EventFilters onSearch={onSearch} />);

    await user.type(screen.getByLabelText(/^what$/i), 'Midnight Synthwave');
    await user.type(screen.getByLabelText(/^where$/i), 'Skyline');

    const concertPill = screen.getByRole('button', { name: /^concert$/i });
    expect(concertPill).toHaveAttribute('aria-pressed', 'false');
    await user.click(concertPill);
    expect(concertPill).toHaveAttribute('aria-pressed', 'true');

    await user.type(screen.getByLabelText(/from date/i), '2027-01-10');
    await user.type(screen.getByLabelText(/to date/i), '2027-01-20');
    await user.type(screen.getByLabelText(/max price/i), '120');

    // Mobile compact filter collapse toggle
    const moreFiltersBtn = screen.getByRole('button', { name: /more filters/i });
    expect(moreFiltersBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(moreFiltersBtn);
    expect(moreFiltersBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: /search events/i }));

    expect(onSearch).toHaveBeenCalledWith({
      name: 'Midnight Synthwave',
      venue: 'Skyline',
      category: 'concert',
      startDate: '2027-01-10',
      endDate: '2027-01-20',
      maxPrice: '120',
    });

    await expectNoAxeViolations(container);
  });

  it('submitting Search Events calls real /api/events/search endpoint and navigates to /results with URL query params', async () => {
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
            events: [
              {
                id: 'evt-match',
                eventCode: 'CON-99',
                name: 'Midnight Synthwave Live',
                venue: 'Skyline Arena',
                category: 'concert',
                dateTime: futureDate,
                ticketPrice: 95,
                seatsAvailable: 18,
                description: 'Filtered live result',
              },
            ],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/events')) {
        return new Response(
          JSON.stringify({
            events: [
              {
                id: 'evt-initial',
                eventCode: 'CNF-01',
                name: 'Initial Upcoming Event',
                venue: 'Expo Hall',
                category: 'conference',
                dateTime: futureDate,
                ticketPrice: 150,
                seatsAvailable: 40,
                description: null,
              },
            ],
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

    const { container } = render(<App />);

    await screen.findAllByText('Initial Upcoming Event');

    await user.type(screen.getByLabelText(/^what$/i), 'Synthwave');
    await user.type(screen.getByLabelText(/^where$/i), 'Skyline');
    await user.click(screen.getByRole('button', { name: /^concert$/i }));
    await user.type(screen.getByLabelText(/from date/i), '2027-02-01');
    await user.type(screen.getByLabelText(/to date/i), '2027-02-15');
    await user.type(screen.getByLabelText(/max price/i), '120');

    await user.click(screen.getByRole('button', { name: /search events/i }));

    await screen.findByRole('heading', { name: /search results/i });
    await screen.findByText('Midnight Synthwave Live');

    expect(window.location.pathname).toBe('/results');
    const searchParams = new URLSearchParams(window.location.search);
    expect(searchParams.get('name')).toBe('Synthwave');
    expect(searchParams.get('venue')).toBe('Skyline');
    expect(searchParams.get('category')).toBe('concert');
    expect(searchParams.get('startDate')).toBe('2027-02-01');
    expect(searchParams.get('endDate')).toBe('2027-02-15');
    expect(searchParams.get('maxPrice')).toBe('120');

    const matchingApiCall = fetchedUrls.find((u) => u.includes('/api/events/search?'));
    expect(matchingApiCall).toBeDefined();
    expect(matchingApiCall).toContain('name=Synthwave');
    expect(matchingApiCall).toContain('venue=Skyline');
    expect(matchingApiCall).toContain('category=concert');
    expect(matchingApiCall).toContain('startDate=2027-02-01');
    expect(matchingApiCall).toContain('endDate=2027-02-15');
    expect(matchingApiCall).toContain('maxPrice=120');

    // Light/dark theme toggle from App shell works seamlessly
    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(localStorage.getItem('passharbor_theme')).toBe('dark');
    });

    await expectNoAxeViolations(container);
  });

  it('hydrates initial /results query params directly into real search API call', async () => {
    window.history.replaceState({}, '', '/results?name=Jazz&category=concert');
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
            events: [
              {
                id: 'evt-jazz',
                eventCode: 'CON-77',
                name: 'Midnight Jazz Quartet',
                venue: 'Blue Note Hall',
                category: 'concert',
                dateTime: futureDate,
                ticketPrice: 70,
                seatsAvailable: 12,
                description: null,
              },
            ],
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

      return new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(<App />);

    await screen.findByRole('heading', { name: /search results/i });
    await screen.findByText('Midnight Jazz Quartet');

    expect(
      fetchedUrls.some((u) => u.includes('/api/events/search?name=Jazz&category=concert'))
    ).toBe(true);
    expect(screen.getByLabelText(/^what$/i)).toHaveValue('Jazz');
    expect(screen.getByRole('button', { name: /^concert$/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
