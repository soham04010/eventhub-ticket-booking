import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  Moon,
  QrCode,
  Search,
  ShieldCheck,
  Sun,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { ThemeMode } from '../hooks/useTheme';
import { User } from '../types';
import { PassHarborLogo } from './PassHarborLogo';

export type ActiveView =
  | 'events'
  | 'browse'
  | 'event-detail'
  | 'bookings'
  | 'ticket'
  | 'admin'
  | 'verify-tickets';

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
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  useFocusTrap(mobileSheetRef, mobileAccountOpen, () => setMobileAccountOpen(false));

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

  const navBtnClass = (isActive: boolean, displayClass = 'inline-flex') =>
    `${displayClass} min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 lg:px-3 py-2 text-xs lg:text-sm font-semibold transition ${
      isActive
        ? 'bg-[var(--color-brand-800)] text-white shadow-sm'
        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
    }`;

  const mobileTabClass = (isActive: boolean) =>
    `flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition ${
      isActive
        ? 'text-[var(--color-brand-800)] dark:text-blue-300'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
    setMobileAccountOpen(false);
    onSelectView(view);
  };

  return (
    <>
      <header
        className="sticky top-0 z-30 border-b border-[var(--border-subtle)] backdrop-blur-md"
        style={{ backgroundColor: 'var(--surface-nav)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:gap-4 lg:px-8">
          <button
            type="button"
            onClick={() => onSelectView('events')}
            aria-label="PassHarbor Home"
            className="inline-flex min-h-[44px] items-center rounded-xl pr-2 text-left transition hover:opacity-90"
          >
            <PassHarborLogo />
          </button>

          <nav
            className="hidden md:flex md:items-center md:gap-1 lg:gap-1.5"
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
                aria-current={
                  activeView === 'bookings' || activeView === 'ticket' ? 'page' : undefined
                }
                onClick={() => onSelectView('bookings')}
                className={navBtnClass(activeView === 'bookings' || activeView === 'ticket')}
              >
                <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>My Bookings</span>
              </button>
            )}

            {user?.role === 'ADMIN' && (
              <>
                <button
                  type="button"
                  aria-current={activeView === 'admin' ? 'page' : undefined}
                  onClick={() => onSelectView('admin')}
                  className={navBtnClass(activeView === 'admin', 'hidden lg:inline-flex')}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Admin Console</span>
                </button>
                <button
                  type="button"
                  aria-current={activeView === 'verify-tickets' ? 'page' : undefined}
                  onClick={() => onSelectView('verify-tickets')}
                  className={navBtnClass(
                    activeView === 'verify-tickets',
                    'hidden lg:inline-flex'
                  )}
                >
                  <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Verify Tickets</span>
                </button>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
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
                  <span className="hidden text-left lg:block">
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
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-subtle)]"
                      >
                        <Ticket className="h-4 w-4 text-[var(--brand-accent-text)]" aria-hidden="true" />
                        <span>My Bookings</span>
                      </button>

                      {user.role === 'ADMIN' && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleMenuNavigate('admin')}
                            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-subtle)]"
                          >
                            <ShieldCheck
                              className="h-4 w-4 text-[var(--brand-accent-text)]"
                              aria-hidden="true"
                            />
                            <span>Admin Console</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleMenuNavigate('verify-tickets')}
                            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-subtle)]"
                          >
                            <QrCode
                              className="h-4 w-4 text-[var(--brand-accent-text)]"
                              aria-hidden="true"
                            />
                            <span>Verify Tickets</span>
                          </button>
                        </>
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
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[var(--danger-text)] transition hover:bg-[var(--danger-bg)]"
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

      {/* Mobile Fixed Bottom Navigation Bar (< 768px) */}
      {user && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
          style={{ backgroundColor: 'var(--surface-nav)' }}
        >
          <div className="grid grid-cols-4 gap-1 px-2 py-1">
            <button
              type="button"
              onClick={() => handleMenuNavigate('events')}
              aria-current={activeView === 'events' ? 'page' : undefined}
              className={mobileTabClass(activeView === 'events')}
            >
              <Home className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => handleMenuNavigate('browse')}
              aria-current={
                activeView === 'browse' || activeView === 'event-detail'
                  ? 'page'
                  : undefined
              }
              className={mobileTabClass(
                activeView === 'browse' || activeView === 'event-detail'
              )}
            >
              <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={() => handleMenuNavigate('bookings')}
              aria-current={activeView === 'bookings' ? 'page' : undefined}
              className={mobileTabClass(activeView === 'bookings')}
            >
              <Ticket className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Bookings</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileAccountOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={mobileAccountOpen}
              className={mobileTabClass(
                mobileAccountOpen || activeView === 'admin'
              )}
            >
              <UserIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Account</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Account Options Bottom Sheet */}
      {user && mobileAccountOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-xs md:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileAccountOpen(false);
          }}
        >
          <div
            ref={mobileSheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Account options"
            className="w-full rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-800)] font-display text-sm font-bold text-white">
                  {initials || 'U'}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[var(--text-primary)]">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {user.email} • {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close account options"
                onClick={() => setMobileAccountOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => handleMenuNavigate('bookings')}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                <Ticket className="h-4 w-4 text-[var(--brand-accent-text)]" aria-hidden="true" />
                <span>My Bookings</span>
              </button>

              {user.role === 'ADMIN' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleMenuNavigate('admin')}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                  >
                    <ShieldCheck
                      className="h-4 w-4 text-[var(--brand-accent-text)]"
                      aria-hidden="true"
                    />
                    <span>Admin Console</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMenuNavigate('verify-tickets')}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                  >
                    <QrCode
                      className="h-4 w-4 text-[var(--brand-accent-text)]"
                      aria-hidden="true"
                    />
                    <span>Verify Tickets</span>
                  </button>
                </>
              )}

              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--brand-accent-text)]" aria-hidden="true" />
                  )}
                  <span>{theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileAccountOpen(false);
                  onLogout();
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-text)',
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
