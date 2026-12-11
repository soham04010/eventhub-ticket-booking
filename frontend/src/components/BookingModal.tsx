import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTickets = Number(ticketsInput);
  const validTicketCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seat(s) available.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, parsedTickets);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              {event.eventCode}
            </span>
            <h3 id="booking-modal-title" className="mt-1 text-xl font-bold text-white">
              {event.name}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {event.venue} • {formatDateTime(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="booking-ticket-count"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Number of tickets
            </label>
            <input
              id="booking-ticket-count"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              required
              value={ticketsInput}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base font-semibold text-white focus:border-indigo-500 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              {event.seatsAvailable} seat(s) currently available
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
            <span className="text-sm text-slate-300">Total Price</span>
            <span className="text-xl font-bold text-emerald-400">
              {formatCurrency(validTicketCount * event.ticketPrice)}
            </span>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
