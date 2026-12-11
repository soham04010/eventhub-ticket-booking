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

export function formatDateStub(iso: string): { month: string; day: string; time: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { month: 'TBD', day: '--', time: '' };
  }
  return {
    month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
    time: new Intl.DateTimeFormat('en-US', { timeStyle: 'short' }).format(date),
  };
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
      return 'bg-blue-50 text-blue-800 border-blue-200 [data-theme=dark]:bg-blue-950/60 [data-theme=dark]:text-blue-200 [data-theme=dark]:border-blue-700/60';
    case 'conference':
      return 'bg-sky-50 text-sky-800 border-sky-200 [data-theme=dark]:bg-sky-950/60 [data-theme=dark]:text-sky-200 [data-theme=dark]:border-sky-700/60';
    case 'sports':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 [data-theme=dark]:bg-emerald-950/60 [data-theme=dark]:text-emerald-200 [data-theme=dark]:border-emerald-700/60';
    case 'theatre':
      return 'bg-amber-50 text-amber-900 border-amber-200 [data-theme=dark]:bg-amber-950/60 [data-theme=dark]:text-amber-200 [data-theme=dark]:border-amber-700/60';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-200 [data-theme=dark]:bg-slate-800 [data-theme=dark]:text-slate-200 [data-theme=dark]:border-slate-700';
  }
}
