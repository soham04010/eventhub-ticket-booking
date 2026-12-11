import { FormEvent, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { EventSearchParams } from '../api/client';
import { EVENT_CATEGORIES } from '../utils/format';

interface EventFiltersProps {
  onSearch: (params: EventSearchParams) => void;
}

export function EventFilters({ onSearch }: EventFiltersProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch({
      name,
      venue,
      category,
      minPrice,
      maxPrice,
      startDate,
      endDate,
    });
  };

  const handleReset = () => {
    setName('');
    setVenue('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    onSearch({});
  };

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-400 focus:border-indigo-500';

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Filter upcoming events"
      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-slate-300">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Search by event name..."
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-slate-300">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Any venue..."
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-slate-300">
            Category
          </label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-slate-300">
              Min ($)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="1"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-slate-300">
              Max ($)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="500"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-start-date" className="mb-1 block text-xs font-medium text-slate-300">
            From Date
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
          <label htmlFor="filter-end-date" className="mb-1 block text-xs font-medium text-slate-300">
            To Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Apply Filters
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>
    </form>
  );
}
