import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Compass,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Ticket,
} from 'lucide-react';
import { ThemeMode } from '../hooks/useTheme';
import { User } from '../types';
import { PassHarborLogo } from './PassHarborLogo';

export type ActiveView = 'events' | 'browse' | 'event-detail' | 'bookings' | 'admin';

interface NavbarProps {
  user: User | null;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onLogout: () => void;
  onSignInClick?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

export function Navbar({
  user,
  activeView,
  onSelectView,
  onLogout,
  onSignInClick,
  theme = 'light',
  onToggleTheme,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const navBtnClass = (isActive: boolean) =>
    `inline-flex min-h-[40px] sm:min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition ${
      isActive
        ? 'bg-[var(--color-brand-800)] text-white shadow-sm'
        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
    }`;

  const initials = user
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  const handleMenuNavigate = (view: ActiveView) => {
    setMenuOpen(false);
    onSelectView(view);
  };

  return (
    <header
      className="sticky top-0 z-30 border-b border-[var(--border-subtle)] backdrop-blur-md"
      style={{ backgroundColor: 'var(--surface-nav)' }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectView('events')}
          aria-label="PassHarbor Home"
          className="inline-flex min-h-[44px] items-center rounded-xl pr-2 text-left transition hover:opacity-90"
        >
          <PassHarborLogo />
        </button>

        <nav
          className="no-scrollbar order-3 flex w-full items-center gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] pt-2 sm:order-2 sm:w-auto sm:border-t-0 sm:pt-0"
          aria-label="Primary Navigation"
        >
          <button
            type="button"
            aria-current={activeView === 'events' ? 'page' : undefined}
            onClick={() => onSelectView('events')}
            className={navBtnClass(activeView === 'events')}
          >
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upcoming Events</span>
          </button>

          {user && (
            <button
              type="button"
              aria-current={
                activeView === 'browse' || activeView === 'event-detail'
                  ? 'page'
                  : undefined
              }
              onClick={() => onSelectView('browse')}
              className={navBtnClass(
                activeView === 'browse' || activeView === 'event-detail'
              )}
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Browse Events</span>
            </button>
          )}

          {user && (
            <button
              type="button"
              aria-current={activeView === 'bookings' ? 'page' : undefined}
              onClick={() => onSelectView('bookings')}
              className={navBtnClass(activeView === 'bookings')}
            >
              <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>My Bookings</span>
            </button>
          )}

          {user?.role === 'ADMIN' && (
            <button
              type="button"
              aria-current={activeView === 'admin' ? 'page' : undefined}
              onClick={() => onSelectView('admin')}
              className={`hidden md:inline-flex ${navBtnClass(activeView === 'admin')}`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Admin Console</span>
            </button>
          )}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}

          {user ? (
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-800)] font-display text-xs font-bold text-white">
                  {initials || 'U'}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[120px] truncate text-xs font-semibold text-[var(--text-primary)]">
                    {user.name}
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu options"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1.5 shadow-[var(--shadow-modal)]"
                >
                  <div className="border-b border-[var(--border-subtle)] px-3 py-2">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleMenuNavigate('bookings')}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-subtle)]"
                    >
                      <Ticket className="h-4 w-4 text-[var(--color-brand-700)]" aria-hidden="true" />
                      <span>My Bookings</span>
                    </button>

                    {user.role === 'ADMIN' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleMenuNavigate('admin')}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-subtle)]"
                      >
                        <ShieldCheck
                          className="h-4 w-4 text-[var(--color-brand-700)]"
                          aria-hidden="true"
                        />
                        <span>Admin Console</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-[var(--border-subtle)] pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--danger-text)] transition hover:bg-[var(--danger-bg)]"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInClick}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl bg-[var(--color-cta)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
