import { useState } from 'react';
import { Sparkles } from 'lucide-react';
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
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-fuchsia-950/40 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Upcoming Schedule
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Explore Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Filter by venue, category, price, or dates and reserve your seats instantly.
          </p>
        </div>

        <div className="flex gap-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-center">
            <span className="block text-2xl font-bold text-white">{events.length}</span>
            <span className="text-xs text-slate-400">Events</span>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-center">
            <span className="block text-2xl font-bold text-emerald-400">{totalSeats}</span>
            <span className="text-xs text-slate-400">Open Seats</span>
          </div>
        </div>
      </div>

      <EventFilters onSearch={onSearch} />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
          <p className="text-base font-medium text-slate-200">
            No upcoming events match your search criteria.
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Try clearing filters or check back later for new listings.
          </p>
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
