import { Clock, TrendingUp } from 'lucide-react';
import { EventUrgency } from '../types';

interface UrgencySignalsProps {
  urgency?: EventUrgency | null;
  startsInLabel?: string | null;
  compact?: boolean;
}

export function UrgencySignals({
  urgency,
  startsInLabel = null,
  compact = false,
}: UrgencySignalsProps) {
  const showProgress = Boolean(urgency && urgency.level !== 'none');
  const showRecentBookings = Boolean(urgency && urgency.bookedLast24h >= 3);
  const showStartsIn = Boolean(startsInLabel);

  if (!showProgress && !showRecentBookings && !showStartsIn) {
    return null;
  }

  return (
    <div className={compact ? 'mt-3 space-y-1.5' : 'mt-4 space-y-2'}>
      {showProgress && urgency && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
            <span>{urgency.soldPercent}% capacity reserved</span>
          </div>
          <div
            role="progressbar"
            aria-label="Ticket capacity filled"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={urgency.soldPercent}
            className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]"
          >
            <div
              className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
              style={{
                width: `${Math.min(100, Math.max(0, urgency.soldPercent))}%`,
                backgroundColor:
                  urgency.level === 'almost_gone'
                    ? '#e11d48'
                    : urgency.level === 'selling_fast'
                      ? '#ea580c'
                      : urgency.level === 'filling_up'
                        ? '#d97706'
                        : '#64748b',
              }}
            />
          </div>
        </div>
      )}

      {(showRecentBookings || showStartsIn) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[var(--text-secondary)]">
          {showRecentBookings && urgency && (
            <span className="inline-flex items-center gap-1">
              <TrendingUp
                className="h-3 w-3 shrink-0 text-[var(--color-cta)]"
                aria-hidden="true"
              />
              {urgency.bookedLast24h} booked in the last 24 hours
            </span>
          )}
          {showStartsIn && startsInLabel && (
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-accent-text)]">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              {startsInLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
