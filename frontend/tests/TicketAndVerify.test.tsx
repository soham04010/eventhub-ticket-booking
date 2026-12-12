import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { TicketViewPage } from '../src/components/TicketViewPage';
import { VerifyTicketsPage } from '../src/components/VerifyTicketsPage';
import { BookingItem, EventItem, TicketVerificationResult } from '../src/types';

vi.mock('qrcode.react', () => ({
  QRCodeCanvas: ({ value }: { value: string }) => (
    <canvas data-testid="qr-code-canvas" data-qr-value={value} />
  ),
}));

const futureIso = (days = 5) =>
  new Date(Date.now() + days * 86400 * 1000).toISOString();

const confirmedBooking: BookingItem = {
  id: 'bk-ticket-1',
  userId: 'u-1',
  eventId: 'evt-1',
  tickets: 2,
  unitPrice: 750,
  totalPrice: 1500,
  bookedAt: '2026-12-10T10:00:00.000Z',
  status: 'confirmed',
  ticketCode: 'EVT-ABCD-2345',
  checkedInAt: null,
  holderName: 'Riya Sharma',
  event: {
    id: 'evt-1',
    eventCode: 'CON-01',
    name: 'Midnight Synthwave Live',
    venue: 'Skyline Amphitheatre',
    address: '42 Marine Promenade, Mumbai',
    category: 'concert',
    dateTime: futureIso(5),
    ticketPrice: 750,
    seatsAvailable: 40,
  },
};

describe('Unique Ticket Code, QR Ticket View & Admin Verification UI (TDD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('renders TicketViewPage for confirmed, checked-in, and cancelled statuses with QR encoding only ticketCode and copy/download/print controls', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const { rerender } = render(
      <TicketViewPage
        booking={confirmedBooking}
        loading={false}
        onBack={vi.fn()}
      />
    );

    expect(screen.getByText('Midnight Synthwave Live')).toBeInTheDocument();
    expect(screen.getByText('42 Marine Promenade, Mumbai')).toBeInTheDocument();
    expect(screen.getByText(/Admit 2/i)).toBeInTheDocument();
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByText('EVT-ABCD-2345')).toBeInTheDocument();

    // QR encodes ONLY the ticket code string (no personal data)
    const qrCanvas = screen.getByTestId('qr-code-canvas');
    expect(qrCanvas).toHaveAttribute('data-qr-value', 'EVT-ABCD-2345');

    // Copy code
    await user.click(screen.getByRole('button', { name: /copy code/i }));
    expect(writeText).toHaveBeenCalledWith('EVT-ABCD-2345');

    // Print button invokes window.print()
    await user.click(screen.getByRole('button', { name: /print ticket/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    // Download QR button exists cleanly
    expect(screen.getByRole('button', { name: /download qr/i })).toBeInTheDocument();

    // Checked-in booking displays timestamp
    rerender(
      <TicketViewPage
        booking={{
          ...confirmedBooking,
          checkedInAt: '2026-12-12T08:00:00.000Z',
        }}
        loading={false}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByText(/Checked in at/i)).toBeInTheDocument();

    // Cancelled booking greys out QR with diagonal CANCELLED watermark and invalid notice
    rerender(
      <TicketViewPage
        booking={{ ...confirmedBooking, status: 'cancelled' }}
        loading={false}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.getByText(/This ticket is no longer valid/i)).toBeInTheDocument();
    const qrWrapper = screen.getByTestId('qr-code-canvas').parentElement;
    expect(qrWrapper?.className).toContain('grayscale');
  });

  it('shows ticket code and View ticket CTA on booking confirmation and opens ticket when MyBookingsPage card is clicked', async () => {
    const user = userEvent.setup();
    const onViewTicket = vi.fn();
    const sampleEvent: EventItem = {
      id: 'evt-1',
      eventCode: 'CON-01',
      name: 'Midnight Synthwave Live',
      venue: 'Skyline Amphitheatre',
      category: 'concert',
      dateTime: futureIso(5),
      ticketPrice: 750,
      seatsAvailable: 40,
      description: null,
    };

    const { unmount } = render(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn().mockResolvedValue({
          booking: confirmedBooking,
          event: sampleEvent,
        })}
        onGoToMyBookings={vi.fn()}
        onViewTicket={onViewTicket}
      />
    );

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await screen.findByText('EVT-ABCD-2345');
    await user.click(screen.getByRole('button', { name: /view ticket/i }));
    expect(onViewTicket).toHaveBeenCalledWith('bk-ticket-1');
    unmount();

    const onOpenTicket = vi.fn();
    render(
      <MyBookingsPage
        bookings={[confirmedBooking]}
        loading={false}
        onCancelBooking={vi.fn()}
        onOpenTicket={onOpenTicket}
      />
    );

    await user.click(screen.getByText('Midnight Synthwave Live'));
    expect(onOpenTicket).toHaveBeenCalledWith('bk-ticket-1');
  });

  it('renders Admin VerifyTicketsPage with VALID, CANCELLED, and ALREADY CHECKED IN states + check-in action, hidden from non-admins', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <VerifyTicketsPage
        isAdmin={false}
        onVerify={vi.fn()}
        onCheckIn={vi.fn()}
      />
    );
    expect(screen.queryByRole('heading', { name: /verify tickets/i })).not.toBeInTheDocument();

    const validSummary: TicketVerificationResult = {
      ticketCode: 'EVT-ABCD-2345',
      bookingId: 'bk-1',
      status: 'confirmed',
      verificationState: 'VALID',
      checkedInAt: null,
      tickets: 2,
      holderName: 'Riya Sharma',
      eventId: 'evt-1',
      eventCode: 'CON-01',
      eventName: 'Midnight Synthwave Live',
      eventVenue: 'Skyline Amphitheatre',
      eventAddress: null,
      eventDateTime: futureIso(5),
    };

    const onVerify = vi
      .fn()
      .mockResolvedValueOnce(validSummary)
      .mockResolvedValueOnce({ ...validSummary, status: 'cancelled', verificationState: 'CANCELLED' });
    const onCheckIn = vi.fn().mockResolvedValue({
      ...validSummary,
      verificationState: 'ALREADY_CHECKED_IN',
      checkedInAt: '2026-12-12T08:15:00.000Z',
    });

    rerender(
      <VerifyTicketsPage
        isAdmin={true}
        onVerify={onVerify}
        onCheckIn={onCheckIn}
      />
    );

    await user.type(screen.getByLabelText(/ticket code/i), 'EVT-ABCD-2345');
    await user.click(screen.getByRole('button', { name: /^check$/i }));

    await screen.findByText('VALID');
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByText('Midnight Synthwave Live')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /check in/i }));
    expect(onCheckIn).toHaveBeenCalledWith('EVT-ABCD-2345');
    await screen.findByText('ALREADY CHECKED IN');

    // Checking a cancelled ticket reports CANCELLED without Check in button
    await user.click(screen.getByRole('button', { name: /^check$/i }));
    await screen.findByText('CANCELLED');
    expect(screen.queryByRole('button', { name: /check in/i })).not.toBeInTheDocument();
  });

  it('hides Verify Tickets nav link and redirects non-admin users from /admin/verify in App', async () => {
    window.history.replaceState({}, '', '/admin/verify');
    localStorage.setItem('eventpulse_token', 'user-jwt');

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
    expect(screen.queryByRole('button', { name: /verify tickets/i })).not.toBeInTheDocument();
  });
});
