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
          className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
        >
          My Bookings
        </h1>
        <p className="mt-1 text-sm text-slate-300">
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
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:flex-row sm:items-center animate-pulse motion-reduce:animate-none"
            >
              <div className="space-y-2.5 flex-1">
                <div className="flex gap-2">
                  <div className="h-5 w-20 rounded-full bg-slate-800" />
                  <div className="h-4 w-24 rounded bg-slate-800" />
                </div>
                <div className="h-6 w-1/2 rounded bg-slate-800" />
                <div className="h-4 w-2/3 rounded bg-slate-800/80" />
              </div>
              <div className="h-10 w-32 rounded-xl bg-slate-800" />
            </div>
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-100">
            You haven&apos;t booked any tickets yet.
          </p>
          <p className="mt-1 text-sm text-slate-300">
            Explore upcoming events to reserve your spot.
          </p>
          {onExploreEvents && (
            <button
              type="button"
              onClick={onExploreEvents}
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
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
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-md sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'border-emerald-400/35 bg-emerald-500/20 text-emerald-200'
                          : 'border-rose-400/35 bg-rose-500/20 text-rose-200'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-300">
                      {booking.event.eventCode}
                    </span>
                    <span className="text-xs text-slate-400">
                      Booked {formatDateTime(booking.bookedAt)}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-white">{booking.event.name}</h2>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                      {formatDateTime(booking.event.dateTime)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 border-t border-slate-800 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-300">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
                    </p>
                    <p className="text-lg font-bold text-white">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel ? (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => setPendingCancel(booking)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      {booking.status === 'cancelled'
                        ? 'Cancelled'
                        : 'Event already started'}
                    </span>
                  )}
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
