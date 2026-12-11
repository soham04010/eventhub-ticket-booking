import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { EventsResultsPage } from '../src/components/EventsResultsPage';
import { EventItem, PaginationMeta } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const future1 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
const future2 = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();

const resultEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'CON-01',
    name: 'Midnight Synthwave Live',
    venue: 'Skyline Arena',
    category: 'concert',
    dateTime: future1,
    ticketPrice: 65,
    seatsAvailable: 6,
    description: 'Live synth show',
  },
  {
    id: 'evt-2',
    eventCode: 'SPO-02',
    name: 'City Championship Match',
    venue: 'Olympic Dome',
    category: 'sports',
    dateTime: future2,
    ticketPrice: 120,
    seatsAvailable: 0,
    description: 'Finals night',
  },
];

const defaultPagination: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 2,
  totalPages: 1,
};

describe('Events Results Page (/events)', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders left filter sidebar, top sort tabs, horizontal result cards, active chips, and handles chip removal + Clear all', async () => {
    const user = userEvent.setup();
    const onParamsChange = vi.fn();

    const { container } = render(
      <EventsResultsPage
        events={resultEvents}
        pagination={defaultPagination}
        loading={false}
        params={{
          category: 'concert,sports',
          venue: 'Skyline',
          maxPrice: '150',
          hideSoldOut: true,
          sortBy: 'ticketPrice',
          sortOrder: 'asc',
        }}
        onParamsChange={onParamsChange}
        onBookTickets={vi.fn()}
      />
    );

    // Top bar result count & sort tabs
    expect(screen.getByText(/2 events found/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /soonest/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /price: low to high/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: /price: high to low/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /seats left/i })).toBeInTheDocument();

    // Horizontal card details & low seat badge + "per ticket"
    expect(screen.getByTestId('category-cover-concert')).toBeInTheDocument();
    expect(screen.getByText('₹65.00')).toBeInTheDocument();
    expect(screen.getAllByText(/per ticket/i)).toHaveLength(2);
    expect(screen.getByText(/only 6 seats left/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /city championship match — sold out/i })
    ).toBeDisabled();

    // Active filter chips rendered & individually removable
    const chipsRegion = screen.getByRole('region', { name: /active filters/i });
    expect(within(chipsRegion).getByText(/concert/i)).toBeInTheDocument();
    expect(within(chipsRegion).getByText(/sports/i)).toBeInTheDocument();
    expect(within(chipsRegion).getByText(/skyline/i)).toBeInTheDocument();
    expect(within(chipsRegion).getByText(/₹150/i)).toBeInTheDocument();
    expect(within(chipsRegion).getByText(/hide sold out/i)).toBeInTheDocument();

    // Remove one category chip ("sports") -> keeps "concert" cleanly
    await user.click(
      within(chipsRegion).getByRole('button', { name: /remove sports filter/i })
    );
    expect(onParamsChange).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'concert',
        venue: 'Skyline',
        maxPrice: '150',
        hideSoldOut: true,
        page: 1,
      })
    );

    // Clicking "Seats left" sort tab updates sortBy & sortOrder
    await user.click(screen.getByRole('button', { name: /seats left/i }));
    expect(onParamsChange).toHaveBeenCalledWith(
      expect.objectContaining({
        sortBy: 'seatsAvailable',
        sortOrder: 'desc',
        page: 1,
      })
    );

    // Clicking "Clear all" resets all filters
    const sidebar = screen.getByRole('complementary', { name: /event filters/i });
    await user.click(within(sidebar).getByRole('button', { name: /clear all/i }));
    expect(onParamsChange).toHaveBeenCalledWith({});

    await expectNoAxeViolations(container);
  });

  it('supports sidebar category checkboxes, price slider, Hide sold out toggle, and mobile bottom-sheet filters', async () => {
    const user = userEvent.setup();
    const onParamsChange = vi.fn();

    render(
      <EventsResultsPage
        events={resultEvents}
        pagination={defaultPagination}
        loading={false}
        params={{}}
        onParamsChange={onParamsChange}
        onBookTickets={vi.fn()}
      />
    );

    const sidebar = screen.getByRole('complementary', { name: /event filters/i });
    await user.click(within(sidebar).getByLabelText(/^concert$/i));
    expect(onParamsChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'concert', page: 1 })
    );

    await user.click(within(sidebar).getByLabelText(/hide sold out/i));
    expect(onParamsChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ hideSoldOut: true, page: 1 })
    );

    // Open mobile bottom-sheet dialog
    await user.click(screen.getByRole('button', { name: /^filters$/i }));
    const sheet = screen.getByRole('dialog', { name: /filter events/i });
    expect(sheet).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: /show results/i }));
    expect(screen.queryByRole('dialog', { name: /filter events/i })).not.toBeInTheDocument();
  });

  it('syncs debounced filters, sort tabs, chip removals, and pagination to /events URL and real API in App', async () => {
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

      if (url.includes('/events')) {
        const parsed = new URL(url, 'http://localhost');
        const page = Number(parsed.searchParams.get('page') || '1');
        return new Response(
          JSON.stringify({
            events: page === 2 ? [resultEvents[1]] : [resultEvents[0]],
            pagination: {
              page,
              limit: 10,
              total: 12,
              totalPages: 2,
            },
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

    await screen.findByText(/12 events found/i);

    const sidebar = screen.getByRole('complementary', { name: /event filters/i });

    // Check multi-category boxes -> updates URL & calls search API
    await user.click(within(sidebar).getByLabelText(/^concert$/i));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
      expect(new URLSearchParams(window.location.search).get('category')).toBe('concert');
    });

    // Change event name (What), venue, date range + INR price range slider
    const whatInput = within(sidebar).getByLabelText(/event name/i);
    await user.type(whatInput, 'Synth');
    const venueInput = within(sidebar).getByLabelText(/venue/i);
    await user.type(venueInput, 'Skyline');
    const fromDateInput = within(sidebar).getByLabelText(/from date/i);
    fireEvent.change(fromDateInput, { target: { value: '2027-05-01' } });
    const toDateInput = within(sidebar).getByLabelText(/to date/i);
    fireEvent.change(toDateInput, { target: { value: '2027-05-31' } });
    const priceSlider = within(sidebar).getByLabelText(/max price/i);
    fireEvent.change(priceSlider, { target: { value: '1800' } });

    await waitFor(
      () => {
        const qs = new URLSearchParams(window.location.search);
        expect(qs.get('name')).toBe('Synth');
        expect(qs.get('venue')).toBe('Skyline');
        expect(qs.get('startDate')).toBe('2027-05-01');
        expect(qs.get('endDate')).toBe('2027-05-31');
        expect(qs.get('maxPrice')).toBe('1800');
        expect(
          fetchedUrls.some(
            (u) =>
              u.includes('/api/events/search?') &&
              u.includes('name=Synth') &&
              u.includes('venue=Skyline') &&
              u.includes('startDate=2027-05-01') &&
              u.includes('endDate=2027-05-31') &&
              u.includes('maxPrice=1800')
          )
        ).toBe(true);
      },
      { timeout: 1500 }
    );

    // Chip removal immediately removes param from URL & re-fetches
    const chipsRegion = screen.getByRole('region', { name: /active filters/i });
    await user.click(
      within(chipsRegion).getByRole('button', { name: /remove venue filter/i })
    );
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('venue')).toBeNull();
    });

    // Click Next Page pagination button -> updates ?page=2 and fetches page=2
    await user.click(screen.getByRole('button', { name: /next page/i }));
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('page')).toBe('2');
      expect(fetchedUrls.some((u) => u.includes('page=2'))).toBe(true);
    });
    await screen.findByText('City Championship Match');
  });
});
