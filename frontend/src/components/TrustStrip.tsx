import { CheckCircle2, Lock, Receipt, ShieldCheck } from 'lucide-react';

const TRUST_CLAIMS = [
  {
    icon: CheckCircle2,
    title: 'Instant confirmation',
    detail: 'Bookings confirm immediately upon checkout',
  },
  {
    icon: ShieldCheck,
    title: 'Free cancellation until the event starts',
    detail: 'Cancel eligible tickets anytime pre-start',
  },
  {
    icon: Lock,
    title: 'Real-time seat locks',
    detail: 'Atomic inventory guards prevent overselling',
  },
  {
    icon: Receipt,
    title: 'Transparent pricing',
    detail: 'Ticket price locked at time of reservation',
  },
] as const;

export function TrustStrip() {
  return (
    <section
      aria-label="PassHarbor guarantees"
      className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-4"
    >
      {TRUST_CLAIMS.map((claim) => {
        const Icon = claim.icon;
        return (
          <div key={claim.title} className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--success-bg)',
                color: 'var(--success-text)',
              }}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">{claim.title}</p>
              <p className="text-xs text-[var(--text-secondary)]">{claim.detail}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
