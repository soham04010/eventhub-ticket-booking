import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
  QrCode,
  Search,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { TicketVerificationResult } from '../types';
import { formatDateTime } from '../utils/format';

interface VerifyTicketsPageProps {
  isAdmin: boolean;
  onVerify: (code: string) => Promise<TicketVerificationResult>;
  onCheckIn: (code: string) => Promise<TicketVerificationResult>;
}

export function VerifyTicketsPage({
  isAdmin,
  onVerify,
  onCheckIn,
}: VerifyTicketsPageProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TicketVerificationResult | null>(null);

  if (!isAdmin) {
    return null;
  }

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setError('Enter a ticket code (for example EVT-ABCD-2345).');
      setResult(null);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const ticket = await onVerify(cleaned);
      setResult(ticket);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to verify ticket code');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    if (!result) return;
    setError(null);
    setCheckingIn(true);
    try {
      const updated = await onCheckIn(result.ticketCode);
      setResult(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <section
      aria-labelledby="verify-tickets-heading"
      className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-800)] text-white shadow-sm">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1
              id="verify-tickets-heading"
              className="font-display text-2xl font-extrabold text-[var(--text-primary)]"
            >
              Verify Tickets
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Enter a guest&apos;s unique EVT code to inspect booking status and check them in at the gate.
            </p>
          </div>
        </div>

        <form onSubmit={handleCheck} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="verify-ticket-code" className="sr-only">
              Ticket code
            </label>
            <input
              id="verify-ticket-code"
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                setError(null);
              }}
              placeholder="EVT-ABCD-2345"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-2 font-mono text-sm font-bold tracking-wider uppercase text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] px-6 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {loading ? 'Checking...' : 'Check'}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] space-y-5">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
            style={
              result.verificationState === 'VALID'
                ? {
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--success-border)',
                    color: 'var(--success-text)',
                  }
                : result.verificationState === 'CANCELLED'
                  ? {
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }
                  : {
                      backgroundColor: 'var(--warning-bg)',
                      borderColor: 'var(--warning-border)',
                      color: 'var(--warning-text)',
                    }
            }
          >
            <div className="flex items-center gap-2 font-display text-base font-extrabold">
              {result.verificationState === 'VALID' ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : result.verificationState === 'CANCELLED' ? (
                <XCircle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {result.verificationState === 'VALID'
                  ? 'VALID'
                  : result.verificationState === 'CANCELLED'
                    ? 'CANCELLED'
                    : 'ALREADY CHECKED IN'}
              </span>
            </div>
            <span className="font-mono text-xs font-bold">{result.ticketCode}</span>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Event
              </dt>
              <dd className="mt-1 font-display font-bold text-[var(--text-primary)]">
                {result.eventName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Ticket Holder
              </dt>
              <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                {result.holderName}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Event Date
              </dt>
              <dd className="mt-1 text-[var(--text-primary)]">
                {formatDateTime(result.eventDateTime)}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Venue
              </dt>
              <dd className="mt-1 text-[var(--text-primary)]">{result.eventVenue}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                Tickets
              </dt>
              <dd className="mt-1 font-display font-bold text-[var(--text-primary)]">
                Admit {result.tickets} ({result.status})
              </dd>
            </div>
            {result.checkedInAt && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Checked In At
                </dt>
                <dd className="mt-1 font-semibold text-[var(--text-primary)]">
                  {formatDateTime(result.checkedInAt)}
                </dd>
              </div>
            )}
          </dl>

          {result.verificationState === 'VALID' && (
            <button
              type="button"
              disabled={checkingIn}
              onClick={() => void handleCheckIn()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              {checkingIn ? 'Checking in...' : 'Check in'}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
