import { useState } from 'react';
import { AlertCircle, CalendarSearch, RotateCcw, Sparkles } from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { EventItem } from '../types';
import { isEventStarted } from '../utils/format';
import { BookingModal } from './BookingModal';
import { CategoryTiles } from './CategoryTiles';
import { EventCard } from './EventCard';
import { EventFilters } from './EventFilters';
import { HappeningSoonCarousel } from './HappeningSoonCarousel';
import { TrustStrip } from './TrustStrip';

interface EventsDashboardProps {
  events: EventItem[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSearch: (params: EventSearchParams) => void;
  onBrowseAll?: () => void;
  onOpenEvent?: (eventId: string) => void;
  onBookTickets: (eventId: string, tickets: number) => Promise<unknown>;
  activeFilters?: EventSearchParams;
  isSearchResults?: boolean;
}

export function EventsDashboard({
  events,
  loading,
  error = null,
  onRetry,
  onSearch,
  onBrowseAll,
  onOpenEvent,
  onBookTickets,
  activeFilters,
  isSearchResults = false,
}: EventsDashboardProps) {
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const totalSeats = events.reduce((sum, evt) => sum + evt.seatsAvailable, 0);

  const happeningSoonEvents = !isSearchResults
    ? events
        .filter((evt) => !isEventStarted(evt.dateTime))
        .slice()
        .sort(
          (a, b) =>
            new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
        )
        .slice(0, 6)
    : [];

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

      <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 sm:px-6 lg:px-8">
        <div className="-mt-10 sm:-mt-12">
          <EventFilters
            key={JSON.stringify(activeFilters ?? {})}
            onSearch={onSearch}
            initialValues={activeFilters}
          />
        </div>

        <TrustStrip />

        <CategoryTiles
          selectedCategory={activeFilters?.category ?? ''}
          onSelectCategory={(category) =>
            onSearch({
              ...(activeFilters ?? {}),
              category,
            })
          }
        />

        {!isSearchResults && !loading && !error && happeningSoonEvents.length > 0 && (
          <HappeningSoonCarousel
            events={happeningSoonEvents}
            onBookClick={(evt) => setSelectedEvent(evt)}
          />
        )}

        <div className="space-y-6">
          {isSearchResults ? (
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
          ) : (
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                All Upcoming Events
              </h2>
              {onBrowseAll && (
                <button
                  type="button"
                  onClick={onBrowseAll}
                  className="inline-flex min-h-[44px] items-center rounded-xl px-2 text-sm font-semibold text-[var(--color-brand-700)] hover:underline"
                >
                  Open full filter view
                </button>
              )}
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
                  className="flex h-80 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] animate-pulse motion-reduce:animate-none"
                >
                  <div className="h-24 w-full bg-[var(--surface-subtle)]" />
                  <div className="space-y-3 p-5">
                    <div className="h-6 w-3/4 rounded bg-[var(--surface-subtle)]" />
                    <div className="h-4 w-full rounded bg-[var(--surface-subtle)]" />
                    <div className="h-4 w-2/3 rounded bg-[var(--surface-subtle)]" />
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] p-5 pt-4">
                    <div className="h-6 w-20 rounded bg-[var(--surface-subtle)]" />
                    <div className="h-10 w-28 rounded-xl bg-[var(--surface-subtle)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-2xl border p-8 text-center shadow-[var(--shadow-card)]"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              <AlertCircle className="mx-auto h-10 w-10" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-bold">{error}</p>
              <p className="mt-1 text-sm opacity-90">
                Please check your connection and try loading events again.
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </button>
              )}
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
                Try clearing filters, expanding your date range, or browsing all categories.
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
            <div
              role="region"
              aria-label="All upcoming events"
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onBookClick={(evt) => setSelectedEvent(evt)}
                  onOpenEvent={onOpenEvent}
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
