import { render, screen } from '@testing-library/react';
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
  it('requires confirm dialog before cancelling upcoming confirmed booking and passes axe audit', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <MyBookingsPage bookings={bookings} loading={false} onCancelBooking={onCancel} />
    );

    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByText('Upcoming Concert')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Dismissing dialog does not cancel
    await user.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Confirming triggers cancellation
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancel/i }));
    expect(onCancel).toHaveBeenCalledWith('bk-1');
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
