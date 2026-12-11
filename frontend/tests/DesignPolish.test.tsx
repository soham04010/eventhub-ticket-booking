import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { AdminPanel } from '../src/components/AdminPanel';
import { AuthPage } from '../src/components/AuthPage';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { EventFilters } from '../src/components/EventFilters';
import { EventsDashboard } from '../src/components/EventsDashboard';
import { EventsResultsPage } from '../src/components/EventsResultsPage';
import { HappeningSoonCarousel } from '../src/components/HappeningSoonCarousel';
import { HorizontalEventCard } from '../src/components/HorizontalEventCard';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { TrustStrip } from '../src/components/TrustStrip';
import type { BookingItem, EventItem } from '../src/types';

const futureIso = (daysAhead = 5) =>
  new Date(Date.now() + daysAhead * 86400 * 1000).toISOString();

const sampleEvent: EventItem = {
  id: 'e1f2a3b4-c5d6-7890-abcd-1234567890ab',
  eventCode: 'CON-2027-01',
  name: 'Electric Horizon Festival',
  venue: 'Jawaharlal Nehru Stadium Grounds, New Delhi',
  category: 'concert',
  dateTime: futureIso(4),
  ticketPrice: 2499,
  seatsAvailable: 42,
  description: 'Multi-stage live synth showcase under open skies.',
};

const sampleBooking: BookingItem = {
  id: 'b1c2d3e4-5678-90ab-cdef-1234567890ef',
  userId: 'u1',
  eventId: sampleEvent.id,
  tickets: 2,
  totalPrice: 4998,
  bookedAt: new Date().toISOString(),
  status: 'confirmed',
  event: {
    id: sampleEvent.id,
    eventCode: sampleEvent.eventCode,
    name: sampleEvent.name,
    venue: sampleEvent.venue,
    category: sampleEvent.category,
    dateTime: sampleEvent.dateTime,
    ticketPrice: sampleEvent.ticketPrice,
    seatsAvailable: sampleEvent.seatsAvailable,
  },
};

describe('Round 1 Product Design Polish Invariants', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('positions desktop notifications below the navbar instead of overlapping bottom-right booking CTAs', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'valid-token');
    window.history.replaceState({}, '', `/events/${sampleEvent.id}`);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'USER' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith(`/events/${sampleEvent.id}`)) {
        return new Response(JSON.stringify({ event: sampleEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith(`/events/${sampleEvent.id}/book`)) {
        return new Response(
          JSON.stringify({
            booking: sampleBooking,
            seatsAvailable: sampleEvent.seatsAvailable - 1,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/bookings/me')) {
        return new Response(JSON.stringify({ bookings: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          events: [sampleEvent],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(<App />);
    const reserveBtn = await screen.findByRole('button', { name: /book tickets/i });
    await user.click(reserveBtn);

    const toastRegion = await screen.findByRole('region', { name: /notifications/i });
    expect(toastRegion.className).toContain('md:top-20');
    expect(toastRegion.className).toContain('md:bottom-auto');
    expect(toastRegion.className).not.toContain('md:bottom-4');
  });

  it('gives EventDetailPage ample mobile bottom padding above sticky bars and stacks long booking reference UUID cleanly', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn().mockResolvedValue({
          booking: sampleBooking,
          seatsAvailable: 40,
        })}
        onGoToMyBookings={vi.fn()}
      />
    );

    const section = container.querySelector('section[aria-labelledby="detail-event-title"]');
    expect(section?.className).toContain('pb-60');

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await screen.findByText(/booking confirmed/i);

    const refTerm = screen.getByText(/booking reference/i);
    const refRow = refTerm.closest('div');
    expect(refRow?.className).toContain('flex-col');
    expect(screen.getByText(sampleBooking.id).className).toContain('break-all');
  });

  it('renders AuthPage theme toggle inside flow header instead of fixed corner overlap', () => {
    render(<AuthPage onLogin={vi.fn()} onRegister={vi.fn()} theme="light" onToggleTheme={vi.fn()} />);

    const themeBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    expect(themeBtn.className).not.toContain('fixed');
  });

  it('keeps TrustStrip headings concise single-line titles while preserving the full cancellation rule in detail text', () => {
    render(<TrustStrip />);

    const heading = screen.getByText('Free cancellation');
    expect(heading.tagName).toBe('P');
    expect(screen.getByText('Free cancellation until the event starts')).toBeInTheDocument();
  });

  it('adds mobile scroll edge-fade masks on category pills and happening soon carousel track', () => {
    render(
      <>
        <EventFilters onSearch={vi.fn()} />
        <HappeningSoonCarousel events={[sampleEvent]} onBookClick={vi.fn()} />
      </>
    );

    const pillGroup = screen.getByRole('group', { name: /category/i });
    expect(pillGroup.className).toContain('pr-6');
    expect(pillGroup.className).toContain('mask-image');

    const carouselTrack = screen.getByTestId('happening-soon-track');
    expect(carouselTrack.className).toContain('pr-6');
    expect(carouselTrack.className).toContain('mask-image');
  });

  it('keeps HorizontalEventCard seat availability on its own full-width metadata row, uses a 2-col mobile sort bar, and prevents dashboard link wrap', () => {
    render(
      <>
        <EventsDashboard
          events={[sampleEvent]}
          loading={false}
          onSearch={vi.fn()}
          onBookTickets={vi.fn()}
          onBrowseAll={vi.fn()}
        />
        <div data-testid="horizontal-card-wrap">
          <HorizontalEventCard event={sampleEvent} onBookClick={vi.fn()} />
        </div>
        <EventsResultsPage
          events={[sampleEvent]}
          pagination={{ page: 1, limit: 10, total: 1, totalPages: 1 }}
          loading={false}
          params={{}}
          onParamsChange={vi.fn()}
          onBookTickets={vi.fn()}
        />
      </>
    );

    const browseLink = screen.getByRole('button', { name: /open full filter view/i });
    expect(browseLink.className).toContain('whitespace-nowrap');

    const seatsText = within(screen.getByTestId('horizontal-card-wrap')).getByText(
      /42 seats available/i
    );
    expect(seatsText.closest('div')?.className).toContain('basis-full');

    const sortGroup = screen.getByRole('group', { name: /sort events/i });
    expect(sortGroup.className).toContain('grid-cols-2');
    expect(sortGroup.className).toContain('sm:flex');
  });

  it('separates booking timestamp cleanly from ticket status pills on MyBookingsPage', () => {
    render(
      <MyBookingsPage
        bookings={[sampleBooking]}
        loading={false}
        onCancelBooking={vi.fn()}
      />
    );

    const statusBadge = screen.getByText('confirmed');
    const topStrip = statusBadge.closest('div');
    expect(within(topStrip as HTMLElement).queryByText(/booked /i)).not.toBeInTheDocument();
    expect(screen.getByText(/booked /i)).toBeInTheDocument();
  });

  it('keeps AdminPanel timestamps on a single line and groups seat-topup controls separately from Edit/Delete actions', () => {
    render(
      <AdminPanel
        events={[sampleEvent]}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
      />
    );

    const addSeatsBtn = screen.getByRole('button', {
      name: /\+25 seats for electric horizon festival/i,
    });
    const customInput = screen.getByLabelText(/^custom seats for electric horizon festival/i);
    expect(addSeatsBtn.parentElement).toBe(customInput.parentElement?.parentElement);

    const editBtn = screen.getByRole('button', { name: /edit electric horizon festival/i });
    const deleteBtn = screen.getByRole('button', { name: /delete electric horizon festival/i });
    expect(editBtn.parentElement).toBe(deleteBtn.parentElement);
    expect(editBtn.parentElement).not.toBe(addSeatsBtn.parentElement);

    const row = addSeatsBtn.closest('tr');
    const datePara = row?.querySelector('p.whitespace-nowrap');
    expect(datePara).toBeTruthy();

    const codeBadge = screen.getByText('CON-2027-01');
    expect(codeBadge.parentElement?.className).toContain('whitespace-nowrap');
  });
});
