import { useState } from 'react';
import { Calendar, Clock, MapPin, Ticket, XCircle } from 'lucide-react';
import { BookingItem } from '../types';
import {
  formatCurrency,
  formatDateStub,
  formatDateTime,
  isEventStarted,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { PriceTag } from './PriceTag';

type BookingTab = 'upcoming' | 'past' | 'cancelled';

interface MyBookingsPageProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onOpenTicket?: (bookingId: string) => void;
  onExploreEvents?: () => void;
}

export function MyBookingsPage({
  bookings,
  loading,
  onCancelBooking,
  onOpenTicket,
  onExploreEvents,
}: MyBookingsPageProps) {
  const [activeTab, setActiveTab] = useState<BookingTab>('upcoming');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null);

  const upcomingBookings = bookings.filter(
    (b) => b.status === 'confirmed' && !isEventStarted(b.event.dateTime)
  );
  const pastBookings = bookings.filter(
    (b) => b.status === 'confirmed' && isEventStarted(b.event.dateTime)
  );
  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');

  const tabs: Array<{ id: BookingTab; label: string; items: BookingItem[] }> = [
    { id: 'upcoming', label: 'Upcoming', items: upcomingBookings },
    { id: 'past', label: 'Past', items: pastBookings },
    { id: 'cancelled', label: 'Cancelled', items: cancelledBookings },
  ];

  const activeItems =
    tabs.find((tab) => tab.id === activeTab)?.items ?? upcomingBookings;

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="bookings-heading"
            className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
          >
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Your event passes, booking times, and instant cancellation management.
          </p>
        </div>

        {!loading && bookings.length > 0 && (
          <div
            role="tablist"
            aria-label="Booking status tabs"
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-[var(--shadow-card)]"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`bookings-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`bookings-panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    selected
                      ? 'bg-[var(--color-brand-800)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      selected
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab.items.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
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
              className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] sm:flex-row motion-reduce:animate-none"
            >
              <div className="skeleton-shimmer h-24 w-full sm:h-auto sm:w-32" />
              <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex-1 space-y-2.5">
                  <div className="skeleton-shimmer h-5 w-24 rounded-full" />
                  <div className="skeleton-shimmer h-6 w-1/2 rounded" />
                  <div className="skeleton-shimmer h-4 w-2/3 rounded" />
                </div>
                <div className="skeleton-shimmer h-10 w-32 rounded-xl" />
              </div>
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
        <div
          id={`bookings-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`bookings-tab-${activeTab}`}
          className="space-y-4"
        >
          {activeItems.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 text-center shadow-[var(--shadow-card)]">
              <Ticket
                className="mx-auto h-8 w-8 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 font-display text-base font-bold text-[var(--text-primary)]">
                No {activeTab} bookings
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {activeTab === 'upcoming'
                  ? 'You have no upcoming reservations right now.'
                  : activeTab === 'past'
                    ? 'Completed past events will appear here after they start.'
                    : 'Any cancelled reservations appear in this tab.'}
              </p>
            </div>
          ) : (
            activeItems.map((booking) => {
              const started = isEventStarted(booking.event.dateTime);
              const isCheckedIn = Boolean(booking.checkedInAt);
              const isConfirmed = booking.status === 'confirmed';
              const canCancel = isConfirmed && !isCheckedIn && !started;
              const stub = formatDateStub(booking.event.dateTime);

              return (
                <article
                  key={booking.id}
                  onClick={(e) => {
                    if (!onOpenTicket || (e.target as HTMLElement).closest('button, a')) {
                      return;
                    }
                    onOpenTicket(booking.id);
                  }}
                  className={`relative flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:flex-row ${
                    onOpenTicket ? 'cursor-pointer hover:border-[var(--color-brand-600)]' : ''
                  }`}
                >
                  {/* Left Ticket Date Stub */}
                  <div
                    data-testid={`ticket-date-stub-${booking.id}`}
                    className={`grid grid-cols-3 items-baseline gap-2 px-5 py-3.5 sm:flex sm:w-32 sm:shrink-0 sm:flex-col sm:items-center sm:justify-center sm:gap-1 sm:py-4 sm:text-center ${
                      isConfirmed
                        ? 'bg-gradient-to-br from-[#0B2545] to-[#134074] text-white'
                        : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="text-left text-[11px] font-bold tracking-widest uppercase opacity-90 sm:text-center">
                      {stub.month}
                    </span>
                    <span className="text-center font-display text-3xl leading-none font-extrabold tabular-nums">
                      {stub.day}
                    </span>
                    <span className="text-right text-xs font-medium opacity-90 sm:text-center">
                      {stub.time}
                    </span>
                  </div>

                  {/* Perforated Divider */}
                  <div
                    data-testid={`ticket-divider-${booking.id}`}
                    aria-hidden="true"
                    className="relative flex items-center justify-center sm:w-4 sm:flex-col"
                  >
                    <div className="h-px w-full border-t-2 border-dashed border-[var(--border-strong)] sm:h-full sm:w-px sm:border-t-0 sm:border-l-2" />
                    <span className="absolute -left-2.5 h-5 w-5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] sm:-top-2.5 sm:left-1/2 sm:-translate-x-1/2" />
                    <span className="absolute -right-2.5 h-5 w-5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-canvas)] sm:-bottom-2.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2" />
                  </div>

                  {/* Main Ticket Body */}
                  <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            isConfirmed
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span className="font-mono text-xs font-medium text-[var(--text-secondary)]">
                          {booking.event.eventCode}
                        </span>
                      </div>

                      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        {onOpenTicket ? (
                          <a
                            href={`/bookings/${booking.id}/ticket`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenTicket(booking.id);
                            }}
                            className="hover:underline"
                          >
                            {booking.event.name}
                          </a>
                        ) : (
                          booking.event.name
                        )}
                      </h2>

                      {booking.ticketCode && (
                        <p className="font-mono text-xs font-semibold text-[var(--brand-accent-text)]">
                          Code: {booking.ticketCode}
                          {isCheckedIn ? ' • Checked in' : ''}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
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

                      <p className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Booked {formatDateTime(booking.bookedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                      <div className="text-left sm:min-w-[130px] sm:text-right">
                        <p className="text-xs text-[var(--text-secondary)]">
                          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} • {formatCurrency(booking.unitPrice ?? Number((booking.totalPrice / booking.tickets).toFixed(2)))}/ea
                        </p>
                        <PriceTag
                          price={booking.totalPrice}
                          size="md"
                          align="right"
                        />
                      </div>

                      {canCancel && (
                        <div className="sm:min-w-[168px] sm:text-right">
                          <button
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingCancel(booking);
                            }}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--danger-bg)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }}
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingCancel)}
        title="Cancel reservation?"
        description={
          pendingCancel
            ? `Are you sure you want to cancel ${pendingCancel.tickets} ticket(s) for "${pendingCancel.event.name}"? Cancelling marks this booking as cancelled and your ${pendingCancel.tickets} ticket(s) will be immediately returned to the event's available seats.`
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
