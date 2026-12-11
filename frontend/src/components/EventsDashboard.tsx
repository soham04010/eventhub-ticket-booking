import { useState } from 'react';
import { CalendarSearch, Sparkles } from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { EventItem } from '../types';
import { BookingModal } from './BookingModal';
import { EventCard } from './EventCard';
import { EventFilters } from './EventFilters';

interface EventsDashboardProps {
  events: EventItem[];
  loading: boolean;
  onSearch: (params: EventSearchParams) => void;
  onBookTickets: (eventId: string, tickets: number) => Promise<void>;
}

export function EventsDashboard({
  events,
  loading,
  onSearch,
  onBookTickets,
}: EventsDashboardProps) {
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const totalSeats = events.reduce((sum, evt) => sum + evt.seatsAvailable, 0);

  return (
    <section aria-labelledby="events-heading" className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-500/25 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Upcoming Schedule
          </div>
          <h1
            id="events-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl"
          >
            Explore Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Filter by venue, category, price, or dates and reserve your seats instantly.
          </p>
        </div>

        <div className="flex gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-center">
            <span className="block text-2xl font-bold text-white">{events.length}</span>
            <span className="text-xs text-slate-300">Events</span>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-center">
            <span className="block text-2xl font-bold text-emerald-300">{totalSeats}</span>
            <span className="text-xs text-slate-300">Open Seats</span>
          </div>
        </div>
      </div>

      <EventFilters onSearch={onSearch} />

      {loading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading upcoming events"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="flex h-64 flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-5 animate-pulse motion-reduce:animate-none"
            >
              <div className="space-y-3">
                <div className="flex justify-between">
                  <div className="h-5 w-20 rounded-full bg-slate-800" />
                  <div className="h-4 w-24 rounded bg-slate-800" />
                </div>
                <div className="h-6 w-3/4 rounded bg-slate-800" />
                <div className="h-4 w-full rounded bg-slate-800/80" />
                <div className="h-4 w-2/3 rounded bg-slate-800/80" />
              </div>
              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                <div className="h-6 w-16 rounded bg-slate-800" />
                <div className="h-10 w-28 rounded-xl bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <CalendarSearch className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-100">
            No upcoming events match your search criteria.
          </p>
          <p className="mt-1 text-sm text-slate-300">
            Try resetting your filters or check back later for new listings.
          </p>
          <button
            type="button"
            onClick={() => onSearch({})}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBookClick={(evt) => setSelectedEvent(evt)}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={onBookTickets}
        />
      )}
    </section>
  );
}
