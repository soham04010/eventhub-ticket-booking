import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventsDashboard } from '../src/components/EventsDashboard';
import { EventItem } from '../src/types';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'CON-01',
    name: 'Midnight Synthwave Live',
    venue: 'Skyline Arena',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 65,
    seatsAvailable: 40,
    description: 'Live electronic show',
  },
  {
    id: 'evt-2',
    eventCode: 'CON-02',
    name: 'Sold Out Acoustic',
    venue: 'Harbor Hall',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 45,
    seatsAvailable: 0,
    description: 'Sold out show',
  },
  {
    id: 'evt-3',
    eventCode: 'OLD-01',
    name: 'Started Past Event',
    venue: 'Old Stage',
    category: 'theatre',
    dateTime: pastDate,
    ticketPrice: 30,
    seatsAvailable: 12,
    description: 'Already started',
  },
];

describe('EventsDashboard', () => {
  it('displays events and disables Book button for sold-out or already-started events', () => {
    render(
      <EventsDashboard
        events={sampleEvents}
        loading={false}
        onSearch={vi.fn()}
        onBookTickets={vi.fn()}
      />
    );

    expect(screen.getByText('Midnight Synthwave Live')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Acoustic')).toBeInTheDocument();
    expect(screen.getByText('Started Past Event')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out|started/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();
  });

  it('opens booking modal and submits chosen ticket count', async () => {
    const user = userEvent.setup();
    const onBookTickets = vi.fn().mockResolvedValue(undefined);

    render(
      <EventsDashboard
        events={[sampleEvents[0]]}
        loading={false}
        onSearch={vi.fn()}
        onBookTickets={onBookTickets}
      />
    );

    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(screen.getByText(/\$195\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(onBookTickets).toHaveBeenCalledWith('evt-1', 3);
  });

  it('triggers search callback with filter values', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();

    render(
      <EventsDashboard
        events={sampleEvents}
        loading={false}
        onSearch={onSearch}
        onBookTickets={vi.fn()}
      />
    );

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'Synthwave');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Synthwave',
        category: 'concert',
      })
    );
  });
});
