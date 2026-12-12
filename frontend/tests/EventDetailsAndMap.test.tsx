import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPanel } from '../src/components/AdminPanel';
import { EventCard } from '../src/components/EventCard';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { HappeningSoonCarousel } from '../src/components/HappeningSoonCarousel';
import { HorizontalEventCard } from '../src/components/HorizontalEventCard';
import { EventItem } from '../src/types';

vi.mock('../src/components/EventLeafletMap', () => ({
  default: ({
    latitude,
    longitude,
    interactive,
    onSelectCoordinates,
  }: {
    latitude: number | null;
    longitude: number | null;
    interactive?: boolean;
    onSelectCoordinates?: (lat: number, lng: number) => void;
  }) => (
    <div data-testid="mocked-leaflet-map">
      <span>
        {latitude},{longitude}
      </span>
      {interactive && onSelectCoordinates && (
        <button type="button" onClick={() => onSelectCoordinates(19.076, 72.8777)}>
          Simulate Map Pin Click
        </button>
      )}
    </div>
  ),
}));

const futureIso = (daysAhead = 5) =>
  new Date(Date.now() + daysAhead * 86400 * 1000).toISOString();

const minimalEvent: EventItem = {
  id: 'evt-minimal',
  eventCode: 'MIN-01',
  name: 'Minimalist Chamber Night',
  venue: 'Civic Recital Hall',
  category: 'concert',
  dateTime: futureIso(4),
  ticketPrice: 400,
  seatsAvailable: 30,
  description: null,
  address: null,
  latitude: null,
  longitude: null,
  performers: [],
};

const fullEvent: EventItem = {
  id: 'evt-full',
  eventCode: 'CNF-99',
  name: 'Global Systems Conference',
  venue: 'Metro Convention Hall',
  category: 'conference',
  dateTime: futureIso(6),
  ticketPrice: 1499,
  seatsAvailable: 75,
  description: 'A deep technical forum on distributed databases.',
  address: '100 Marine Drive, Mumbai 400020',
  latitude: 18.9438,
  longitude: 72.823,
  performers: [
    { id: 'p1', name: 'Dr. Maya Lin', role: 'speaker', displayOrder: 0 },
    { id: 'p2', name: 'Vikram Rao', role: 'host', displayOrder: 1 },
  ],
};

describe('Features 1-3 Frontend: Card Click, Details Sections, Performers & Map Picker', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('opens /events/:id on card body click while Book/Reserve button still triggers booking independently', async () => {
    const user = userEvent.setup();
    const onOpenEvent = vi.fn();
    const onBookClick = vi.fn();

    render(
      <>
        <EventCard event={minimalEvent} onOpenEvent={onOpenEvent} onBookClick={onBookClick} />
        <HorizontalEventCard event={fullEvent} onOpenEvent={onOpenEvent} onBookClick={onBookClick} />
        <HappeningSoonCarousel events={[minimalEvent]} onOpenEvent={onOpenEvent} onBookClick={onBookClick} />
      </>
    );

    // Click Book button on EventCard -> must NOT call onOpenEvent
    await user.click(screen.getAllByRole('button', { name: /book tickets for minimalist chamber night/i })[0]);
    expect(onBookClick).toHaveBeenCalledTimes(1);
    expect(onOpenEvent).not.toHaveBeenCalled();

    // Click card venue text inside EventCard -> triggers onOpenEvent
    await user.click(screen.getAllByText('Civic Recital Hall')[0]);
    expect(onOpenEvent).toHaveBeenCalledWith('evt-minimal');

    // Click card description on HorizontalEventCard -> triggers onOpenEvent
    await user.click(screen.getByText(/A deep technical forum/i));
    expect(onOpenEvent).toHaveBeenCalledWith('evt-full');
  });

  it('hides optional sections on EventDetailPage when empty and renders performers + map + directions link when present', async () => {
    const { rerender } = render(
      <EventDetailPage
        event={minimalEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );

    expect(screen.queryByText(/About This Event/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Full Address/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /speakers|artists|lineup/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Location Map/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /get directions/i })).not.toBeInTheDocument();

    rerender(
      <EventDetailPage
        event={fullEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );

    expect(
      screen.getAllByText('100 Marine Drive, Mumbai 400020').length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { name: 'Speakers' })).toBeInTheDocument();
    expect(screen.getByText('Dr. Maya Lin')).toBeInTheDocument();
    expect(screen.getByText('Vikram Rao')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('mocked-leaflet-map')).toHaveTextContent('18.9438,72.823');
    });

    const directions = screen.getByRole('link', { name: /get directions/i });
    expect(directions).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=18.9438,72.823'
    );
    expect(directions).toHaveAttribute('target', '_blank');
  });

  it('supports description counter, category-labeled dynamic performers, explicit Nominatim search (1 req/s), and map pin selection in AdminPanel', async () => {
    const user = userEvent.setup({ delay: null });
    const onCreate = vi.fn().mockResolvedValue(undefined);

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ lat: '19.0760', lon: '72.8777', display_name: 'Mumbai, India' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(
      <AdminPanel
        events={[]}
        onCreateEvent={onCreate}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /add event/i }));
    const drawer = screen.getByRole('dialog', { name: /add new event/i });

    expect(within(drawer).getByText('0/2000')).toBeInTheDocument();
    expect(within(drawer).getByRole('heading', { name: /artists \/ bands/i })).toBeInTheDocument();

    await user.selectOptions(within(drawer).getByLabelText(/category/i), 'conference');
    expect(within(drawer).getByRole('heading', { name: /speakers/i })).toBeInTheDocument();

    await user.type(within(drawer).getByLabelText(/event code/i), 'CONF-55');
    await user.type(within(drawer).getByLabelText(/event name/i), 'Systems Day');
    await user.type(within(drawer).getByLabelText(/venue/i), 'Main Auditorium');
    await user.type(within(drawer).getByLabelText(/date & time/i), '2027-08-10T10:00');
    await user.type(within(drawer).getByLabelText(/description/i), 'Deep dive session.');
    expect(within(drawer).getByText('18/2000')).toBeInTheDocument();

    // Add performer row
    await user.click(within(drawer).getByRole('button', { name: /add row/i }));
    await user.type(within(drawer).getByLabelText('Performer 1 name'), 'Dr. Ada Lovelace');
    await user.selectOptions(within(drawer).getByLabelText('Performer 1 role'), 'speaker');

    // Address typing MUST NOT trigger Nominatim automatically
    await user.type(within(drawer).getByLabelText(/full address/i), 'BKC Mumbai');
    expect(fetchSpy).not.toHaveBeenCalled();

    // Explicit Search click queries Nominatim
    await user.click(within(drawer).getByRole('button', { name: /^search$/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    expect(within(drawer).getByText(/Pin: 19\.07600, 72\.87770/i)).toBeInTheDocument();

    // Rapid second Search click respects 1 req/s rate limit
    await user.click(within(drawer).getByRole('button', { name: /^search$/i }));
    expect(within(drawer).getByText(/wait 1 second/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await user.click(within(drawer).getByRole('button', { name: /create event/i }));
    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'CONF-55',
          description: 'Deep dive session.',
          address: 'BKC Mumbai',
          latitude: 19.076,
          longitude: 72.8777,
          performers: [{ name: 'Dr. Ada Lovelace', role: 'speaker' }],
        })
      );
    });
  }, 15000);
});
