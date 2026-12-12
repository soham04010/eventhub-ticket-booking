import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '../types';
import {
  formatDateStub,
  formatDateTime,
  getCategoryBadgeClass,
  isEventStarted,
} from '../utils/format';
import { CategoryCoverArt } from './CategoryCoverArt';
import { PriceTag } from './PriceTag';
import { UrgencyBadge } from './UrgencyBadge';
import { UrgencySignals } from './UrgencySignals';

interface HorizontalEventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
  onOpenEvent?: (eventId: string) => void;
}

export function HorizontalEventCard({
  event,
  onBookClick,
  onOpenEvent,
}: HorizontalEventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const lowSeats = event.seatsAvailable > 0 && event.seatsAvailable <= 10;
  const started = isEventStarted(event.dateTime);
  const disabled = soldOut || started;

  const disabledReason = started ? 'Event has started' : 'Sold out';
  const buttonLabel = started
    ? 'Event Started'
    : soldOut
      ? 'Sold Out'
      : 'Book Tickets';
  const tooltipId = `horiz-book-reason-${event.id}`;
  const dateStub = formatDateStub(event.dateTime);

  return (
    <article
      onClick={(e) => {
        if (!onOpenEvent || (e.target as HTMLElement).closest('button, a')) return;
        onOpenEvent(event.id);
      }}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-0.5 hover:border-[var(--color-brand-600)] hover:shadow-[var(--shadow-card-hover)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:flex-row ${onOpenEvent ? 'cursor-pointer' : ''}`}
    >
      {/* Left cover art + date badge */}
      <div className="relative shrink-0 sm:w-52">
        <div className="h-28 sm:h-full [&>div]:h-full">
          <CategoryCoverArt category={event.category} />
        </div>
        <div
          aria-hidden="true"
          className="absolute top-3 right-3 flex flex-col items-center rounded-xl bg-white/95 px-2.5 py-1 text-center shadow-sm"
        >
          <span className="text-[10px] font-bold tracking-wider text-[var(--color-cta)]">
            {dateStub.month}
          </span>
          <span className="font-display text-base leading-tight font-extrabold tabular-nums text-slate-900">
            {dateStub.day}
          </span>
        </div>
      </div>

      {/* Middle details */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
            >
              {event.category}
            </span>
            <span className="font-mono text-xs font-medium text-[var(--text-muted)]">
              {event.eventCode}
            </span>
            {event.urgency ? (
              <UrgencyBadge urgency={event.urgency} />
            ) : started ? (
              <span
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Started
              </span>
            ) : soldOut ? (
              <span
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-text)',
                }}
              >
                Sold out
              </span>
            ) : lowSeats ? (
              <span
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--warning-bg)',
                  borderColor: 'var(--warning-border)',
                  color: 'var(--warning-text)',
                }}
              >
                Only {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
              </span>
            ) : null}
          </div>

          <h2 className="mt-2 font-display text-lg font-bold leading-snug text-[var(--text-primary)] transition group-hover:text-[var(--brand-accent-text)]">
            {onOpenEvent ? (
              <a
                href={`/events/${event.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenEvent(event.id);
                }}
                className="inline-flex min-h-[44px] items-center hover:underline"
              >
                {event.name}
              </a>
            ) : (
              event.name
            )}
          </h2>

          {event.description && (
            <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
              {event.description}
            </p>
          )}
        </div>

        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]"
              aria-hidden="true"
            />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar
              className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]"
              aria-hidden="true"
            />
            <dt className="sr-only">Date and Time</dt>
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex basis-full items-center gap-1.5">
            <Users
              className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]"
              aria-hidden="true"
            />
            <dt className="sr-only">Seat Availability</dt>
            <dd
              className="font-semibold tabular-nums"
              style={{
                color: soldOut
                  ? 'var(--danger-text)'
                  : lowSeats
                    ? 'var(--warning-text)'
                    : 'var(--success-text)',
              }}
            >
              {soldOut ? '0 seats available' : `${event.seatsAvailable} seats available`}
            </dd>
          </div>
        </dl>

        <UrgencySignals
          urgency={event.urgency}
          startsInLabel={event.startsInLabel}
          compact
        />
      </div>

      {/* Right pricing + CTA column */}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-4 sm:w-48 sm:shrink-0 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l sm:p-5">
        <PriceTag
          price={event.price ?? event.ticketPrice}
          originalPrice={event.originalPrice}
          discountPercent={event.discountPercent}
          suffix="per ticket"
          align="right"
        />

        <div className="relative group/btn sm:w-full">
          <button
            type="button"
            disabled={disabled}
            title={disabled ? disabledReason : undefined}
            aria-describedby={disabled ? tooltipId : undefined}
            aria-label={
              disabled
                ? `${event.name} — ${disabledReason}`
                : `Book tickets for ${event.name}`
            }
            onClick={(e) => {
              e.stopPropagation();
              onBookClick(event);
            }}
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 font-display text-sm font-bold transition ${
              disabled
                ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                : 'bg-[var(--color-cta)] text-white shadow-[var(--shadow-cta)] hover:bg-[var(--color-cta-hover)] active:scale-[0.98] motion-reduce:active:scale-100'
            }`}
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{buttonLabel}</span>
          </button>

          {disabled && (
            <span
              id={tooltipId}
              role="tooltip"
              className="pointer-events-none absolute right-0 -top-9 z-10 hidden whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] shadow-lg group-hover/btn:block"
            >
              {disabledReason}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
