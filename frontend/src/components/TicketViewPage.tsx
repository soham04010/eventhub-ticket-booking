import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  MapPin,
  Printer,
  RotateCcw,
  Ticket,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { BookingItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface TicketViewPageProps {
  booking: BookingItem | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onBack: () => void;
}

export function TicketViewPage({
  booking,
  loading,
  error = null,
  onRetry,
  onBack,
}: TicketViewPageProps) {
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  if (loading && !booking) {
    return (
      <section
        aria-label="Loading ticket"
        className="mx-auto max-w-3xl px-4 py-8 sm:px-6"
      >
        <div
          role="status"
          aria-busy="true"
          className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
        >
          <div className="skeleton-shimmer h-8 w-1/2 rounded-xl" />
          <div className="skeleton-shimmer h-5 w-1/3 rounded-lg" />
          <div className="grid gap-4 pt-4 sm:grid-cols-2">
            <div className="skeleton-shimmer h-36 rounded-2xl" />
            <div className="skeleton-shimmer h-44 rounded-2xl" />
          </div>
        </div>
      </section>
    );
  }

  if (error || !booking) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] print:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Bookings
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
            {error || 'Ticket could not be found.'}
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

  const isCancelled = booking.status === 'cancelled';
  const isCheckedIn = Boolean(booking.checkedInAt);
  const ticketCode = booking.ticketCode ?? '';
  const unitPricePaid =
    booking.unitPrice ?? Number((booking.totalPrice / booking.tickets).toFixed(2));

  const handleCopyCode = async () => {
    if (!ticketCode) return;
    try {
      await navigator.clipboard.writeText(ticketCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrContainerRef.current?.querySelector('canvas');
    if (!canvas || typeof canvas.toDataURL !== 'function') return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${ticketCode || 'passharbor-ticket'}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      aria-labelledby="digital-ticket-heading"
      className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 lg:py-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition hover:border-[var(--border-strong)] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Bookings
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition hover:border-[var(--border-strong)] sm:text-sm"
          >
            <Download className="h-4 w-4 text-[var(--color-cta)]" aria-hidden="true" />
            Download QR
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--color-brand-800)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--color-brand-700)] sm:text-sm"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print ticket
          </button>
        </div>
      </div>

      <article className="ticket-print-card overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        {/* Ticket Header */}
        <div
          className={`p-5 text-white sm:p-7 ${
            isCancelled
              ? 'bg-slate-700'
              : 'bg-hero-canopy'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide uppercase backdrop-blur">
              <Ticket className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
              Admit {booking.tickets}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold capitalize ${
                isCancelled
                  ? 'border-slate-400 bg-slate-800 text-slate-200'
                  : isCheckedIn
                    ? 'border-sky-300 bg-sky-900/60 text-sky-100'
                    : 'border-emerald-300 bg-emerald-900/60 text-emerald-100'
              }`}
            >
              {isCancelled ? (
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isCancelled ? 'cancelled' : isCheckedIn ? 'checked in' : 'confirmed'}
            </span>
          </div>

          <h1
            id="digital-ticket-heading"
            className="mt-4 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
          >
            {booking.event.name}
          </h1>
          <p className="mt-1 font-mono text-xs text-blue-200">
            {booking.event.eventCode}
          </p>
        </div>

        {/* Body: Details Left + QR Right */}
        <div className="grid gap-6 p-5 sm:grid-cols-[1fr_240px] sm:p-7">
          <div className="space-y-4">
            {isCancelled && (
              <div
                role="alert"
                className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-text)',
                }}
              >
                This ticket is no longer valid.
              </div>
            )}

            {isCheckedIn && booking.checkedInAt && !isCancelled && (
              <div
                role="status"
                className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-text)',
                }}
              >
                Checked in at {formatDateTime(booking.checkedInAt)}
              </div>
            )}

            <dl className="grid gap-3.5 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                  Date &amp; Time
                </dt>
                <dd className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                  {formatDateTime(booking.event.dateTime)}
                </dd>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                  Venue
                </dt>
                <dd className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                  {booking.event.venue}
                </dd>
                {booking.event.address && (
                  <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {booking.event.address}
                  </dd>
                )}
              </div>

              {booking.holderName && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <UserIcon className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                    Ticket Holder
                  </dt>
                  <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                    {booking.holderName}
                  </dd>
                </div>
              )}

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
                  Booked At
                </dt>
                <dd className="mt-1 text-xs font-medium text-[var(--text-primary)]">
                  {formatDateTime(booking.bookedAt)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-3 text-sm">
              <div>
                <span className="block text-xs text-[var(--text-secondary)]">
                  {formatCurrency(unitPricePaid)} × {booking.tickets}{' '}
                  {booking.tickets === 1 ? 'ticket' : 'tickets'}
                </span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Total Paid
                </span>
              </div>
              <strong
                className="font-display text-xl font-extrabold tabular-nums"
                style={{ color: 'var(--success-text)' }}
              >
                {formatCurrency(booking.totalPrice)}
              </strong>
            </div>
          </div>

          {/* Right QR & Code Panel */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-canvas)] p-4 text-center">
            <div
              ref={qrContainerRef}
              className={`relative rounded-2xl bg-white p-3 shadow-xs ${
                isCancelled ? 'opacity-40 grayscale' : ''
              }`}
            >
              <QRCodeCanvas value={ticketCode} size={176} includeMargin />
              {isCancelled && (
                <div
                  aria-label="Cancelled ticket watermark"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="-rotate-24 rounded-md border-2 border-rose-700 bg-white/90 px-3 py-1 font-display text-sm font-black tracking-widest text-rose-700">
                    CANCELLED
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 w-full space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Ticket Code
              </p>
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 font-mono text-sm font-extrabold tracking-wider text-[var(--text-primary)]">
                {ticketCode}
              </p>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] print:hidden"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy code
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
