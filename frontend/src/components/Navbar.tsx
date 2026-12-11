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
    `inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/25">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">EventPulse</span>
            <p className="text-xs text-slate-400">Live Ticketing & Reservations</p>
          </div>
        </div>

        <nav className="flex items-center gap-2" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => onSelectView('events')}
            className={navBtnClass(activeView === 'events')}
          >
            <CalendarDays className="h-4 w-4" />
            Upcoming Events
          </button>
          <button
            type="button"
            onClick={() => onSelectView('bookings')}
            className={navBtnClass(activeView === 'bookings')}
          >
            <Ticket className="h-4 w-4" />
            My Bookings
          </button>
          {user.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onSelectView('admin')}
              className={navBtnClass(activeView === 'admin')}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Console
            </button>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-slate-100">{user.name}</p>
            <p className="text-xs text-slate-400">
              {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
