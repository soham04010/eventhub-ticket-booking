export const EVENT_CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
  'workshop',
  'other',
] as const;

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function isEventStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

export function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getCategoryBadgeClass(category: string): string {
  switch (category.toLowerCase()) {
    case 'concert':
      return 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35';
    case 'conference':
      return 'bg-sky-500/20 text-sky-200 border-sky-400/35';
    case 'sports':
      return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35';
    case 'theatre':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/35';
    default:
      return 'bg-slate-700/60 text-slate-200 border-slate-500/40';
  }
}
