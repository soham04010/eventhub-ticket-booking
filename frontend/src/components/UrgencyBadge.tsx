import { Ban, Flame, TrendingUp, Zap } from 'lucide-react';
import { EventUrgency } from '../types';

interface UrgencyBadgeProps {
  urgency?: EventUrgency | null;
}

export function UrgencyBadge({ urgency }: UrgencyBadgeProps) {
  if (!urgency || urgency.level === 'none' || !urgency.label) {
    return null;
  }

  switch (urgency.level) {
    case 'almost_gone':
      return (
        <span
          data-urgency-level="almost_gone"
          className="animate-pulse inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 motion-reduce:animate-none dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{urgency.label}</span>
        </span>
      );
    case 'selling_fast':
      return (
        <span
          data-urgency-level="selling_fast"
          className="inline-flex items-center gap-1 rounded-full border border-orange-300 bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-800 dark:border-orange-700/70 dark:bg-orange-950/60 dark:text-orange-200"
        >
          <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{urgency.label}</span>
        </span>
      );
    case 'filling_up':
      return (
        <span
          data-urgency-level="filling_up"
          className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{urgency.label}</span>
        </span>
      );
    case 'sold_out':
      return (
        <span
          data-urgency-level="sold_out"
          className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{urgency.label}</span>
        </span>
      );
    default:
      return null;
  }
}
