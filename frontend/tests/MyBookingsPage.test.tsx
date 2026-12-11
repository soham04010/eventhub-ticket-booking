import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { BookingItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const bookings: BookingItem[] = [
  {
    id: 'bk-1',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 130,
    bookedAt: new Date().toISOString(),
    status: 'confirmed',
    event: {
      id: 'evt-1',
      eventCode: 'CON-01',
      name: 'Upcoming Concert',
      venue: 'Main Arena',
      category: 'concert',
      dateTime: futureDate,
      ticketPrice: 65,
      seatsAvailable: 20,
    },
  },
  {
    id: 'bk-2',
    userId: 'u-1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 50,
    bookedAt: new Date().toISOString(),
    status: 'cancelled',
    event: {
      id: 'evt-2',
      eventCode: 'CNF-02',
      name: 'Cancelled Conf',
      venue: 'Expo Center',
      category: 'conference',
      dateTime: futureDate,
      ticketPrice: 50,
      seatsAvailable: 100,
    },
  },
  {
    id: 'bk-3',
    userId: 'u-1',
    eventId: 'evt-3',
    tickets: 3,
    totalPrice: 90,
    bookedAt: new Date().toISOString(),
    status: 'confirmed',
    event: {
      id: 'evt-3',
      eventCode: 'OLD-03',
      name: 'Past Theatre',
      venue: 'City Stage',
      category: 'theatre',
      dateTime: pastDate,
      ticketPrice: 30,
      seatsAvailable: 5,
    },
  },
];

describe('MyBookingsPage', () => {
  it('renders ticket-style cards with date stub, perforated divider, tabs (Upcoming/Past/Cancelled), INR totals, and refund-of-seats cancel dialog', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <MyBookingsPage bookings={bookings} loading={false} onCancelBooking={onCancel} />
    );

    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    // Tabs for Upcoming / Past / Cancelled
    const tablist = screen.getByRole('tablist', { name: /booking status tabs/i });
    const upcomingTab = within(tablist).getByRole('tab', { name: /upcoming/i });
    const pastTab = within(tablist).getByRole('tab', { name: /past/i });
    const cancelledTab = within(tablist).getByRole('tab', { name: /cancelled/i });

    expect(upcomingTab).toHaveAttribute('aria-selected', 'true');
    expect(upcomingTab).toHaveTextContent('1');
    expect(pastTab).toHaveTextContent('1');
    expect(cancelledTab).toHaveTextContent('1');

    // Upcoming tab displays ticket-style card with stub, perforated divider, INR price, and green Confirmed badge
    expect(screen.getByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Main Arena')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('₹130.00')).toBeInTheDocument();
    expect(screen.getByTestId('ticket-date-stub-bk-1')).toBeInTheDocument();
    expect(screen.getByTestId('ticket-divider-bk-1')).toBeInTheDocument();
    const confirmedBadge = screen.getByText(/^confirmed$/i);
    expect(confirmedBadge.className).toContain('emerald');

    // Past & Cancelled events are filtered out of Upcoming tab
    expect(screen.queryByText('Past Theatre')).not.toBeInTheDocument();
    expect(screen.queryByText('Cancelled Conf')).not.toBeInTheDocument();

    await expectNoAxeViolations(container);

    // Cancel button appears on upcoming confirmed card and opens confirm dialog with refund-of-seats rule
    const cancelBtn = screen.getByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText(/returned to the event's available seats/i)).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Dismissing dialog does not cancel
    await user.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Confirming triggers cancellation
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }));
    expect(onCancel).toHaveBeenCalledWith('bk-1');

    // Switch to Past tab -> shows past event, NO Cancel button
    await user.click(pastTab);
    expect(pastTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Past Theatre')).toBeInTheDocument();
    expect(screen.getByText('₹90.00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Switch to Cancelled tab -> shows grey Cancelled badge, NO Cancel button
    await user.click(cancelledTab);
    expect(cancelledTab).toHaveAttribute('aria-selected', 'true');
    const cancelledPanel = screen.getByRole('tabpanel');
    expect(within(cancelledPanel).getByText('Cancelled Conf')).toBeInTheDocument();
    const cancelledBadge = within(cancelledPanel).getByText(/^cancelled$/i);
    expect(cancelledBadge.className).toContain('slate');
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('renders accessible loading skeleton and empty state with browse CTA', async () => {
    const user = userEvent.setup();
    const onExploreEvents = vi.fn();

    const { rerender, container } = render(
      <MyBookingsPage bookings={[]} loading={true} onCancelBooking={vi.fn()} />
    );
    expect(screen.getByLabelText(/loading your bookings/i)).toHaveAttribute('aria-busy', 'true');

    rerender(
      <MyBookingsPage
        bookings={[]}
        loading={false}
        onCancelBooking={vi.fn()}
        onExploreEvents={onExploreEvents}
      />
    );
    expect(screen.getByText(/haven't booked any tickets/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /browse upcoming events/i }));
    expect(onExploreEvents).toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });
});
