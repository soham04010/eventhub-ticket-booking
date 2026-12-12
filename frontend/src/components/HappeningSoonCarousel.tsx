import { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types';
import { formatDateStub, formatDateTime } from '../utils/format';
import { CategoryCoverArt } from './CategoryCoverArt';
import { PriceTag } from './PriceTag';
import { UrgencyBadge } from './UrgencyBadge';
import { UrgencySignals } from './UrgencySignals';

interface HappeningSoonCarouselProps {
  events: EventItem[];
  onBookClick: (event: EventItem) => void;
  onOpenEvent?: (eventId: string) => void;
}

export function HappeningSoonCarousel({
  events,
  onBookClick,
  onOpenEvent,
}: HappeningSoonCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  if (events.length === 0) return null;

  const scrollTrack = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * 330, behavior: 'smooth' });
  };

  return (
    <section aria-label="Happening soon" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)] sm:text-xl">
            Happening soon
          </h2>
          <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
            Next upcoming events on the live calendar.
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            aria-label="Scroll happening soon left"
            onClick={() => scrollTrack(-1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Scroll happening soon right"
            onClick={() => scrollTrack(1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        data-testid="happening-soon-track"
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pr-6 pb-2 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] sm:pr-0 sm:[mask-image:none]"
      >
        {events.map((event) => {
          const soldOut = event.seatsAvailable <= 0;
          const lowSeats = event.seatsAvailable > 0 && event.seatsAvailable <= 10;
          const dateStub = formatDateStub(event.dateTime);

          return (
            <article
              key={`soon-${event.id}`}
              onClick={(e) => {
                if (!onOpenEvent || (e.target as HTMLElement).closest('button, a')) return;
                onOpenEvent(event.id);
              }}
              className={`flex w-[84%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-0.5 hover:border-[var(--color-brand-600)] hover:shadow-[var(--shadow-card-hover)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[310px] ${onOpenEvent ? 'cursor-pointer' : ''}`}
            >
              <div>
                <div className="relative">
                  <CategoryCoverArt category={event.category} compact />
                  <div className="absolute top-2.5 right-2.5 flex flex-col items-center rounded-xl bg-white/95 px-2 py-0.5 text-center shadow-sm">
                    <span className="text-[9px] font-bold tracking-wider text-[var(--color-cta)]">
                      {dateStub.month}
                    </span>
                    <span className="font-display text-sm leading-tight font-extrabold tabular-nums text-slate-900">
                      {dateStub.day}
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand-accent-text)]">
                      {event.category}
                    </span>
                    {event.urgency ? (
                      <UrgencyBadge urgency={event.urgency} />
                    ) : (
                      lowSeats && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: 'var(--warning-bg)',
                            borderColor: 'var(--warning-border)',
                            color: 'var(--warning-text)',
                          }}
                        >
                          Only {event.seatsAvailable}{' '}
                          {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
                        </span>
                      )
                    )}
                  </div>

                  <h3 className="mt-1.5 font-display text-base font-bold text-[var(--text-primary)]">
                    {onOpenEvent ? (
                      <a
                        href={`/events/${event.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenEvent(event.id);
                        }}
                        className="hover:underline"
                      >
                        {event.name}
                      </a>
                    ) : (
                      event.name
                    )}
                  </h3>

                  <div className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]" aria-hidden="true" />
                      <span className="truncate">{event.venue}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]" aria-hidden="true" />
                      <span>{formatDateTime(event.dateTime)}</span>
                    </p>
                  </div>

                  <UrgencySignals
                    urgency={event.urgency}
                    startsInLabel={event.startsInLabel}
                    compact
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-3">
                <PriceTag
                  price={event.price ?? event.ticketPrice}
                  originalPrice={event.originalPrice}
                  discountPercent={event.discountPercent}
                  suffix="per ticket"
                  size="sm"
                />

                <button
                  type="button"
                  disabled={soldOut}
                  title={soldOut ? 'Sold out' : undefined}
                  aria-label={
                    soldOut
                      ? `Reserve ${event.name} — Sold out`
                      : `Reserve tickets for ${event.name}`
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onBookClick(event);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-bold transition ${
                    soldOut
                      ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                      : 'bg-[var(--color-cta)] text-white shadow-[var(--shadow-cta)] hover:bg-[var(--color-cta-hover)] active:scale-[0.98] motion-reduce:active:scale-100'
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{soldOut ? 'Sold Out' : 'Reserve'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
