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

  const buttonLabel = started
    ? 'Event Started'
    : soldOut
      ? 'Sold Out'
      : 'Book Tickets';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 shadow-lg transition hover:-translate-y-0.5 hover:border-indigo-500/40">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-white transition group-hover:text-indigo-300">
          {event.name}
        </h3>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
            <dd className={soldOut ? 'font-semibold text-rose-400' : 'text-slate-300'}>
              {soldOut ? '0 seats available' : `${event.seatsAvailable} seats available`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
        <div>
          <span className="block text-[11px] uppercase tracking-wider text-slate-400">
            Ticket Price
          </span>
          <span className="text-xl font-bold text-white">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick(event)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            disabled
              ? 'cursor-not-allowed border border-slate-700 bg-slate-800 text-slate-500'
              : 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-400'
          }`}
        >
          <Ticket className="h-4 w-4" />
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
