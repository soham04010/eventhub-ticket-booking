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
  activeFilters?: EventSearchParams;
  isSearchResults?: boolean;
}

export function EventsDashboard({
  events,
  loading,
  onSearch,
  onBookTickets,
  activeFilters,
  isSearchResults = false,
}: EventsDashboardProps) {
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const totalSeats = events.reduce((sum, evt) => sum + evt.seatsAvailable, 0);

  return (
    <section aria-labelledby="events-heading">
      <div className="w-full bg-hero-canopy text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-4 pt-8 pb-16 sm:flex-row sm:items-end sm:px-6 sm:pt-10 sm:pb-20 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
              <span>Real-Time Seat Availability</span>
            </div>
            <h1
              id="events-heading"
              className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl"
            >
              Explore Upcoming Events &amp; Live Experiences
            </h1>
            <p className="mt-2 text-sm text-blue-100 sm:text-base">
              Search verified concerts, conferences, sports fixtures, and theatre performances with instant seat confirmation.
            </p>
          </div>

          <div className="flex shrink-0 gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center backdrop-blur">
              <span className="block font-display text-xl font-bold tabular-nums text-white sm:text-2xl">
                {events.length}
              </span>
              <span className="text-xs font-medium text-blue-100">Events</span>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center backdrop-blur">
              <span className="block font-display text-xl font-bold tabular-nums text-emerald-300 sm:text-2xl">
                {totalSeats}
              </span>
              <span className="text-xs font-medium text-blue-100">Open Seats</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="-mt-10 sm:-mt-12">
          <EventFilters
            key={JSON.stringify(activeFilters ?? {})}
            onSearch={onSearch}
            initialValues={activeFilters}
          />
        </div>

        <div className="mt-8 space-y-6">
          {isSearchResults && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  Search Results ({events.length})
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Showing upcoming events matching your active query filters.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSearch({})}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                Back to all upcoming events
              </button>
            </div>
          )}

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
                  className="flex h-64 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] animate-pulse motion-reduce:animate-none"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <div className="h-5 w-20 rounded-full bg-[var(--surface-subtle)]" />
                      <div className="h-4 w-24 rounded bg-[var(--surface-subtle)]" />
                    </div>
                    <div className="h-6 w-3/4 rounded bg-[var(--surface-subtle)]" />
                    <div className="h-4 w-full rounded bg-[var(--surface-subtle)]" />
                    <div className="h-4 w-2/3 rounded bg-[var(--surface-subtle)]" />
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                    <div className="h-6 w-16 rounded bg-[var(--surface-subtle)]" />
                    <div className="h-10 w-28 rounded-xl bg-[var(--surface-subtle)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-10 text-center shadow-[var(--shadow-card)]">
              <CalendarSearch
                className="mx-auto h-10 w-10 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                No upcoming events match your search criteria.
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Try resetting your filters or check back later for new listings.
              </p>
              <button
                type="button"
                onClick={() => onSearch({})}
                className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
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
        </div>
      </div>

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
