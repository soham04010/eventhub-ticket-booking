import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '../types';
import {
  formatCurrency,
  formatDateStub,
  formatDateTime,
  getCategoryBadgeClass,
  isEventStarted,
} from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const lowSeats = event.seatsAvailable > 0 && event.seatsAvailable < 10;
  const started = isEventStarted(event.dateTime);
  const disabled = soldOut || started;

  const disabledReason = started ? 'Event has started' : 'Sold out';
  const buttonLabel = started
    ? 'Event Started'
    : soldOut
      ? 'Sold Out'
      : 'Book Tickets';
  const tooltipId = `book-reason-${event.id}`;
  const dateStub = formatDateStub(event.dateTime);

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-[var(--color-brand-600)] hover:shadow-[var(--shadow-card-hover)]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
            >
              {event.category}
            </span>
            <span className="font-mono text-xs font-medium text-[var(--text-muted)]">
              {event.eventCode}
            </span>
          </div>

          <div
            aria-hidden="true"
            className="flex shrink-0 flex-col items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-1 text-center"
          >
            <span className="text-[10px] font-bold tracking-wider text-[var(--color-cta)]">
              {dateStub.month}
            </span>
            <span className="font-display text-base leading-tight font-extrabold tabular-nums text-[var(--text-primary)]">
              {dateStub.day}
            </span>
          </div>
        </div>

        <h2 className="mt-3 font-display text-lg font-bold leading-snug text-[var(--text-primary)] transition group-hover:text-[var(--color-brand-700)]">
          {event.name}
        </h2>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-secondary)]">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]" aria-hidden="true" />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]" aria-hidden="true" />
            <dt className="sr-only">Date and Time</dt>
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]" aria-hidden="true" />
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
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Ticket Price
          </span>
          <span className="font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <div className="relative group/btn">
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
            onClick={() => onBookClick(event)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold transition ${
              disabled
                ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                : 'bg-[var(--color-cta)] text-white shadow-[var(--shadow-cta)] hover:bg-[var(--color-cta-hover)]'
            }`}
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            {buttonLabel}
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
