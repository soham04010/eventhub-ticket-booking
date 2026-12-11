import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarSearch,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { EventItem, EventSortField, PaginationMeta, SortOrder } from '../types';
import { getActiveFilterChips, parseCategories } from '../utils/searchQuery';
import { BookingModal } from './BookingModal';
import { FilterSidebar } from './FilterSidebar';
import { HorizontalEventCard } from './HorizontalEventCard';

interface SortOption {
  label: string;
  sortBy: EventSortField;
  sortOrder: SortOrder;
}

const SORT_OPTIONS: SortOption[] = [
  { label: 'Soonest', sortBy: 'dateTime', sortOrder: 'asc' },
  { label: 'Price: Low to High', sortBy: 'ticketPrice', sortOrder: 'asc' },
  { label: 'Price: High to Low', sortBy: 'ticketPrice', sortOrder: 'desc' },
  { label: 'Seats Left', sortBy: 'seatsAvailable', sortOrder: 'desc' },
];

interface EventsResultsPageProps {
  events: EventItem[];
  pagination: PaginationMeta;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  params: EventSearchParams;
  onParamsChange: (nextParams: EventSearchParams) => void;
  onOpenEvent?: (eventId: string) => void;
  onBookTickets: (eventId: string, tickets: number) => Promise<unknown>;
}

export function EventsResultsPage({
  events,
  pagination,
  loading,
  error = null,
  onRetry,
  params,
  onParamsChange,
  onOpenEvent,
  onBookTickets,
}: EventsResultsPageProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [venueDraft, setVenueDraft] = useState<string | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = useState<string | null>(null);

  const nameTimerRef = useRef<number | null>(null);
  const venueTimerRef = useRef<number | null>(null);
  const priceTimerRef = useRef<number | null>(null);
  const latestParamsRef = useRef(params);

  useEffect(() => {
    latestParamsRef.current = params;
  }, [params]);

  useEffect(() => {
    return () => {
      if (nameTimerRef.current !== null) window.clearTimeout(nameTimerRef.current);
      if (venueTimerRef.current !== null) window.clearTimeout(venueTimerRef.current);
      if (priceTimerRef.current !== null) window.clearTimeout(priceTimerRef.current);
    };
  }, []);

  const currentSortBy = params.sortBy ?? 'dateTime';
  const currentSortOrder = params.sortOrder ?? 'asc';
  const chips = getActiveFilterChips(params);

  const handleToggleCategory = (cat: string) => {
    const existing = parseCategories(params.category);
    const exists = existing.includes(cat);
    const updated = exists ? existing.filter((c) => c !== cat) : [...existing, cat];
    const next: EventSearchParams = { ...params, page: 1 };
    if (updated.length > 0) {
      next.category = updated.join(',');
    } else {
      delete next.category;
    }
    onParamsChange(next);
  };

  const handleNameChange = (val: string) => {
    setNameDraft(val);
    if (nameTimerRef.current !== null) {
      window.clearTimeout(nameTimerRef.current);
    }
    nameTimerRef.current = window.setTimeout(() => {
      const next: EventSearchParams = { ...latestParamsRef.current, page: 1 };
      if (val.trim()) {
        next.name = val.trim();
      } else {
        delete next.name;
      }
      setNameDraft(null);
      onParamsChange(next);
    }, 200);
  };

  const handleVenueChange = (val: string) => {
    setVenueDraft(val);
    if (venueTimerRef.current !== null) {
      window.clearTimeout(venueTimerRef.current);
    }
    venueTimerRef.current = window.setTimeout(() => {
      const next: EventSearchParams = { ...latestParamsRef.current, page: 1 };
      if (val.trim()) {
        next.venue = val.trim();
      } else {
        delete next.venue;
      }
      setVenueDraft(null);
      onParamsChange(next);
    }, 200);
  };

  const handleMaxPriceChange = (val: string) => {
    setMaxPriceDraft(val);
    if (priceTimerRef.current !== null) {
      window.clearTimeout(priceTimerRef.current);
    }
    priceTimerRef.current = window.setTimeout(() => {
      const next: EventSearchParams = { ...latestParamsRef.current, page: 1 };
      if (val !== '' && Number(val) < 10000) {
        next.maxPrice = val;
      } else {
        delete next.maxPrice;
      }
      setMaxPriceDraft(null);
      onParamsChange(next);
    }, 200);
  };

  const handleClearAll = () => {
    if (nameTimerRef.current !== null) window.clearTimeout(nameTimerRef.current);
    if (venueTimerRef.current !== null) window.clearTimeout(venueTimerRef.current);
    if (priceTimerRef.current !== null) window.clearTimeout(priceTimerRef.current);
    setNameDraft(null);
    setVenueDraft(null);
    setMaxPriceDraft(null);
    onParamsChange({});
  };

  const handleRemoveChip = (removeFn: (p: EventSearchParams) => EventSearchParams) => {
    if (nameTimerRef.current !== null) window.clearTimeout(nameTimerRef.current);
    if (venueTimerRef.current !== null) window.clearTimeout(venueTimerRef.current);
    if (priceTimerRef.current !== null) window.clearTimeout(priceTimerRef.current);
    setNameDraft(null);
    setVenueDraft(null);
    setMaxPriceDraft(null);
    onParamsChange(removeFn(params));
  };

  const displayName = nameDraft !== null ? nameDraft : (params.name ?? '');
  const displayVenue = venueDraft !== null ? venueDraft : (params.venue ?? '');
  const displayMaxPrice =
    maxPriceDraft !== null ? maxPriceDraft : (params.maxPrice ?? '');

  return (
    <section
      aria-labelledby="results-page-heading"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* Top Bar: Result Count + Mobile Filter Trigger + Sort Tabs + Active Chips */}
      <div className="mb-6 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              id="results-page-heading"
              className="font-display text-xl font-extrabold text-[var(--text-primary)] sm:text-2xl"
            >
              Browse Events
            </h1>
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {pagination.total} {pagination.total === 1 ? 'event' : 'events'} found
            </p>
          </div>

          <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters
            </button>

            <div
              role="group"
              aria-label="Sort events"
              className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:min-w-0 sm:flex-wrap sm:items-center"
            >
              {SORT_OPTIONS.map((option) => {
                const active =
                  currentSortBy === option.sortBy &&
                  currentSortOrder === option.sortOrder;
                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onParamsChange({
                        ...params,
                        sortBy: option.sortBy,
                        sortOrder: option.sortOrder,
                        page: 1,
                      })
                    }
                    className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-[var(--color-brand-800)] bg-[var(--color-brand-800)] text-white shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {chips.length > 0 && (
          <div
            role="region"
            aria-label="Active filters"
            className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3"
          >
            {chips.map((chip) => (
              <span
                key={chip.id}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] pl-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  aria-label={chip.ariaLabel}
                  onClick={() => handleRemoveChip(chip.remove)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Grid: Left Sidebar + Horizontal Results */}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <FilterSidebar
          params={params}
          nameValue={displayName}
          venueValue={displayVenue}
          maxPriceValue={displayMaxPrice}
          onNameChange={handleNameChange}
          onToggleCategory={handleToggleCategory}
          onVenueChange={handleVenueChange}
          onMaxPriceChange={handleMaxPriceChange}
          onStartDateChange={(val) =>
            onParamsChange({
              ...params,
              startDate: val || undefined,
              page: 1,
            })
          }
          onEndDateChange={(val) =>
            onParamsChange({
              ...params,
              endDate: val || undefined,
              page: 1,
            })
          }
          onToggleHideSoldOut={() =>
            onParamsChange({
              ...params,
              hideSoldOut: !params.hideSoldOut || undefined,
              page: 1,
            })
          }
          onClearAll={handleClearAll}
          mobileOpen={mobileFiltersOpen}
          onCloseMobile={() => setMobileFiltersOpen(false)}
        />

        <div className="space-y-4">
          {loading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Loading events"
              className="space-y-4"
            >
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="flex h-44 flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] sm:flex-row motion-reduce:animate-none"
                >
                  <div className="skeleton-shimmer h-24 sm:h-full sm:w-52" />
                  <div className="flex-1 space-y-3 p-5">
                    <div className="skeleton-shimmer h-5 w-1/3 rounded" />
                    <div className="skeleton-shimmer h-6 w-2/3 rounded" />
                    <div className="skeleton-shimmer h-4 w-1/2 rounded" />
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
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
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
                No upcoming events match your selected filters.
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Try removing a filter chip, raising the price slider, or clearing all filters.
              </p>
              <button
                type="button"
                onClick={handleClearAll}
                className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div
                role="region"
                aria-label="Event search results"
                className="space-y-4"
              >
                {events.map((event) => (
                  <HorizontalEventCard
                    key={event.id}
                    event={event}
                    onBookClick={(evt) => setSelectedEvent(evt)}
                    onOpenEvent={onOpenEvent}
                  />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 shadow-[var(--shadow-card)]"
                >
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={pagination.page <= 1}
                    onClick={() =>
                      onParamsChange({ ...params, page: pagination.page - 1 })
                    }
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </button>

                  <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      onParamsChange({ ...params, page: pagination.page + 1 })
                    }
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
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
