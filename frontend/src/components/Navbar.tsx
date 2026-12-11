import { CalendarDays, LogOut, ShieldCheck, Ticket } from 'lucide-react';
import { User } from '../types';

export type ActiveView = 'events' | 'bookings' | 'admin';

interface NavbarProps {
  user: User;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onLogout: () => void;
}

export function Navbar({ user, activeView, onSelectView, onLogout }: NavbarProps) {
  const navBtnClass = (isActive: boolean) =>
    `inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/25">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">EventPulse</span>
              <p className="text-xs text-slate-400">Live Ticketing & Reservations</p>
            </div>
          </div>

          <div className="flex items-center gap-3 lg:hidden">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-100">{user.name}</p>
              <p className="text-xs text-slate-400">
                {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        <nav
          className="flex flex-wrap items-center gap-2"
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
          <button
            type="button"
            aria-current={activeView === 'bookings' ? 'page' : undefined}
            onClick={() => onSelectView('bookings')}
            className={navBtnClass(activeView === 'bookings')}
          >
            <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>My Bookings</span>
          </button>
          {user.role === 'ADMIN' && (
            <button
              type="button"
              aria-current={activeView === 'admin' ? 'page' : undefined}
              onClick={() => onSelectView('admin')}
              className={navBtnClass(activeView === 'admin')}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Admin Console</span>
            </button>
          )}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-100">{user.name}</p>
            <p className="text-xs text-slate-400">
              {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
