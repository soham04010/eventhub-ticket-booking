import { FormEvent, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { AnimatedPrice } from './AnimatedPrice';
import { PriceTag } from './PriceTag';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: string, tickets: number, expectedPrice?: number) => Promise<unknown>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  useFocusTrap(modalRef, true, onClose);

  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changedPrice, setChangedPrice] = useState<number | null>(null);

  const activePrice = changedPrice ?? event.price ?? event.ticketPrice;

  const parsedTickets = Number(ticketsInput);
  const validTicketCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;

  const stepTickets = (delta: number) => {
    const base = validTicketCount >= 1 ? validTicketCount : 1;
    const next = Math.min(event.seatsAvailable, Math.max(1, base + delta));
    setTicketsInput(String(next));
    setError(null);
  };

  const submitBooking = async (expectedPriceOverride?: number) => {
    setError(null);
    setSubmitting(true);
    try {
      if (expectedPriceOverride !== undefined) {
        await onConfirm(event.id, parsedTickets, expectedPriceOverride);
      } else {
        await onConfirm(event.id, parsedTickets);
      }
      onClose();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.code === 'PRICE_CHANGED' &&
        typeof err.details?.currentPrice === 'number'
      ) {
        setChangedPrice(err.details.currentPrice);
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to complete booking');
      }
    } finally {
      setSubmitting(false);
    }
  };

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
    await submitBooking(changedPrice ?? undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--brand-accent-text)]">
              {event.eventCode}
            </span>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]"
            >
              {event.name}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {event.venue} • {formatDateTime(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {changedPrice !== null && (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-xl border p-3 text-sm"
            style={{
              backgroundColor: 'var(--warning-bg)',
              borderColor: 'var(--warning-border)',
              color: 'var(--warning-text)',
            }}
          >
            <p className="font-semibold">
              The price just changed to {formatCurrency(changedPrice)}
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitBooking(changedPrice)}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--color-cta)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
            >
              Continue at {formatCurrency(changedPrice)}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-2.5">
            <PriceTag
              price={activePrice}
              originalPrice={changedPrice === null ? event.originalPrice : null}
              discountPercent={changedPrice === null ? event.discountPercent : null}
              suffix="per ticket"
              size="sm"
            />
          </div>

          <div>
            <label
              htmlFor="booking-ticket-count"
              className="mb-2 block text-sm font-medium text-[var(--text-primary)]"
            >
              Number of tickets
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease tickets"
                disabled={validTicketCount <= 1 || submitting}
                onClick={() => stepTickets(-1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="booking-ticket-count"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                required
                value={ticketsInput}
                onChange={(e) => setTicketsInput(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-2 text-center font-display text-base font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--color-brand-600)]"
              />
              <button
                type="button"
                aria-label="Increase tickets"
                disabled={validTicketCount >= event.seatsAvailable || submitting}
                onClick={() => stepTickets(1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              Min 1, max {event.seatsAvailable} seat(s) available
            </p>
          </div>

          <div
            aria-live="polite"
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3"
          >
            <span className="text-sm font-medium text-[var(--text-secondary)]">Total Price</span>
            <AnimatedPrice
              amount={validTicketCount * activePrice}
              className="font-display text-xl font-extrabold"
              style={{ color: 'var(--success-text)' }}
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] active:scale-[0.98] motion-reduce:active:scale-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] flex-1 rounded-xl bg-[var(--color-cta)] py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-60"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
