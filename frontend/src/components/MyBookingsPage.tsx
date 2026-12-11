import { useState } from 'react';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { BookingItem } from '../types';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface MyBookingsPageProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onExploreEvents?: () => void;
}

export function MyBookingsPage({
  bookings,
  loading,
  onCancelBooking,
  onExploreEvents,
}: MyBookingsPageProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null);

  const handleConfirmedCancel = async () => {
    if (!pendingCancel) return;
    const targetId = pendingCancel.id;
    setPendingCancel(null);
    setCancellingId(targetId);
    try {
      await onCancelBooking(targetId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section aria-labelledby="bookings-heading" className="space-y-6">
      <div>
        <h1
          id="bookings-heading"
          className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
        >
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Review your confirmed reservations and cancel upcoming tickets if plans change.
        </p>
      </div>

      {loading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading your bookings"
          className="space-y-4"
        >
          {[1, 2].map((n) => (
            <div
              key={n}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center animate-pulse motion-reduce:animate-none"
            >
              <div className="flex-1 space-y-2.5">
                <div className="flex gap-2">
                  <div className="h-5 w-20 rounded-full bg-[var(--surface-subtle)]" />
                  <div className="h-4 w-24 rounded bg-[var(--surface-subtle)]" />
                </div>
                <div className="h-6 w-1/2 rounded bg-[var(--surface-subtle)]" />
                <div className="h-4 w-2/3 rounded bg-[var(--surface-subtle)]" />
              </div>
              <div className="h-10 w-32 rounded-xl bg-[var(--surface-subtle)]" />
            </div>
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-10 text-center shadow-[var(--shadow-card)]">
          <Ticket
            className="mx-auto h-10 w-10 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            You haven&apos;t booked any tickets yet.
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Explore upcoming events to reserve your spot.
          </p>
          {onExploreEvents && (
            <button
              type="button"
              onClick={onExploreEvents}
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--color-cta)] px-5 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[var(--color-cta-hover)]"
            >
              Browse Upcoming Events
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const started = isEventStarted(booking.event.dateTime);
            const canCancel = booking.status === 'confirmed' && !started;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize"
                      style={
                        booking.status === 'confirmed'
                          ? {
                              backgroundColor: 'var(--success-bg)',
                              borderColor: 'var(--success-border)',
                              color: 'var(--success-text)',
                            }
                          : {
                              backgroundColor: 'var(--danger-bg)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }
                      }
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs font-medium text-[var(--text-secondary)]">
                      {booking.event.eventCode}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      Booked {formatDateTime(booking.bookedAt)}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    {booking.event.name}
                  </h2>

                  <div className="flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="h-3.5 w-3.5 text-[var(--color-brand-600)]"
                        aria-hidden="true"
                      />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar
                        className="h-3.5 w-3.5 text-[var(--color-brand-600)]"
                        aria-hidden="true"
                      />
                      {formatDateTime(booking.event.dateTime)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:min-w-[96px] sm:text-right">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
                    </p>
                    <p className="font-display text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  <div className="sm:min-w-[168px] sm:text-right">
                    {canCancel ? (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => setPendingCancel(booking)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    ) : (
                      <span className="inline-block text-xs font-semibold text-[var(--text-muted)]">
                        {booking.status === 'cancelled'
                          ? 'Cancelled'
                          : 'Event already started'}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingCancel)}
        title="Cancel reservation?"
        description={
          pendingCancel
            ? `Are you sure you want to cancel ${pendingCancel.tickets} ticket(s) for "${pendingCancel.event.name}"? Your seats will be released immediately.`
            : ''
        }
        cancelLabel="Keep Booking"
        confirmLabel="Confirm Cancel"
        onCancel={() => setPendingCancel(null)}
        onConfirm={handleConfirmedCancel}
      />
    </section>
  );
}
