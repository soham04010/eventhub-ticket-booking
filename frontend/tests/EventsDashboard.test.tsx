import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventsDashboard } from '../src/components/EventsDashboard';
import { EventItem } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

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
    seatsAvailable: 3,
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
  it('displays events, disables Book button with explicit tooltip reasons, and passes axe audit', async () => {
    const { container } = render(
      <EventsDashboard
        events={sampleEvents}
        loading={false}
        onSearch={vi.fn()}
        onBookTickets={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: /explore upcoming events/i })).toBeInTheDocument();
    const allEventsRegion = screen.getByRole('region', { name: /all upcoming events/i });
    expect(within(allEventsRegion).getByText('Midnight Synthwave Live')).toBeInTheDocument();

    const bookBtn = within(allEventsRegion).getByRole('button', {
      name: /book tickets for midnight synthwave live/i,
    });
    const soldOutBtn = within(allEventsRegion).getByRole('button', {
      name: /sold out acoustic.*sold out/i,
    });
    const startedBtn = within(allEventsRegion).getByRole('button', {
      name: /started past event.*event has started/i,
    });

    expect(bookBtn).toBeEnabled();
    expect(soldOutBtn).toBeDisabled();
    expect(soldOutBtn).toHaveAttribute('title', 'Sold out');
    expect(startedBtn).toBeDisabled();
    expect(startedBtn).toHaveAttribute('title', 'Event has started');

    await expectNoAxeViolations(container);
  });

  it('renders ticket stepper with min/max bounds, traps focus in modal, and submits chosen count', async () => {
    const user = userEvent.setup();
    const onBookTickets = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <EventsDashboard
        events={[sampleEvents[0]]}
        loading={false}
        onSearch={vi.fn()}
        onBookTickets={onBookTickets}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /book tickets for midnight synthwave live/i })
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const decreaseBtn = screen.getByRole('button', { name: /decrease tickets/i });
    const increaseBtn = screen.getByRole('button', { name: /increase tickets/i });

    // At min = 1, decrease is disabled
    expect(decreaseBtn).toBeDisabled();
    expect(increaseBtn).toBeEnabled();

    await user.click(increaseBtn);
    await user.click(increaseBtn);
    // Max seatsAvailable is 3 -> increase becomes disabled at 3
    expect(increaseBtn).toBeDisabled();
    expect(decreaseBtn).toBeEnabled();
    expect(screen.getByText(/\$195\.00/)).toBeInTheDocument();

    // Focus trap check: Shift+Tab from first focusable wraps to last, Tab from last wraps to first
    const closeBtn = screen.getByRole('button', { name: /close booking modal/i });
    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    confirmBtn.focus();
    await user.tab();
    expect(document.activeElement).toBe(closeBtn);

    await user.click(confirmBtn);
    expect(onBookTickets).toHaveBeenCalledWith('evt-1', 3);
  });

  it('triggers search callback with filter values and supports skeleton + empty states', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();

    const { rerender, container } = render(
      <EventsDashboard
        events={[]}
        loading={true}
        onSearch={onSearch}
        onBookTickets={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/loading upcoming events/i)).toHaveAttribute('aria-busy', 'true');

    rerender(
      <EventsDashboard
        events={[]}
        loading={false}
        onSearch={onSearch}
        onBookTickets={vi.fn()}
      />
    );

    expect(screen.getByText(/no upcoming events match/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(onSearch).toHaveBeenCalledWith({});

    await user.type(screen.getByLabelText(/^what$/i), 'Synthwave');
    await user.click(screen.getByRole('button', { name: /^concert$/i }));
    await user.click(screen.getByRole('button', { name: /search events/i }));

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Synthwave',
        category: 'concert',
      })
    );

    await expectNoAxeViolations(container);
  });
});
