import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminPanel } from '../src/components/AdminPanel';
import { EventItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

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
  it('supports creating, editing, adding seats, confirmed deletion, and passes axe audit', async () => {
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

    expect(screen.getByRole('heading', { name: /admin console/i })).toBeInTheDocument();
    await expectNoAxeViolations(container);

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

    // Edit existing event
    await user.click(screen.getByRole('button', { name: /edit tech summit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Tech Summit Pro');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(onUpdate).toHaveBeenCalledWith(
      'evt-1',
      expect.objectContaining({ name: 'Tech Summit Pro' })
    );

    // Add seats
    await user.click(screen.getByRole('button', { name: /\+25 seats for tech summit/i }));
    expect(onAddSeats).toHaveBeenCalledWith('evt-1', 25);

    // Delete requires confirm dialog
    await user.click(screen.getByRole('button', { name: /delete tech summit/i }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(onDelete).toHaveBeenCalledWith('evt-1');
  });

  it('allows an admin to create credentials for another admin and displays INR price labels', async () => {
    const user = userEvent.setup();
    const onCreateAdmin = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <AdminPanel
        events={adminEvents}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
        onCreateAdmin={onCreateAdmin}
      />
    );

    expect(screen.getByLabelText(/ticket price \(₹\)/i)).toBeInTheDocument();
    expect(screen.getByText(/₹120\.00/)).toBeInTheDocument();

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
  });
});
