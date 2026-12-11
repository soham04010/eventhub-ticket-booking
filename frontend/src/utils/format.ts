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
      return 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30';
    case 'conference':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'sports':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'theatre':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    default:
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
  }
}
