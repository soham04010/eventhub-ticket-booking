import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminPanel } from '../src/components/AdminPanel';
import { EventItem } from '../src/types';

const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

const adminEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'ADM-01',
    name: 'Tech Summit',
    venue: 'Expo Hall',
    category: 'conference',
    dateTime: futureDate,
    ticketPrice: 120,
    seatsAvailable: 50,
    description: 'Annual summit',
  },
];

describe('AdminPanel', () => {
  it('submits new event creation, adds seats, and deletes events', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onAddSeats = vi.fn().mockResolvedValue(undefined);

    render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={onCreate}
        onUpdateEvent={onUpdate}
        onDeleteEvent={onDelete}
        onAddSeats={onAddSeats}
      />
    );

    await user.type(screen.getByLabelText(/event code/i), 'NEW-99');
    await user.type(screen.getByLabelText(/event name/i), 'New Festival');
    await user.type(screen.getByLabelText(/venue/i), 'Park Amphitheatre');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T19:30');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '85');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '200');

    await user.click(screen.getByRole('button', { name: /create event/i }));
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

    await user.click(screen.getByRole('button', { name: /\+25 seats/i }));
    expect(onAddSeats).toHaveBeenCalledWith('evt-1', 25);

    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith('evt-1');
  });
});
