import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { ApiError } from '../src/api/client';
import { AdminPanel } from '../src/components/AdminPanel';
import { EventItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const futureSoon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
const futureLater = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const adminEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'ADM-01',
    name: 'Tech Summit',
    venue: 'Expo Hall',
    category: 'conference',
    dateTime: futureLater,
    ticketPrice: 120,
    seatsAvailable: 50,
    description: 'Annual summit',
  },
  {
    id: 'evt-2',
    eventCode: 'SOL-02',
    name: 'Sold Out Jazz',
    venue: 'Blue Note Club',
    category: 'concert',
    dateTime: futureSoon,
    ticketPrice: 800,
    seatsAvailable: 0,
    description: 'Acoustic evening',
  },
  {
    id: 'evt-3',
    eventCode: 'PST-03',
    name: 'Past Marathon',
    venue: 'City Stadium',
    category: 'sports',
    dateTime: pastDate,
    ticketPrice: 300,
    seatsAvailable: 15,
    description: 'Completed event',
  },
];

describe('AdminPanel Sidebar, Table, Drawer & Role Guard', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('renders sidebar layout, real API summary cards, searchable/sortable table with status chips, and passes axe audit', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
        onCreateAdmin={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: /admin console/i })).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: /admin sidebar/i });
    expect(within(sidebar).getByRole('button', { name: /^events/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /administrators/i })).toBeInTheDocument();

    // Summary cards computed strictly from real events prop: 3 total, 2 upcoming, 65 seats available
    const summaryRegion = screen.getByRole('region', { name: /inventory summary/i });
    expect(within(summaryRegion).getByText('Total Events')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('3')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('Upcoming Events')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('2')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('Total Seats Available')).toBeInTheDocument();
    expect(within(summaryRegion).getByText('65')).toBeInTheDocument();

    // Semantic table with status chips: Upcoming, Sold out, Past and INR prices
    const table = screen.getByRole('table', { name: /events inventory/i });
    expect(within(table).getByText('Tech Summit')).toBeInTheDocument();
    expect(within(table).getByText('Sold Out Jazz')).toBeInTheDocument();
    expect(within(table).getByText('Past Marathon')).toBeInTheDocument();
    expect(within(table).getByText('₹120.00')).toBeInTheDocument();
    expect(within(table).getByText(/^upcoming$/i)).toBeInTheDocument();
    expect(within(table).getByText(/^sold out$/i)).toBeInTheDocument();
    expect(within(table).getByText(/^past$/i)).toBeInTheDocument();

    await expectNoAxeViolations(container);

    // Search filters the table
    const searchInput = screen.getByRole('searchbox', { name: /search events/i });
    await user.type(searchInput, 'Jazz');
    expect(within(table).getByText('Sold Out Jazz')).toBeInTheDocument();
    expect(within(table).queryByText('Tech Summit')).not.toBeInTheDocument();
    await user.clear(searchInput);

    // Sort by price high-to-low puts Sold Out Jazz (800) first in tbody
    const sortSelect = screen.getByLabelText(/sort events/i);
    await user.selectOptions(sortSelect, 'ticketPrice-desc');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('Sold Out Jazz')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Past Marathon')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Tech Summit')).toBeInTheDocument();

    // Filter via status chip
    await user.click(screen.getByRole('button', { name: /^sold out$/i }));
    expect(within(table).getByText('Sold Out Jazz')).toBeInTheDocument();
    expect(within(table).queryByText('Tech Summit')).not.toBeInTheDocument();
  });

  it('uses slide-over drawer for Add & Edit, handles inline Add seats, and confirms Delete', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onAddSeats = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={onCreate}
        onUpdateEvent={onUpdate}
        onDeleteEvent={onDelete}
        onAddSeats={onAddSeats}
      />
    );

    // Drawer is closed initially
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open Add Event slide-over drawer
    await user.click(screen.getByRole('button', { name: /add event/i }));
    const drawer = screen.getByRole('dialog', { name: /add new event/i });
    expect(drawer).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(within(drawer).getByLabelText(/event code/i), 'NEW-99');
    await user.type(within(drawer).getByLabelText(/event name/i), 'New Festival');
    await user.type(within(drawer).getByLabelText(/venue/i), 'Park Amphitheatre');
    await user.selectOptions(within(drawer).getByLabelText(/category/i), 'concert');
    await user.type(within(drawer).getByLabelText(/date & time/i), '2027-06-15T19:30');
    await user.clear(within(drawer).getByLabelText(/ticket price \(₹\)/i));
    await user.type(within(drawer).getByLabelText(/ticket price \(₹\)/i), '85');
    await user.clear(within(drawer).getByLabelText(/seats available/i));
    await user.type(within(drawer).getByLabelText(/seats available/i), '200');

    await user.click(within(drawer).getByRole('button', { name: /create event/i }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        eventCode: 'NEW-99',
        name: 'New Festival',
        venue: 'Park Amphitheatre',
        category: 'concert',
        ticketPrice: 85,
        seatsAvailable: 200,
      })
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Click Edit on Tech Summit -> opens SAME slide-over drawer pre-filled
    await user.click(screen.getByRole('button', { name: /edit tech summit/i }));
    const editDrawer = screen.getByRole('dialog', { name: /edit event/i });
    const nameInput = within(editDrawer).getByLabelText(/event name/i);
    expect(nameInput).toHaveValue('Tech Summit');
    await user.clear(nameInput);
    await user.type(nameInput, 'Tech Summit Pro');
    await user.click(within(editDrawer).getByRole('button', { name: /save changes/i }));
    expect(onUpdate).toHaveBeenCalledWith(
      'evt-1',
      expect.objectContaining({ name: 'Tech Summit Pro' })
    );

    // Inline Add seats (+25 preset & custom qty)
    await user.click(screen.getByRole('button', { name: /\+25 seats for tech summit/i }));
    expect(onAddSeats).toHaveBeenCalledWith('evt-1', 25);

    await user.type(screen.getByLabelText(/^custom seats for tech summit$/i), '40');
    await user.click(screen.getByRole('button', { name: /add custom seats for tech summit/i }));
    expect(onAddSeats).toHaveBeenCalledWith('evt-1', 40);

    // Delete with confirmation dialog
    await user.click(screen.getByRole('button', { name: /delete tech summit/i }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(onDelete).toHaveBeenCalledWith('evt-1');
  }, 15_000);

  it('displays API field-level errors directly on the Event Code field when duplicate code occurs', async () => {
    const user = userEvent.setup();
    const onCreate = vi
      .fn()
      .mockRejectedValue(
        new ApiError(
          'Event code "ADM-01" is already in use. Please choose another code.',
          'EVENT_CODE_TAKEN',
          409,
          { eventCode: 'ADM-01' }
        )
      );

    render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={onCreate}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /add event/i }));
    const drawer = screen.getByRole('dialog', { name: /add new event/i });

    const codeInput = within(drawer).getByLabelText(/event code/i);
    await user.type(codeInput, 'ADM-01');
    await user.type(within(drawer).getByLabelText(/event name/i), 'Duplicate Show');
    await user.type(within(drawer).getByLabelText(/venue/i), 'Main Hall');
    await user.type(within(drawer).getByLabelText(/date & time/i), '2027-07-01T18:00');
    await user.click(within(drawer).getByRole('button', { name: /create event/i }));

    // Drawer stays open and Event Code input displays field-level error
    expect(drawer).toBeInTheDocument();
    await waitFor(() => {
      expect(codeInput).toHaveAttribute('aria-invalid', 'true');
    });
    const codeErrorId = codeInput.getAttribute('aria-describedby');
    expect(codeErrorId).toBeTruthy();
    const codeErrorEl = document.getElementById(codeErrorId!);
    expect(codeErrorEl).toHaveTextContent(/ADM-01.*already in use/i);
  });

  it('allows creating another admin in Administrators sidebar section and hides admin area from non-admins', async () => {
    const user = userEvent.setup();
    const onCreateAdmin = vi.fn().mockResolvedValue(undefined);

    const { container, rerender } = render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
        onCreateAdmin={onCreateAdmin}
      />
    );

    const sidebar = screen.getByRole('complementary', { name: /admin sidebar/i });
    await user.click(within(sidebar).getByRole('button', { name: /administrators/i }));

    await user.type(screen.getByLabelText(/admin full name/i), 'Priya Nair');
    await user.type(screen.getByLabelText(/admin email/i), 'priya@passharbor.com');
    await user.type(screen.getByLabelText(/admin password/i), 'AdminPass@2027');
    await user.click(screen.getByRole('button', { name: /create admin/i }));

    expect(onCreateAdmin).toHaveBeenCalledWith({
      name: 'Priya Nair',
      email: 'priya@passharbor.com',
      password: 'AdminPass@2027',
    });
    await expectNoAxeViolations(container);

    // Explicit non-admin guard inside AdminPanel
    rerender(
      <AdminPanel
        isAdmin={false}
        events={adminEvents}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
      />
    );
    expect(screen.queryByRole('heading', { name: /admin console/i })).not.toBeInTheDocument();
  });

  it('hides Admin Console navigation and redirects non-admin users away from /admin in App', async () => {
    window.history.replaceState({}, '', '/admin');
    localStorage.setItem('eventpulse_token', 'user-jwt');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u-1', name: 'Alex', email: 'alex@example.com', role: 'USER' },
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

      return new Response(
        JSON.stringify({
          events: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(<App />);

    await screen.findByRole('heading', { name: /explore upcoming events/i });
    expect(window.location.pathname).toBe('/');
    expect(screen.queryByRole('heading', { name: /admin console/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /admin console/i })).not.toBeInTheDocument();
  });
});
