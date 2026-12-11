import {
  Briefcase,
  Drama,
  Music,
  Sparkles,
  Ticket,
  Trophy,
  Wrench,
} from 'lucide-react';

interface CategoryTileConfig {
  id: string;
  label: string;
  subtitle: string;
  icon: typeof Music;
}

const CATEGORY_TILES: CategoryTileConfig[] = [
  { id: '', label: 'All Events', subtitle: 'Every upcoming show', icon: Sparkles },
  { id: 'concert', label: 'Concert', subtitle: 'Live music & tours', icon: Music },
  { id: 'conference', label: 'Conference', subtitle: 'Tech & industry talks', icon: Briefcase },
  { id: 'sports', label: 'Sports', subtitle: 'Matches & finals', icon: Trophy },
  { id: 'theatre', label: 'Theatre', subtitle: 'Stage & drama', icon: Drama },
  { id: 'workshop', label: 'Workshop', subtitle: 'Hands-on sessions', icon: Wrench },
  { id: 'other', label: 'Other', subtitle: 'Special experiences', icon: Ticket },
];

interface CategoryTilesProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export function CategoryTiles({
  selectedCategory,
  onSelectCategory,
}: CategoryTilesProps) {
  return (
    <section aria-label="Browse by category" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Browse by Category
        </h2>
      </div>

      <div className="no-scrollbar grid grid-flow-col auto-cols-[minmax(132px,1fr)] gap-3 overflow-x-auto pb-1 sm:grid-flow-row sm:grid-cols-4 lg:grid-cols-7">
        {CATEGORY_TILES.map((tile) => {
          const Icon = tile.icon;
          const active = selectedCategory.toLowerCase() === tile.id;
          return (
            <button
              key={tile.label}
              type="button"
              aria-label={`Browse ${tile.label} events`}
              aria-pressed={active}
              onClick={() => onSelectCategory(tile.id)}
              className={`group flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 ${
                active
                  ? 'border-[var(--color-brand-700)] bg-[var(--color-brand-800)] text-white shadow-sm'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)] hover:-translate-y-0.5 hover:border-[var(--color-brand-600)]'
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  active
                    ? 'bg-white/15 text-orange-300'
                    : 'bg-[var(--surface-subtle)] text-[var(--brand-accent-text)] group-hover:bg-[var(--brand-soft-bg)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-display text-sm font-bold leading-tight">
                  {tile.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 block text-[11px] ${
                    active ? 'text-blue-100' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {tile.subtitle}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
