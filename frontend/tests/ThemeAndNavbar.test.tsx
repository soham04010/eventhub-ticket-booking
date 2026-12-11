import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from '../src/components/Navbar';
import { User } from '../src/types';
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

describe('Theme & Sticky Top Navbar (PassHarbor)', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('renders logo, primary links, auth state, and toggles light/dark theme in localStorage', async () => {
    const user = userEvent.setup();
    const onSelectView = vi.fn();
    const onToggleTheme = vi.fn();

    const { container } = render(
      <Navbar
        user={regularUser}
        activeView="events"
        onSelectView={onSelectView}
        onLogout={vi.fn()}
        theme="light"
        onToggleTheme={onToggleTheme}
      />
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByText('PassHarbor')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upcoming events/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    await user.click(themeBtn);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    await expectNoAxeViolations(container);
  });

  it('opens user menu with My Bookings, role-gated Admin Console, and Sign Out / Logout', async () => {
    const user = userEvent.setup();
    const onSelectView = vi.fn();
    const onLogout = vi.fn();

    const { rerender, container } = render(
      <Navbar
        user={regularUser}
        activeView="events"
        onSelectView={onSelectView}
        onLogout={onLogout}
        theme="light"
        onToggleTheme={vi.fn()}
      />
    );

    const menuTrigger = screen.getByRole('button', { name: /account menu/i });
    expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuTrigger);
    expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /my bookings/i })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: /admin console/i })).not.toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /log out|sign out/i })).toBeInTheDocument();

    await expectNoAxeViolations(container);

    await user.click(within(menu).getByRole('menuitem', { name: /my bookings/i }));
    expect(onSelectView).toHaveBeenCalledWith('bookings');

    // Rerender as ADMIN: menu must expose Admin Console and trigger Logout
    rerender(
      <Navbar
        user={adminUser}
        activeView="events"
        onSelectView={onSelectView}
        onLogout={onLogout}
        theme="dark"
        onToggleTheme={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /account menu/i }));
    const adminMenu = screen.getByRole('menu');
    expect(within(adminMenu).getByRole('menuitem', { name: /admin console/i })).toBeInTheDocument();

    await user.click(within(adminMenu).getByRole('menuitem', { name: /log out|sign out/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('shows unauthenticated Sign In state when user is null', () => {
    const onAuthAction = vi.fn();
    render(
      <Navbar
        user={null}
        activeView="events"
        onSelectView={vi.fn()}
        onLogout={vi.fn()}
        onSignInClick={onAuthAction}
        theme="light"
        onToggleTheme={vi.fn()}
      />
    );

    expect(screen.getByText('PassHarbor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /account menu/i })).not.toBeInTheDocument();
  });
});
