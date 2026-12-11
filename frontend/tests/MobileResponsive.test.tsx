import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminPanel } from '../src/components/AdminPanel';
import { AuthPage } from '../src/components/AuthPage';
import { EventDetailPage } from '../src/components/EventDetailPage';
import { EventFilters } from '../src/components/EventFilters';
import { EventsResultsPage } from '../src/components/EventsResultsPage';
import { HappeningSoonCarousel } from '../src/components/HappeningSoonCarousel';
import { MyBookingsPage } from '../src/components/MyBookingsPage';
import { Navbar } from '../src/components/Navbar';
import { BookingItem, EventItem, User } from '../src/types';
import { expectNoAxeViolations } from './a11yHelper';

const regularUser: User = {
  id: 'u-1',
  name: 'Alex Rivera',
  email: 'alex@example.com',
  role: 'USER',
};

const adminUser: User = {
  id: 'a-1',
  name: 'Morgan Chen',
  email: 'morgan@example.com',
  role: 'ADMIN',
};

const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CON-101',
  name: 'Midnight Synthwave Live',
  venue: 'Skyline Arena',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 799,
  seatsAvailable: 8,
  description: 'Electronic showcase',
};

const sampleBooking: BookingItem = {
  id: 'bk-1',
  userId: 'u-1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 1598,
  bookedAt: new Date().toISOString(),
  status: 'confirmed',
  event: sampleEvent,
};

function assertMin44Class(el: HTMLElement) {
  expect(el.className).toMatch(/(min-h-\[4[4-9]px\]|min-h-\[5\dpx\]|min-h-11|h-11|h-\[44px\])/);
}

describe('Mobile Bottom Navigation, >=44px Tap Targets & Safe-Area Support', () => {
  it('renders mobile bottom navigation bar (Home, Search, Bookings, Account) with safe-area padding and Account drawer', async () => {
    const user = userEvent.setup();
    const onSelectView = vi.fn();
    const onLogout = vi.fn();
    const onToggleTheme = vi.fn();

    const { rerender, container } = render(
      <Navbar
        user={regularUser}
        activeView="events"
        onSelectView={onSelectView}
        onLogout={onLogout}
        theme="light"
        onToggleTheme={onToggleTheme}
      />
    );

    const mobileNav = screen.getByRole('navigation', { name: /mobile navigation/i });
    expect(mobileNav).toBeInTheDocument();
    expect(mobileNav.className).toContain('safe-area-inset-bottom');
    expect(mobileNav.className).toContain('md:hidden');

    const homeBtn = within(mobileNav).getByRole('button', { name: /^home$/i });
    const searchBtn = within(mobileNav).getByRole('button', { name: /^search$/i });
    const bookingsBtn = within(mobileNav).getByRole('button', { name: /^bookings$/i });
    const accountBtn = within(mobileNav).getByRole('button', { name: /^account$/i });

    expect(homeBtn).toHaveAttribute('aria-current', 'page');
    [homeBtn, searchBtn, bookingsBtn, accountBtn].forEach(assertMin44Class);

    await user.click(searchBtn);
    expect(onSelectView).toHaveBeenCalledWith('browse');

    await user.click(bookingsBtn);
    expect(onSelectView).toHaveBeenCalledWith('bookings');

    await user.click(homeBtn);
    expect(onSelectView).toHaveBeenCalledWith('events');

    await user.click(accountBtn);
    const accountSheet = screen.getByRole('dialog', { name: /account options/i });
    expect(accountSheet.className).toContain('safe-area-inset-bottom');
    expect(within(accountSheet).getByText('Alex Rivera')).toBeInTheDocument();
    expect(within(accountSheet).queryByRole('button', { name: /admin console/i })).not.toBeInTheDocument();

    const signOutBtn = within(accountSheet).getByRole('button', { name: /sign out/i });
    assertMin44Class(signOutBtn);

    await expectNoAxeViolations(container);

    // Admin sees Admin Console inside mobile Account sheet
    rerender(
      <Navbar
        user={adminUser}
        activeView="admin"
        onSelectView={onSelectView}
        onLogout={onLogout}
        theme="dark"
        onToggleTheme={onToggleTheme}
      />
    );

    const adminAccountBtn = within(
      screen.getByRole('navigation', { name: /mobile navigation/i })
    ).getByRole('button', { name: /^account$/i });
    await user.click(adminAccountBtn);

    const adminSheet = screen.getByRole('dialog', { name: /account options/i });
    const adminConsoleBtn = within(adminSheet).getByRole('button', { name: /admin console/i });
    assertMin44Class(adminConsoleBtn);
    await user.click(adminConsoleBtn);
    expect(onSelectView).toHaveBeenCalledWith('admin');
  });

  it('enforces >= 44px tap targets and safe-area padding across all interactive page controls', async () => {
    const user = userEvent.setup();

    // 1. AuthPage password toggle >= 44px x 44px
    const { unmount: unmountAuth } = render(
      <AuthPage onLogin={vi.fn()} onRegister={vi.fn()} />
    );
    const togglePwdBtn = screen.getByRole('button', { name: /show password/i });
    assertMin44Class(togglePwdBtn);
    expect(togglePwdBtn.className).toMatch(/(min-w-\[4[4-9]px\]|w-11)/);
    unmountAuth();

    // 2. EventFilters category pills & More filters >= 44px
    const { unmount: unmountFilters } = render(<EventFilters onSearch={vi.fn()} />);
    assertMin44Class(screen.getByRole('button', { name: /all categories/i }));
    assertMin44Class(screen.getByRole('button', { name: /more filters/i }));
    unmountFilters();

    // 3. HappeningSoonCarousel nav arrows & Reserve >= 44px
    const { unmount: unmountCarousel } = render(
      <HappeningSoonCarousel events={[sampleEvent]} onBookClick={vi.fn()} />
    );
    assertMin44Class(screen.getByRole('button', { name: /scroll happening soon left/i }));
    assertMin44Class(screen.getByRole('button', { name: /reserve tickets for midnight synthwave live/i }));
    unmountCarousel();

    // 4. EventsResultsPage sort tabs, Filters button, active chip remove buttons, pagination & FilterSidebar bottom-sheet >= 44px
    const { unmount: unmountResults } = render(
      <EventsResultsPage
        events={[sampleEvent, { ...sampleEvent, id: 'evt-2', eventCode: 'CON-102' }]}
        pagination={{ page: 1, limit: 1, total: 2, totalPages: 2 }}
        loading={false}
        params={{ category: 'concert' }}
        onParamsChange={vi.fn()}
        onBookTickets={vi.fn()}
      />
    );
    assertMin44Class(screen.getByRole('button', { name: /^filters$/i }));
    assertMin44Class(screen.getByRole('button', { name: /soonest/i }));
    const chipRemove = screen.getByRole('button', { name: /remove concert filter/i });
    assertMin44Class(chipRemove);
    assertMin44Class(screen.getByRole('button', { name: /next page/i }));

    await user.click(screen.getByRole('button', { name: /^filters$/i }));
    const sheet = screen.getByRole('dialog', { name: /filter events/i });
    assertMin44Class(within(sheet).getByRole('button', { name: /close filters sheet/i }));
    assertMin44Class(within(sheet).getByRole('button', { name: /clear all/i }));
    expect(sheet.innerHTML).toContain('safe-area-inset-bottom');
    unmountResults();

    // 5. EventDetailPage Back button & sticky booking bar safe-area support
    const { unmount: unmountDetail } = render(
      <EventDetailPage
        event={sampleEvent}
        loading={false}
        onBack={vi.fn()}
        onBookTickets={vi.fn()}
        onGoToMyBookings={vi.fn()}
      />
    );
    assertMin44Class(screen.getByRole('button', { name: /back to events/i }));
    const bookingAside = screen.getByRole('complementary', { name: /ticket booking summary/i });
    expect(bookingAside.className).toContain('fixed');
    expect(bookingAside.className).toContain('lg:sticky');
    unmountDetail();

    // 6. MyBookingsPage status tabs >= 44px
    const { unmount: unmountBookings } = render(
      <MyBookingsPage bookings={[sampleBooking]} loading={false} onCancelBooking={vi.fn()} />
    );
    assertMin44Class(screen.getByRole('tab', { name: /upcoming/i }));
    unmountBookings();

    // 7. AdminPanel filter chips, sort select, and row inline controls >= 44px
    render(
      <AdminPanel
        events={[sampleEvent]}
        onCreateEvent={vi.fn()}
        onUpdateEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onAddSeats={vi.fn()}
      />
    );
    assertMin44Class(screen.getByRole('button', { name: /^all$/i }));
    expect(screen.getByRole('button', { name: /^all$/i }).className).toContain('min-w-[44px]');
    assertMin44Class(screen.getByLabelText(/sort events/i));
    assertMin44Class(screen.getByRole('button', { name: /\+25 seats for midnight synthwave live/i }));
    assertMin44Class(screen.getByRole('button', { name: /edit midnight synthwave live/i }));
    assertMin44Class(screen.getByRole('button', { name: /delete midnight synthwave live/i }));
  });
});
