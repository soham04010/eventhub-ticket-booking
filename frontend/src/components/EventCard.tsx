import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '../types';
import {
  formatCurrency,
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
  const started = isEventStarted(event.dateTime);
  const disabled = soldOut || started;

  const disabledReason = started ? 'Event has started' : 'Sold out';
  const buttonLabel = started
    ? 'Event Started'
    : soldOut
      ? 'Sold Out'
      : 'Book Tickets';
  const tooltipId = `book-reason-${event.id}`;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg transition hover:-translate-y-0.5 hover:border-indigo-500/50">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-300">{event.eventCode}</span>
        </div>

        <h2 className="mt-3 text-lg font-bold leading-snug text-white transition group-hover:text-indigo-300">
          {event.name}
        </h2>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-300">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
            <dt className="sr-only">Date and Time</dt>
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-indigo-400" aria-hidden="true" />
            <dt className="sr-only">Seat Availability</dt>
            <dd className={soldOut ? 'font-semibold text-rose-300' : 'text-slate-200'}>
              {soldOut ? '0 seats available' : `${event.seatsAvailable} seats available`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <div>
          <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Ticket Price
          </span>
          <span className="text-xl font-bold text-white">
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
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              disabled
                ? 'cursor-not-allowed border border-slate-700 bg-slate-800 text-slate-400'
                : 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500'
            }`}
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            {buttonLabel}
          </button>

          {disabled && (
            <span
              id={tooltipId}
              role="tooltip"
              className="pointer-events-none absolute right-0 -top-9 z-10 hidden whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-200 shadow-lg group-hover/btn:block"
            >
              {disabledReason}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
