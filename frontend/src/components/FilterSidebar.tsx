import { useRef } from 'react';
import { Calendar, MapPin, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { EVENT_CATEGORIES } from '../utils/format';
import { parseCategories } from '../utils/searchQuery';

interface FilterSidebarProps {
  params: EventSearchParams;
  nameValue: string;
  venueValue: string;
  maxPriceValue: string;
  onNameChange: (value: string) => void;
  onToggleCategory: (category: string) => void;
  onVenueChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onToggleHideSoldOut: () => void;
  onClearAll: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MAX_INR_SLIDER = 10000;

function FilterFields({
  params,
  nameValue,
  venueValue,
  maxPriceValue,
  onNameChange,
  onToggleCategory,
  onVenueChange,
  onMaxPriceChange,
  onStartDateChange,
  onEndDateChange,
  onToggleHideSoldOut,
  onClearAll,
  idPrefix,
}: Omit<FilterSidebarProps, 'mobileOpen' | 'onCloseMobile'> & { idPrefix: string }) {
  const selectedCategories = parseCategories(params.category);
  const sliderNumeric =
    maxPriceValue !== '' && Number.isFinite(Number(maxPriceValue))
      ? Math.min(MAX_INR_SLIDER, Math.max(0, Number(maxPriceValue)))
      : MAX_INR_SLIDER;

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 text-[var(--color-brand-700)]"
            aria-hidden="true"
          />
          <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
            Filter Results
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-xs font-semibold text-[var(--cta-soft-text)] transition hover:bg-[var(--cta-soft)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear all
        </button>
      </div>

      {/* Keyword / Event Name */}
      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
        >
          <Search className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
          Event Name
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          value={nameValue}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Search by event name..."
          className={inputClass}
        />
      </div>

      {/* Category Checkboxes */}
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Category
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
          {EVENT_CATEGORIES.map((cat) => {
            const label = cat.charAt(0).toUpperCase() + cat.slice(1);
            const checked = selectedCategories.includes(cat);
            return (
              <label
                key={cat}
                htmlFor={`${idPrefix}-cat-${cat}`}
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
              >
                <input
                  id={`${idPrefix}-cat-${cat}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleCategory(cat)}
                  className="h-5 w-5 shrink-0 rounded accent-[var(--color-brand-700)]"
                />
                <span>{label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Price Range Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${idPrefix}-max-price`}
            className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Max Price (₹)
          </label>
          <span className="font-display text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {maxPriceValue !== '' && Number(maxPriceValue) < MAX_INR_SLIDER
              ? `Up to ₹${Number(maxPriceValue).toLocaleString('en-IN')}`
              : 'Any price'}
          </span>
        </div>
        <input
          id={`${idPrefix}-max-price`}
          type="range"
          min={0}
          max={MAX_INR_SLIDER}
          step={100}
          value={sliderNumeric}
          onChange={(e) => onMaxPriceChange(e.target.value)}
          className="h-11 w-full cursor-pointer accent-[var(--color-cta)]"
        />
        <div className="flex justify-between text-[11px] font-medium text-[var(--text-muted)]">
          <span>₹0</span>
          <span>₹5,000</span>
          <span>₹10,000+</span>
        </div>
      </div>

      {/* Date Range */}
      <div className="space-y-2.5">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Calendar className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
          Date Range
        </span>
        <div>
          <label
            htmlFor={`${idPrefix}-start-date`}
            className="mb-1 block text-xs text-[var(--text-secondary)]"
          >
            From Date
          </label>
          <input
            id={`${idPrefix}-start-date`}
            type="date"
            value={params.startDate ?? ''}
            onChange={(e) => onStartDateChange(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-end-date`}
            className="mb-1 block text-xs text-[var(--text-secondary)]"
          >
            To Date
          </label>
          <input
            id={`${idPrefix}-end-date`}
            type="date"
            value={params.endDate ?? ''}
            onChange={(e) => onEndDateChange(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {/* Venue Text */}
      <div>
        <label
          htmlFor={`${idPrefix}-venue`}
          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
        >
          <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-600)]" aria-hidden="true" />
          Venue
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          value={venueValue}
          onChange={(e) => onVenueChange(e.target.value)}
          placeholder="Filter by venue..."
          className={inputClass}
        />
      </div>

      {/* Hide Sold Out Toggle */}
      <label
        htmlFor={`${idPrefix}-hide-sold-out`}
        className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3.5 py-2.5"
      >
        <span className="text-sm font-semibold text-[var(--text-primary)]">
          Hide sold out
        </span>
        <input
          id={`${idPrefix}-hide-sold-out`}
          type="checkbox"
          role="switch"
          checked={Boolean(params.hideSoldOut)}
          onChange={onToggleHideSoldOut}
          className="h-5 w-5 shrink-0 rounded accent-[var(--color-cta)]"
        />
      </label>
    </div>
  );
}

export function FilterSidebar(props: FilterSidebarProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useFocusTrap(sheetRef, props.mobileOpen, props.onCloseMobile);

  return (
    <>
      <aside
        aria-label="Event filters"
        className="hidden h-fit rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] lg:block"
      >
        <FilterFields {...props} idPrefix="desktop" />
      </aside>

      {props.mobileOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-xs lg:hidden">
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Filter events"
            className="flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Refine Events
              </span>
              <button
                type="button"
                aria-label="Close filters sheet"
                onClick={props.onCloseMobile}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-x-hidden overflow-y-auto p-5">
              <FilterFields {...props} idPrefix="mobile" />
            </div>

            <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={props.onCloseMobile}
                className="min-h-[44px] w-full rounded-xl bg-[var(--color-cta)] py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)]"
              >
                Show results
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
