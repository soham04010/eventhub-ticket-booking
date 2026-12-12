import { FormEvent, lazy, Suspense, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Lock,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { BookingItem, EventItem } from '../types';
import {
  formatCurrency,
  formatDateStub,
  formatDateTime,
  getCategoryBadgeClass,
  isEventStarted,
} from '../utils/format';
import { AnimatedPrice } from './AnimatedPrice';
import { CategoryCoverArt } from './CategoryCoverArt';
import { PriceTag } from './PriceTag';
import { UrgencyBadge } from './UrgencyBadge';
import { UrgencySignals } from './UrgencySignals';

const LazyEventLeafletMap = lazy(() => import('./EventLeafletMap'));

function getPerformersHeading(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'conference') return 'Speakers';
  if (normalized === 'concert') return 'Artists & Bands';
  return 'Featured Lineup';
}

interface BookingConfirmationResult {
  booking: BookingItem;
  event: EventItem;
}

interface EventDetailPageProps {
  event: EventItem | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onBack: () => void;
  onBookTickets: (
    eventId: string,
    tickets: number,
    expectedPrice?: number
  ) => Promise<BookingConfirmationResult>;
  onGoToMyBookings: () => void;
  onViewTicket?: (bookingId: string) => void;
}

export function EventDetailPage({
  event,
  loading,
  error = null,
  onRetry,
  onBack,
  onBookTickets,
  onGoToMyBookings,
  onViewTicket,
}: EventDetailPageProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [changedPrice, setChangedPrice] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState<BookingConfirmationResult | null>(null);

  if (loading && !event) {
    return (
      <section
        aria-label="Loading event details"
        className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div
          role="status"
          aria-busy="true"
          className="space-y-6 motion-reduce:animate-none"
        >
          <div className="skeleton-shimmer h-56 w-full rounded-3xl" />
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <div className="skeleton-shimmer h-64 rounded-2xl" />
            <div className="skeleton-shimmer h-72 rounded-2xl" />
          </div>
        </div>
      </section>
    );
  }

  if (error || !event) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Events
        </button>

        <div
          role="alert"
          className="rounded-2xl border p-8 text-center shadow-[var(--shadow-card)]"
          style={{
            backgroundColor: 'var(--danger-bg)',
            borderColor: 'var(--danger-border)',
            color: 'var(--danger-text)',
          }}
        >
          <AlertCircle className="mx-auto h-10 w-10" aria-hidden="true" />
          <p className="mt-3 font-display text-lg font-bold">
            {error || 'Event could not be found.'}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-cta-hover)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      </section>
    );
  }

  const activeEvent = confirmed?.event ?? event;
  const activeUnitPrice = changedPrice ?? activeEvent.price ?? activeEvent.ticketPrice;
  const soldOut = activeEvent.seatsAvailable <= 0;
  const lowSeats = activeEvent.seatsAvailable > 0 && activeEvent.seatsAvailable <= 10;
  const started = isEventStarted(activeEvent.dateTime);
  const disabled = soldOut || started;
  const disabledReason = started ? 'Event has started' : 'Sold out';
  const dateStub = formatDateStub(activeEvent.dateTime);

  const parsedTickets = Number(ticketsInput);
  const validTicketCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;

  const stepTickets = (delta: number) => {
    const base = validTicketCount >= 1 ? validTicketCount : 1;
    const next = Math.min(activeEvent.seatsAvailable, Math.max(1, base + delta));
    setTicketsInput(String(next));
    setBookError(null);
  };

  const executeDetailBooking = async (expectedPriceOverride?: number) => {
    setBookError(null);
    setSubmitting(true);
    try {
      const result =
        expectedPriceOverride !== undefined
          ? await onBookTickets(activeEvent.id, parsedTickets, expectedPriceOverride)
          : await onBookTickets(activeEvent.id, parsedTickets);
      setChangedPrice(null);
      setConfirmed(result);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.code === 'PRICE_CHANGED' &&
        typeof err.details?.currentPrice === 'number'
      ) {
        setChangedPrice(err.details.currentPrice);
        setBookError(null);
      } else {
        setBookError(err instanceof Error ? err.message : 'Unable to complete booking');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setBookError('Please select a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > activeEvent.seatsAvailable) {
      setBookError(`Only ${activeEvent.seatsAvailable} seat(s) left.`);
      return;
    }

    await executeDetailBooking(changedPrice ?? undefined);
  };

  const reasonId = `detail-disabled-reason-${activeEvent.id}`;

  return (
    <section
      aria-labelledby="detail-event-title"
      className="mx-auto max-w-6xl px-4 py-6 pb-60 sm:px-6 sm:pb-56 lg:px-8 lg:py-8 lg:pb-12"
    >
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition hover:border-[var(--border-strong)] sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Events
      </button>

      {/* Large Cover Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
        <div className="h-52 sm:h-64 [&>div]:h-full">
          <CategoryCoverArt category={activeEvent.category} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />

        <div
          aria-hidden="true"
          className="absolute top-4 right-4 flex flex-col items-center rounded-2xl bg-white/95 px-3 py-1.5 text-center shadow-md"
        >
          <span className="text-[11px] font-bold tracking-wider text-[var(--color-cta)]">
            {dateStub.month}
          </span>
          <span className="font-display text-xl leading-tight font-extrabold tabular-nums text-slate-900">
            {dateStub.day}
          </span>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(activeEvent.category)}`}
            >
              {activeEvent.category}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-medium text-white backdrop-blur">
              {activeEvent.eventCode}
            </span>
          </div>

          <h1
            id="detail-event-title"
            className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            {activeEvent.name}
          </h1>

          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-blue-100 sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-orange-300" aria-hidden="true" />
              {formatDateTime(activeEvent.dateTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-orange-300" aria-hidden="true" />
              {activeEvent.venue}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content + Sticky Right Booking Card / Mobile Bottom Bar */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Venue &amp; Schedule
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                  Venue
                </dt>
                <dd className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                  {activeEvent.venue}
                </dd>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                  Start Time
                </dt>
                <dd className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                  {formatDateTime(activeEvent.dateTime)}
                </dd>
              </div>

              {activeEvent.address && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5 sm:col-span-2">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Navigation className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                    Full Address
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                    {activeEvent.address}
                  </dd>
                </div>
              )}
            </dl>

            {activeEvent.description && (
              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  About This Event
                </h3>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                  {activeEvent.description}
                </p>
              </div>
            )}

            <UrgencySignals
              urgency={activeEvent.urgency}
              startsInLabel={activeEvent.startsInLabel}
            />
          </div>

          {activeEvent.performers && activeEvent.performers.length > 0 && (
            <section
              aria-labelledby="detail-performers-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <h2
                id="detail-performers-heading"
                className="flex items-center gap-2 font-display text-lg font-bold text-[var(--text-primary)]"
              >
                <Sparkles className="h-5 w-5 text-[var(--color-cta)]" aria-hidden="true" />
                {getPerformersHeading(activeEvent.category)}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {activeEvent.performers.map((performer, idx) => (
                  <li
                    key={performer.id ?? `${performer.name}-${performer.role}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-3"
                  >
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      {performer.name}
                    </span>
                    <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold capitalize text-[var(--text-secondary)]">
                      {performer.role}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {activeEvent.latitude != null && activeEvent.longitude != null && (
            <section
              aria-labelledby="detail-map-heading"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="detail-map-heading"
                    className="font-display text-lg font-bold text-[var(--text-primary)]"
                  >
                    Location Map
                  </h2>
                  {(activeEvent.address || activeEvent.venue) && (
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {activeEvent.address ?? activeEvent.venue}
                    </p>
                  )}
                </div>

                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${activeEvent.latitude},${activeEvent.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--color-cta)]" aria-hidden="true" />
                  Get directions
                </a>
              </div>

              <Suspense
                fallback={
                  <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] text-xs text-[var(--text-muted)]">
                    Loading location map...
                  </div>
                }
              >
                <LazyEventLeafletMap
                  latitude={activeEvent.latitude}
                  longitude={activeEvent.longitude}
                  venueLabel={activeEvent.venue}
                  addressLabel={activeEvent.address}
                />
              </Suspense>
            </section>
          )}

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Booking Rules &amp; Cancellation Policy
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    Free cancellation until the event starts:
                  </strong>{' '}
                  Cancel anytime prior to {formatDateTime(activeEvent.dateTime)} in My Bookings to return all seats immediately. Bookings cannot be cancelled once the event has started.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-600)]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    Atomic seat reservation:
                  </strong>{' '}
                  Tickets must be a whole number between 1 and available seats; inventory locks instantaneously at checkout so events cannot be oversold.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Receipt
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-cta)]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[var(--text-primary)]">
                    Locked booking price:
                  </strong>{' '}
                  Your total ({formatCurrency(activeEvent.ticketPrice)} per ticket) is permanently recorded on your reservation receipt.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Sticky Right Booking Card / Compact Mobile Bottom Bar */}
        <aside
          aria-label="Ticket booking summary"
          className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-[var(--shadow-modal)] md:bottom-0 lg:sticky lg:top-24 lg:inset-x-auto lg:bottom-auto lg:rounded-2xl lg:border lg:p-6"
        >
          {confirmed ? (
            <div role="status" className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--success-bg)',
                    color: 'var(--success-text)',
                  }}
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
                    Booking Confirmed
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Your seats are locked and ready.
                  </p>
                </div>
              </div>

              <dl className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5 text-sm">
                {confirmed.booking.ticketCode && (
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs text-[var(--text-secondary)]">Ticket Code</dt>
                    <dd className="font-mono text-sm font-extrabold tracking-wider text-[var(--color-brand-800)] dark:text-blue-300">
                      {confirmed.booking.ticketCode}
                    </dd>
                  </div>
                )}
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-[var(--text-secondary)]">Booking Reference</dt>
                  <dd className="font-mono text-xs font-bold tracking-tight break-all text-[var(--text-primary)]">
                    {confirmed.booking.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Tickets</dt>
                  <dd className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {confirmed.booking.tickets}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <dt className="font-semibold text-[var(--text-primary)]">Total Paid</dt>
                  <dd
                    className="font-display text-lg font-extrabold tabular-nums"
                    style={{ color: 'var(--success-text)' }}
                  >
                    {formatCurrency(confirmed.booking.totalPrice)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2">
                {onViewTicket && (
                  <button
                    type="button"
                    onClick={() => onViewTicket(confirmed.booking.id)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)]"
                  >
                    <Ticket className="h-4 w-4" aria-hidden="true" />
                    View ticket
                  </button>
                )}
                <button
                  type="button"
                  onClick={onGoToMyBookings}
                  className={
                    onViewTicket
                      ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]'
                      : 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] px-4 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)]'
                  }
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  My Bookings
                </button>
                {activeEvent.seatsAvailable > 0 && !isEventStarted(activeEvent.dateTime) && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmed(null);
                      setTicketsInput('1');
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                  >
                    Book more tickets
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5 lg:space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <PriceTag
                  price={activeUnitPrice}
                  originalPrice={changedPrice === null ? activeEvent.originalPrice : null}
                  discountPercent={changedPrice === null ? activeEvent.discountPercent : null}
                  suffix="per ticket"
                  size="lg"
                />

                {activeEvent.urgency ? (
                  <UrgencyBadge urgency={activeEvent.urgency} />
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                    style={
                      started
                        ? {
                            backgroundColor: 'var(--surface-subtle)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                        : soldOut
                          ? {
                              backgroundColor: 'var(--danger-bg)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }
                          : lowSeats
                            ? {
                                backgroundColor: 'var(--warning-bg)',
                                borderColor: 'var(--warning-border)',
                                color: 'var(--warning-text)',
                              }
                            : {
                                backgroundColor: 'var(--success-bg)',
                                borderColor: 'var(--success-border)',
                                color: 'var(--success-text)',
                              }
                    }
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {started
                      ? 'Event has started'
                      : `${activeEvent.seatsAvailable} ${activeEvent.seatsAvailable === 1 ? 'seat' : 'seats'} left`}
                  </span>
                )}
              </div>

              {changedPrice !== null && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border p-3 text-xs"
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
                    onClick={() => void executeDetailBooking(changedPrice)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--color-cta)] px-3 py-2 font-bold text-white transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
                  >
                    Continue at {formatCurrency(changedPrice)}
                  </button>
                </div>
              )}

              {bookError && (
                <div
                  role="alert"
                  className="rounded-xl border px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-text)',
                  }}
                >
                  {bookError}
                </div>
              )}

              <div className="space-y-2.5 lg:space-y-3">
                <div className="flex items-center justify-between gap-3 lg:block lg:space-y-3">
                  <div className="shrink-0">
                    <label
                      htmlFor="detail-ticket-count"
                      className="sr-only lg:not-sr-only lg:mb-1.5 lg:block lg:text-xs lg:font-semibold lg:uppercase lg:tracking-wider lg:text-[var(--text-secondary)]"
                    >
                      Tickets
                    </label>
                    <div className="flex items-center gap-1.5 lg:gap-2">
                      <button
                        type="button"
                        aria-label="Decrease tickets"
                        disabled={disabled || validTicketCount <= 1 || submitting}
                        onClick={() => stepTickets(-1)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <input
                        id="detail-ticket-count"
                        type="number"
                        min={1}
                        max={Math.max(1, activeEvent.seatsAvailable)}
                        step={1}
                        disabled={disabled || submitting}
                        value={ticketsInput}
                        onChange={(e) => {
                          setTicketsInput(e.target.value);
                          setBookError(null);
                        }}
                        className="min-h-[44px] w-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-1.5 py-2 text-center font-display text-base font-bold tabular-nums text-[var(--text-primary)] disabled:opacity-50 lg:w-full lg:px-3"
                      />
                      <button
                        type="button"
                        aria-label="Increase tickets"
                        disabled={
                          disabled ||
                          validTicketCount >= activeEvent.seatsAvailable ||
                          submitting
                        }
                        onClick={() => stepTickets(1)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    aria-live="polite"
                    className="min-w-0 text-right lg:flex lg:items-center lg:justify-between lg:rounded-xl lg:border lg:border-[var(--border-subtle)] lg:bg-[var(--surface-canvas)] lg:px-3.5 lg:py-3 lg:text-sm"
                  >
                    <span className="block truncate text-xs text-[var(--text-secondary)] lg:text-sm">
                      {formatCurrency(activeUnitPrice)} × {validTicketCount}{' '}
                      {validTicketCount === 1 ? 'ticket' : 'tickets'}
                    </span>
                    <AnimatedPrice
                      amount={validTicketCount * activeUnitPrice}
                      className="font-display text-base font-extrabold text-[var(--text-primary)] lg:text-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={disabled || submitting}
                  title={disabled ? disabledReason : undefined}
                  aria-describedby={disabled ? reasonId : undefined}
                  aria-label={disabled ? disabledReason : 'Book Tickets'}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-bold transition ${
                    disabled
                      ? 'cursor-not-allowed border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                      : 'bg-[var(--color-cta)] text-white shadow-[var(--shadow-cta)] hover:bg-[var(--color-cta-hover)] active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-60'
                  }`}
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Booking...'
                      : disabled
                        ? disabledReason
                        : 'Book Tickets'}
                  </span>
                </button>
              </div>

              {disabled && (
                <p
                  id={reasonId}
                  className="text-center text-xs font-medium text-[var(--danger-text)]"
                >
                  {disabledReason} — ticket reservations are closed for this event.
                </p>
              )}
            </form>
          )}
        </aside>
      </div>
    </section>
  );
}
