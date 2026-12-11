import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { AdminPanel } from '../src/components/AdminPanel';
import { AuthPage } from '../src/components/AuthPage';
import { BookingModal } from '../src/components/BookingModal';
import { ConfirmDialog } from '../src/components/ConfirmDialog';
import { EventCard } from '../src/components/EventCard';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { EventsDashboard } from '../src/components/EventsDashboard';
import { EventsResultsPage } from '../src/components/EventsResultsPage';
import { HappeningSoonCarousel } from '../src/components/HappeningSoonCarousel';
import { HorizontalEventCard } from '../src/components/HorizontalEventCard';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { Navbar } from '../src/components/Navbar';
import { BookingItem, EventItem, User } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const adminUser: User = {
  id: 'a-1',
  name: 'Admin User',
  email: 'admin@passharbor.com',
  role: 'ADMIN',
};

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CON-101',
  name: 'Midnight Synthwave Live',
  venue: 'Skyline Arena',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 499,
  seatsAvailable: 12,
  description: 'Electronic music showcase.',
};

const sampleBooking: BookingItem = {
  id: 'bk-1',
  userId: 'a-1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 998,
  bookedAt: new Date().toISOString(),
  status: 'confirmed',
  event: sampleEvent,
};

describe('Micro-Interactions, Reduced Motion, Toast Stacking & Dual-Theme Axe AA', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('adds hover lift on cards, tactile press states on buttons, and reduced-motion utilities', () => {
    const { rerender, container } = render(
      <EventCard event={sampleEvent} onBookClick={vi.fn()} onOpenEvent={vi.fn()} />
    );
    const card = container.querySelector('article')!;
    expect(card.className).toContain('hover:-translate-y-0.5');
    expect(card.className).toContain('motion-reduce:hover:translate-y-0');

    const bookBtn = screen.getByRole('button', { name: /book tickets for midnight synthwave live/i });
    expect(bookBtn.className).toContain('active:scale-[0.98]');
    expect(bookBtn.className).toContain('motion-reduce:active:scale-100');

    rerender(
      <HorizontalEventCard event={sampleEvent} onBookClick={vi.fn()} onOpenEvent={vi.fn()} />
    );
    const hCard = container.querySelector('article')!;
    expect(hCard.className).toContain('hover:-translate-y-0.5');
    expect(hCard.className).toContain('motion-reduce:hover:translate-y-0');

    rerender(
      <HappeningSoonCarousel events={[sampleEvent]} onBookClick={vi.fn()} />
    );
    const carouselCard = container.querySelector('article')!;
    expect(carouselCard.className).toContain('hover:-translate-y-0.5');
    expect(carouselCard.className).toContain('motion-reduce:hover:translate-y-0');

    rerender(
      <MyBookingsPage bookings={[sampleBooking]} loading={false} onCancelBooking={vi.fn()} />
    );
    const bookingCard = container.querySelector('article')!;
    expect(bookingCard.className).toContain('hover:-translate-y-0.5');
    expect(bookingCard.className).toContain('motion-reduce:hover:translate-y-0');
  });

  it('animates price breakdown numbers cleanly on change while respecting reduced motion', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <BookingModal event={sampleEvent} onClose={vi.fn()} onConfirm={vi.fn()} />
    );

    const modalPrice = screen.getByTestId('animated-price-total');
    expect(modalPrice).toHaveTextContent('₹499.00');
    expect(modalPrice.className).toContain('animate-price-pop');
    expect(modalPrice.className).toContain('motion-reduce:animate-none');

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    const updatedModalPrice = screen.getByTestId('animated-price-total');
    expect(updatedModalPrice).toHaveTextContent('₹998.00');
    expect(updatedModalPrice.className).toContain('animate-price-pop');

    rerender(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );
    const detailPrice = screen.getByTestId('animated-price-total');
    expect(detailPrice).toHaveTextContent('₹499.00');
    expect(detailPrice.className).toContain('animate-price-pop');
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByTestId('animated-price-total')).toHaveTextContent('₹998.00');
  });

  it('uses shimmer animation on loading skeletons with reduced-motion fallback', () => {
    const { container, rerender } = render(
      <EventsDashboard events={[]} loading={true} onSearch={vi.fn()} onBookTickets={vi.fn()} />
    );
    expect(container.querySelector('.skeleton-shimmer')).toBeTruthy();

    rerender(
      <EventsResultsPage
        events={[]}
        pagination={{ page: 1, limit: 10, total: 0, totalPages: 1 }}
        loading={true}
        params={{}}
        onParamsChange={vi.fn()}
        onBookTickets={vi.fn()}
      />
    );
    expect(container.querySelector('.skeleton-shimmer')).toBeTruthy();

    rerender(
      <EventDetailPage
        event={null}
        loading={true}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );
    expect(container.querySelector('.skeleton-shimmer')).toBeTruthy();

    rerender(
      <MyBookingsPage bookings={[]} loading={true} onCancelBooking={vi.fn()} />
    );
    expect(container.querySelector('.skeleton-shimmer')).toBeTruthy();
  });

  it('animates route transitions and supports stackable dismissible toast notifications in App', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/admin');
    localStorage.setItem('eventpulse_token', 'admin-jwt');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ user: adminUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('/add-seats') && method === 'POST') {
        return new Response(
          JSON.stringify({ event: { ...sampleEvent, seatsAvailable: sampleEvent.seatsAvailable + 25 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/events')) {
        return new Response(
          JSON.stringify({
            events: [sampleEvent],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.endsWith('/bookings/me')) {
        return new Response(JSON.stringify({ bookings: [sampleBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('{}', { status: 404 });
    });

    render(<App />);

    await screen.findByRole('heading', { name: /admin console/i });

    // Verify route transition container exists with smooth entrance class
    const adminRouteWrap = screen.getByTestId('route-transition-container');
    expect(adminRouteWrap).toHaveAttribute('data-route-view', 'admin');
    expect(adminRouteWrap.className).toContain('animate-route-enter');
    expect(adminRouteWrap.className).toContain('motion-reduce:animate-none');

    // Trigger two rapid seat additions -> verify two toasts stack simultaneously
    const addSeatsBtn = screen.getByRole('button', {
      name: /\+25 seats for midnight synthwave live/i,
    });
    await user.click(addSeatsBtn);
    await user.click(addSeatsBtn);

    const toastRegion = await screen.findByRole('region', { name: /notifications/i });
    await waitFor(() => {
      expect(within(toastRegion).getAllByRole('status')).toHaveLength(2);
    });

    // Dismiss first toast while second stays stacked
    const dismissButtons = within(toastRegion).getAllByRole('button', { name: /dismiss/i });
    await user.click(dismissButtons[0]);
    expect(within(toastRegion).getAllByRole('status')).toHaveLength(1);

    // Switch route to My Bookings -> updates data-route-view cleanly
    await user.click(screen.getByRole('button', { name: /my bookings/i }));
    await screen.findByRole('heading', { name: /my bookings/i });
    expect(screen.getByTestId('route-transition-container')).toHaveAttribute(
      'data-route-view',
      'bookings'
    );
  });

  it('traps focus in ConfirmDialog and passes axe AA audit in both light and dark themes across key views', async () => {
    const user = userEvent.setup();

    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.theme = theme;

      const views = [
        <Navbar
          key="nav"
          user={adminUser}
          activeView="events"
          onSelectView={vi.fn()}
          onLogout={vi.fn()}
          theme={theme}
          onToggleTheme={vi.fn()}
        />,
        <AuthPage key="auth" onLogin={vi.fn()} onRegister={vi.fn()} theme={theme} />,
        <EventsDashboard
          key="dash"
          events={[sampleEvent]}
          loading={false}
          onSearch={vi.fn()}
          onBookTickets={vi.fn()}
        />,
        <EventDetailPage
          key="detail"
          event={sampleEvent}
          loading={false}
          onBack={vi.fn()}
          onBookTickets={vi.fn()}
          onGoToMyBookings={vi.fn()}
        />,
        <MyBookingsPage
          key="bookings"
          bookings={[sampleBooking]}
          loading={false}
          onCancelBooking={vi.fn()}
        />,
        <AdminPanel
          key="admin"
          events={[sampleEvent]}
          onCreateEvent={vi.fn()}
          onUpdateEvent={vi.fn()}
          onDeleteEvent={vi.fn()}
          onAddSeats={vi.fn()}
          onCreateAdmin={vi.fn()}
        />,
        <BookingModal key="modal" event={sampleEvent} onClose={vi.fn()} onConfirm={vi.fn()} />,
        <ConfirmDialog
          key="confirm"
          isOpen={true}
          title="Cancel reservation?"
          description="Seats will be returned."
          confirmLabel="Confirm Cancel"
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
        />,
      ];

      for (const view of views) {
        const { container, unmount } = render(view);
        await expectNoAxeViolations(container);
        unmount();
      }
    }

    // Verify ConfirmDialog focus trap
    const { unmount: unmountDialog } = render(
      <ConfirmDialog
        isOpen={true}
        title="Cancel reservation?"
        description="Seats will be returned."
        confirmLabel="Confirm Cancel"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );
    const confirmBtn = screen.getByRole('button', { name: /confirm cancel/i });
    const closeConfirmBtn = screen.getByRole('button', {
      name: /close confirmation dialog/i,
    });
    confirmBtn.focus();
    await user.tab();
    expect(document.activeElement).toBe(closeConfirmBtn);
    unmountDialog();
  }, 30_000);
});
