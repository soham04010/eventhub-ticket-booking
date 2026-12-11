import { FormEvent, useState } from 'react';
import { Calendar, IndianRupee, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { EVENT_CATEGORIES } from '../utils/format';

interface EventFiltersProps {
  onSearch: (params: EventSearchParams) => void;
  initialValues?: EventSearchParams;
}

export function EventFilters({ onSearch, initialValues }: EventFiltersProps) {
  const [name, setName] = useState(initialValues?.name ?? '');
  const [venue, setVenue] = useState(initialValues?.venue ?? '');
  const [category, setCategory] = useState(initialValues?.category ?? '');
  const [startDate, setStartDate] = useState(initialValues?.startDate ?? '');
  const [endDate, setEndDate] = useState(initialValues?.endDate ?? '');
  const [maxPrice, setMaxPrice] = useState(initialValues?.maxPrice ?? '');
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch({
      name,
      venue,
      category,
      startDate,
      endDate,
      maxPrice,
    });
  };

  const handleReset = () => {
    setName('');
    setVenue('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMaxPrice('');
    onSearch({});
  };

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] transition focus:border-[var(--color-brand-600)]';

  const pillClass = (active: boolean) =>
    `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold capitalize transition ${
      active
        ? 'border-[var(--color-brand-800)] bg-[var(--color-brand-800)] text-white shadow-sm'
        : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Search upcoming events"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-search-dock)] sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-2.5 border-b border-[var(--border-subtle)] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Category"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pr-6 pb-0.5 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] sm:pr-0 sm:[mask-image:none]"
        >
          <button
            type="button"
            aria-pressed={category === ''}
            onClick={() => setCategory('')}
            className={pillClass(category === '')}
          >
            All Categories
          </button>
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={pillClass(category === cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-expanded={mobileExpanded}
          aria-controls="advanced-search-fields"
          onClick={() => setMobileExpanded((prev) => !prev)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] md:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{mobileExpanded ? 'Fewer filters' : 'More filters'}</span>
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-6 lg:grid-cols-12 lg:items-end">
        <div className="min-w-0 md:col-span-6 lg:col-span-3">
          <label
            htmlFor="filter-name"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
          >
            <Search className="h-3.5 w-3.5 text-[var(--color-brand-700)]" aria-hidden="true" />
            <span>What</span>
          </label>
          <input
            id="filter-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Event, artist, or keyword..."
            className={inputClass}
          />
        </div>

        <div
          id="advanced-search-fields"
          className={`${mobileExpanded ? 'grid' : 'hidden'} min-w-0 gap-3 md:col-span-6 md:grid md:grid-cols-2 lg:col-span-6 lg:grid-cols-4`}
        >
          <div>
            <label
              htmlFor="filter-venue"
              className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-700)]" aria-hidden="true" />
              <span>Where</span>
            </label>
            <input
              id="filter-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue or hall..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="filter-start-date"
              className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--color-brand-700)]" aria-hidden="true" />
              <span>From Date</span>
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="filter-end-date"
              className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--color-brand-700)]" aria-hidden="true" />
              <span>To Date</span>
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="filter-max-price"
              className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
            >
              <IndianRupee className="h-3.5 w-3.5 text-[var(--color-brand-700)]" aria-hidden="true" />
              <span>Max Price (₹)</span>
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Any"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 md:col-span-6 lg:col-span-3">
          <button
            type="submit"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--color-cta)] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)]"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Search Events</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset filters"
            title="Reset filters"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span className="md:sr-only">Reset</span>
          </button>
        </div>
      </div>
    </form>
  );
}
