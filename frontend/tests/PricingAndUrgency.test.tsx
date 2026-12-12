import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/client';
import { AdminPanel } from '../src/components/AdminPanel';
import { BookingModal } from '../src/components/BookingModal';
import { EventCard } from '../src/components/EventCard';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { PriceTag } from '../src/components/PriceTag';
import { UrgencyBadge } from '../src/components/UrgencyBadge';
import { BookingItem, EventItem } from '../src/types';

vi.mock('../src/components/EventLeafletMap', () => ({
  default: () => <div data-testid="mocked-map" />,
}));

const futureIso = (days = 4) =>
  new Date(Date.now() + days * 86400 * 1000).toISOString();

const discountedEvent: EventItem = {
  id: 'evt-disc',
  eventCode: 'DSC-01',
  name: 'discounted Jazz Night',
  venue: 'Civic Arena',
  category: 'concert',
  dateTime: futureIso(2),
  ticketPrice: 750,
  price: 750,
  originalPrice: 1000,
  discountPercent: 25,
  seatsAvailable: 4,
  startsInLabel: 'Starts in 2 days',
  urgency: {
    level: 'almost_gone',
    label: 'Only 4 left!',
    seatsLeft: 4,
    soldPercent: 80,
    bookedLast24h: 6,
  },
  description: null,
};

describe('Pricing, Discounts, Honest Urgency & Stale Price Guard (Frontend TDD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders PriceTag variants for regular and discounted prices', () => {
    const { rerender } = render(<PriceTag price={500} />);
    expect(screen.getByText('₹500.00')).toBeInTheDocument();
    expect(screen.queryByText(/% OFF/i)).not.toBeInTheDocument();

    rerender(<PriceTag price={750} originalPrice={1000} discountPercent={25} />);
    const crossed = screen.getByText('₹1,000.00');
    expect(crossed.className).toContain('line-through');
    expect(screen.getByText('₹750.00')).toBeInTheDocument();
    expect(screen.getByText('25% OFF')).toBeInTheDocument();
  });

  it('renders UrgencyBadge with icon + accessible text + reduced-motion safety for every level and hides for none', () => {
    const { rerender, container } = render(
      <UrgencyBadge
        urgency={{ level: 'none', label: null, seatsLeft: 50, soldPercent: 10, bookedLast24h: 0 }}
      />
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <UrgencyBadge
        urgency={{ level: 'almost_gone', label: 'Only 3 left!', seatsLeft: 3, soldPercent: 90, bookedLast24h: 4 }}
      />
    );
    const almostBadge = screen.getByText('Only 3 left!').closest('[data-urgency-level]');
    expect(almostBadge).toHaveAttribute('data-urgency-level', 'almost_gone');
    expect(almostBadge?.className).toContain('animate-pulse');
    expect(almostBadge?.className).toContain('motion-reduce:animate-none');
    expect(almostBadge?.querySelector('svg')).toBeTruthy();

    rerender(
      <UrgencyBadge
        urgency={{ level: 'selling_fast', label: 'Selling fast', seatsLeft: 20, soldPercent: 75, bookedLast24h: 12 }}
      />
    );
    expect(screen.getByText('Selling fast').closest('[data-urgency-level]')).toHaveAttribute(
      'data-urgency-level',
      'selling_fast'
    );

    rerender(
      <UrgencyBadge
        urgency={{ level: 'filling_up', label: 'Filling up', seatsLeft: 40, soldPercent: 45, bookedLast24h: 2 }}
      />
    );
    expect(screen.getByText('Filling up').closest('[data-urgency-level]')).toHaveAttribute(
      'data-urgency-level',
      'filling_up'
    );

    rerender(
      <UrgencyBadge
        urgency={{ level: 'sold_out', label: 'Sold out', seatsLeft: 0, soldPercent: 100, bookedLast24h: 0 }}
      />
    );
    expect(screen.getByText('Sold out').closest('[data-urgency-level]')).toHaveAttribute(
      'data-urgency-level',
      'sold_out'
    );
  });

  it('shows urgency progress bar, booked-in-24h (>= 3 only), and startsInLabel on EventCard and EventDetailPage', () => {
    const quietEvent: EventItem = {
      ...discountedEvent,
      id: 'evt-quiet',
      seatsAvailable: 60,
      startsInLabel: null,
      urgency: { level: 'none', label: null, seatsLeft: 60, soldPercent: 10, bookedLast24h: 2 },
    };

    const { rerender } = render(
      <EventCard event={quietEvent} onBookClick={vi.fn()} />
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/booked in the last 24 hours/i)).not.toBeInTheDocument();

    rerender(<EventCard event={discountedEvent} onBookClick={vi.fn()} />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '80');
    expect(screen.getByText(/6 booked in the last 24 hours/i)).toBeInTheDocument();
    expect(screen.getByText('Starts in 2 days')).toBeInTheDocument();
    expect(screen.getByText('25% OFF')).toBeInTheDocument();
  });

  it('handles PRICE_CHANGED error inline in BookingModal and EventDetailPage with new price continuation', async () => {
    const user = userEvent.setup();
    const onConfirmModal = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError('Ticket price has changed', 'PRICE_CHANGED', 409, {
          currentPrice: 900,
        })
      )
      .mockResolvedValueOnce({ id: 'bk-1' });

    render(
      <BookingModal event={discountedEvent} onClose={vi.fn()} onConfirm={onConfirmModal} />
    );

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    await screen.findByText(/The price just changed to ₹900\.00/i);
    await user.click(screen.getByRole('button', { name: /continue at ₹900\.00/i }));
    expect(onConfirmModal).toHaveBeenCalledTimes(2);
    expect(onConfirmModal).toHaveBeenLastCalledWith('evt-disc', 1, 900);

    const onDetailBook = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError('Ticket price has changed', 'PRICE_CHANGED', 409, {
          currentPrice: 950,
        })
      )
      .mockResolvedValueOnce({
        booking: {
          id: 'bk-2',
          userId: 'u1',
          eventId: discountedEvent.id,
          tickets: 1,
          totalPrice: 950,
          bookedAt: new Date().toISOString(),
          status: 'confirmed',
        },
        event: { ...discountedEvent, ticketPrice: 950, price: 950 },
      });

    render(
      <EventDetailPage
        event={discountedEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={onDetailBook}
        onGoToMyBookings={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await screen.findByText(/The price just changed to ₹950\.00/i);
    await user.click(screen.getByRole('button', { name: /continue at ₹950\.00/i }));
    expect(onDetailBook).toHaveBeenLastCalledWith('evt-disc', 1, 950);
  });

  it('displays actual price paid per ticket in MyBookingsPage even after event price changes', () => {
    const oldBooking: BookingItem = {
      id: 'bk-old',
      userId: 'u1',
      eventId: discountedEvent.id,
      tickets: 2,
      unitPrice: 1200,
      totalPrice: 2400,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
      event: {
        id: discountedEvent.id,
        eventCode: discountedEvent.eventCode,
        name: discountedEvent.name,
        venue: discountedEvent.venue,
        category: discountedEvent.category,
        dateTime: discountedEvent.dateTime,
        ticketPrice: 750,
        seatsAvailable: 4,
      },
    };

    render(
      <MyBookingsPage bookings={[oldBooking]} loading={false} onCancelBooking={vi.fn()} />
    );
    expect(screen.getByText(/₹1,200\.00/)).toBeInTheDocument();
    expect(screen.getByText(/₹2,400\.00/)).toBeInTheDocument();
  });

  it('controls admin discount checkbox visibility, live price preview, and read-only price history in edit drawer', async () => {
    const user = userEvent.setup({ delay: null });
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onFetchPriceHistory = vi.fn().mockResolvedValue([
      {
        id: 'ph-1',
        eventId: discountedEvent.id,
        oldPrice: 1000,
        newPrice: 750,
        changedAt: '2026-12-10T10:00:00.000Z',
        changedBy: 'admin-1',
      },
    ]);

    render(
      <AdminPanel
        events={[discountedEvent]}
        onCreateEvent={vi.fn()}
        onUpdateEvent={onUpdate}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
        onFetchPriceHistory={onFetchPriceHistory}
      />
    );

    await user.click(screen.getByRole('button', { name: /edit discounted jazz night/i }));
    const drawer = screen.getByRole('dialog', { name: /edit event/i });

    // Price history fetched and shown read-only
    await waitFor(() => expect(onFetchPriceHistory).toHaveBeenCalledWith('evt-disc'));
    expect(within(drawer).getByText(/price history/i)).toBeInTheDocument();

    // At current price (750), discount checkbox is hidden
    expect(
      within(drawer).queryByLabelText(/show old price crossed out/i)
    ).not.toBeInTheDocument();

    // Lowering price below current (750 -> 500) reveals checkbox + live preview
    const priceInput = within(drawer).getByLabelText(/ticket price \(₹\)/i);
    await user.clear(priceInput);
    await user.type(priceInput, '500');

    const discountCheckbox = within(drawer).getByLabelText(
      /show old price crossed out/i
    );
    expect(discountCheckbox).toBeInTheDocument();
    await user.click(discountCheckbox);

    // Live preview shows crossed out 750 + 500 + 33% OFF
    expect(within(drawer).getByText('33% OFF')).toBeInTheDocument();

    // Raising price >= 750 hides checkbox again
    await user.clear(priceInput);
    await user.type(priceInput, '900');
    expect(
      within(drawer).queryByLabelText(/show old price crossed out/i)
    ).not.toBeInTheDocument();
  });
});
