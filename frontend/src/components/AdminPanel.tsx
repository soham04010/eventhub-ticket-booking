import { FormEvent, lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  CalendarDays,
  Layers,
  MapPin,
  Pencil,
  Plus,
  PlusCircle,
  Search,
  ShieldPlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ApiError, EventFormPayload } from '../api/client';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { EventItem, PERFORMER_ROLES, PerformerRole, PriceHistoryEntry } from '../types';
import { searchNominatimAddress } from '../utils/nominatim';
import {
  EVENT_CATEGORIES,
  formatCurrency,
  formatDateTime,
  getCategoryBadgeClass,
  isEventStarted,
  toLocalDateTimeInput,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { PriceTag } from './PriceTag';

type AdminSection = 'events' | 'admins';
type EventStatusFilter = 'all' | 'upcoming' | 'sold-out' | 'past';
type AdminSortOption =
  | 'dateTime-asc'
  | 'dateTime-desc'
  | 'ticketPrice-asc'
  | 'ticketPrice-desc'
  | 'seatsAvailable-asc'
  | 'seatsAvailable-desc'
  | 'name-asc';

type EventFieldKey =
  | 'eventCode'
  | 'name'
  | 'venue'
  | 'category'
  | 'dateTime'
  | 'ticketPrice'
  | 'seatsAvailable'
  | 'description'
  | 'address'
  | 'coordinates'
  | 'performers';

const LazyEventLeafletMap = lazy(() => import('./EventLeafletMap'));
const MAX_DESCRIPTION_CHARS = 2000;
const MAX_PERFORMERS = 20;

interface EditablePerformerRow {
  key: string;
  name: string;
  role: PerformerRole;
}

function getPerformerSectionTitle(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (normalized === 'conference') return 'Speakers (Optional)';
  if (normalized === 'concert') return 'Artists / Bands (Optional)';
  return 'Performers & Guests (Optional)';
}

type EventFieldErrors = Partial<Record<EventFieldKey, string>>;

interface AdminPanelProps {
  isAdmin?: boolean;
  events: EventItem[];
  onCreateEvent: (payload: EventFormPayload) => Promise<void>;
  onUpdateEvent: (id: string, payload: Partial<EventFormPayload>) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onAddSeats: (eventId: string, seats: number) => Promise<void>;
  onCreateAdmin?: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onFetchPriceHistory?: (eventId: string) => Promise<PriceHistoryEntry[]>;
}

function getEventStatus(event: EventItem): 'past' | 'sold-out' | 'upcoming' {
  if (isEventStarted(event.dateTime)) return 'past';
  if (event.seatsAvailable === 0) return 'sold-out';
  return 'upcoming';
}

export function AdminPanel({
  isAdmin = true,
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats,
  onCreateAdmin,
  onFetchPriceHistory,
}: AdminPanelProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('events');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<EventStatusFilter>('all');
  const [sortOption, setSortOption] = useState<AdminSortOption>('dateTime-asc');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('499');
  const [originalEditingPrice, setOriginalEditingPrice] = useState<number | null>(null);
  const [markAsDiscount, setMarkAsDiscount] = useState(false);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);
  const [loadingPriceHistory, setLoadingPriceHistory] = useState(false);
  const [seatsAvailable, setSeatsAvailable] = useState('100');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [performers, setPerformers] = useState<EditablePerformerRow[]>([]);
  const [geocodeLoading, setGeocodeLoading] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const lastGeocodeAtRef = useRef<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<EventFieldErrors>({});

  const [customSeats, setCustomSeats] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);

  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminCreating, setAdminCreating] = useState(false);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [adminCreatedMsg, setAdminCreatedMsg] = useState<string | null>(null);

  const drawerRef = useRef<HTMLDivElement>(null);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('concert');
    setDateTime('');
    setTicketPrice('499');
    setOriginalEditingPrice(null);
    setMarkAsDiscount(false);
    setPriceHistory([]);
    setLoadingPriceHistory(false);
    setSeatsAvailable('100');
    setDescription('');
    setAddress('');
    setLatitude(null);
    setLongitude(null);
    setPerformers([]);
    setGeocodeError(null);
    setFormError(null);
    setFieldErrors({});
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    resetForm();
  }, [resetForm]);

  useFocusTrap(drawerRef, drawerOpen, closeDrawer);

  const openAddDrawer = () => {
    resetForm();
    setDrawerOpen(true);
  };

  const openEditDrawer = (event: EventItem) => {
    setEditingId(event.id);
    setEventCode(event.eventCode);
    setName(event.name);
    setVenue(event.venue);
    setCategory(event.category);
    setDateTime(toLocalDateTimeInput(event.dateTime));
    setTicketPrice(String(event.ticketPrice));
    setOriginalEditingPrice(event.ticketPrice);
    setMarkAsDiscount(false);
    setPriceHistory([]);
    setSeatsAvailable(String(event.seatsAvailable));
    setDescription(event.description ?? '');
    setAddress(event.address ?? '');
    setLatitude(event.latitude ?? null);
    setLongitude(event.longitude ?? null);
    setPerformers(
      (event.performers ?? []).map((p, idx) => ({
        key: p.id ?? `existing-${idx}`,
        name: p.name,
        role: p.role,
      }))
    );
    setGeocodeError(null);
    setFormError(null);
    setFieldErrors({});
    setDrawerOpen(true);

    if (onFetchPriceHistory) {
      setLoadingPriceHistory(true);
      void onFetchPriceHistory(event.id)
        .then((rows) => setPriceHistory(rows))
        .catch(() => setPriceHistory([]))
        .finally(() => setLoadingPriceHistory(false));
    }
  };

  const summary = useMemo(() => {
    let upcoming = 0;
    let soldOut = 0;
    let past = 0;
    let seats = 0;

    for (const evt of events) {
      seats += evt.seatsAvailable;
      const st = getEventStatus(evt);
      if (st === 'past') past += 1;
      else if (st === 'sold-out') soldOut += 1;
      if (!isEventStarted(evt.dateTime)) upcoming += 1;
    }

    return {
      total: events.length,
      upcoming,
      openUpcoming: upcoming - soldOut,
      soldOut,
      past,
      totalSeats: seats,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = events.filter((event) => {
      if (statusFilter !== 'all' && getEventStatus(event) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        event.eventCode.toLowerCase().includes(q) ||
        event.name.toLowerCase().includes(q) ||
        event.venue.toLowerCase().includes(q) ||
        event.category.toLowerCase().includes(q)
      );
    });

    const [field, direction] = sortOption.split('-') as [string, 'asc' | 'desc'];
    const factor = direction === 'desc' ? -1 : 1;

    return [...filtered].sort((a, b) => {
      if (field === 'ticketPrice') {
        return (a.ticketPrice - b.ticketPrice) * factor;
      }
      if (field === 'seatsAvailable') {
        return (a.seatsAvailable - b.seatsAvailable) * factor;
      }
      if (field === 'name') {
        return a.name.localeCompare(b.name) * factor;
      }
      return (
        (new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()) * factor
      );
    });
  }, [events, searchQuery, statusFilter, sortOption]);

  const applyApiError = (err: unknown) => {
    const code =
      err instanceof ApiError
        ? err.code
        : err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : null;
    const message = err instanceof Error ? err.message : 'Unable to save event';

    if (code === 'EVENT_CODE_TAKEN') {
      setFieldErrors({ eventCode: message });
      return;
    }

    if (code === 'VALIDATION_ERROR') {
      const lower = message.toLowerCase();
      if (lower.includes('event code') || lower.includes('eventcode')) {
        setFieldErrors({ eventCode: message });
        return;
      }
      if (lower.includes('name')) {
        setFieldErrors({ name: message });
        return;
      }
      if (lower.includes('venue')) {
        setFieldErrors({ venue: message });
        return;
      }
      if (lower.includes('category')) {
        setFieldErrors({ category: message });
        return;
      }
      if (lower.includes('date') || lower.includes('time')) {
        setFieldErrors({ dateTime: message });
        return;
      }
      if (lower.includes('price')) {
        setFieldErrors({ ticketPrice: message });
        return;
      }
      if (lower.includes('seat')) {
        setFieldErrors({ seatsAvailable: message });
        return;
      }
      if (lower.includes('description')) {
        setFieldErrors({ description: message });
        return;
      }
      if (lower.includes('address')) {
        setFieldErrors({ address: message });
        return;
      }
      if (lower.includes('latitude') || lower.includes('longitude')) {
        setFieldErrors({ coordinates: message });
        return;
      }
      if (lower.includes('performer')) {
        setFieldErrors({ performers: message });
        return;
      }
    }

    setFormError(message);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const nextFieldErrors: EventFieldErrors = {};
    if (!eventCode.trim()) nextFieldErrors.eventCode = 'Event code is required.';
    if (!name.trim()) nextFieldErrors.name = 'Event name is required.';
    if (!venue.trim()) nextFieldErrors.venue = 'Venue is required.';

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime())) {
      nextFieldErrors.dateTime = 'Please provide a valid date and time.';
    }
    if (description.trim().length > MAX_DESCRIPTION_CHARS) {
      nextFieldErrors.description = `Description must be at most ${MAX_DESCRIPTION_CHARS} characters.`;
    }

    if ((latitude === null) !== (longitude === null)) {
      nextFieldErrors.coordinates = 'Both latitude and longitude must be set together.';
    }

    const seenPerformers = new Set<string>();
    const normalizedPerformers: Array<{ name: string; role: PerformerRole }> = [];
    for (const row of performers) {
      const trimmed = row.name.trim();
      if (!trimmed) {
        nextFieldErrors.performers = 'All performer rows must have a non-empty name.';
        break;
      }
      if (trimmed.length > 100) {
        nextFieldErrors.performers = 'Performer names must be at most 100 characters.';
        break;
      }
      const key = `${trimmed.toLowerCase()}::${row.role}`;
      if (seenPerformers.has(key)) {
        nextFieldErrors.performers = `Duplicate performer "${trimmed}" with role "${row.role}".`;
        break;
      }
      seenPerformers.add(key);
      normalizedPerformers.push({ name: trimmed, role: row.role });
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const parsedPriceNum = Number(ticketPrice);
      const canShowDiscount =
        editingId !== null &&
        originalEditingPrice !== null &&
        Number.isFinite(parsedPriceNum) &&
        parsedPriceNum >= 0 &&
        parsedPriceNum < originalEditingPrice;

      const payload: EventFormPayload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: parsedDate.toISOString(),
        ticketPrice: parsedPriceNum,
        ...(editingId ? { markAsDiscount: canShowDiscount ? markAsDiscount : false } : {}),
        seatsAvailable: Number(seatsAvailable),
        description: description.trim() || null,
        address: address.trim() || null,
        latitude,
        longitude,
        performers: normalizedPerformers,
      };

      if (editingId) {
        await onUpdateEvent(editingId, payload);
      } else {
        await onCreateEvent(payload);
      }
      closeDrawer();
    } catch (err) {
      applyApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmedDelete = async () => {
    if (!pendingDelete) return;
    const targetId = pendingDelete.id;
    setPendingDelete(null);
    await onDeleteEvent(targetId);
  };

  const handleCreateAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateAdmin) return;
    setAdminFormError(null);
    setAdminCreatedMsg(null);
    setAdminCreating(true);
    try {
      await onCreateAdmin({
        name: newAdminName.trim(),
        email: newAdminEmail.trim(),
        password: newAdminPassword,
      });
      setAdminCreatedMsg(`Admin account created for ${newAdminEmail.trim()}.`);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
    } catch (err) {
      setAdminFormError(
        err instanceof Error ? err.message : 'Unable to create admin account'
      );
    } finally {
      setAdminCreating(false);
    }
  };

  const handleAddressSearch = async () => {
    setGeocodeError(null);
    const query = address.trim();
    if (!query) {
      setGeocodeError('Enter an address or landmark to search.');
      return;
    }

    const nowMs = Date.now();
    if (nowMs - lastGeocodeAtRef.current < 1000) {
      setGeocodeError('Please wait 1 second between address searches.');
      return;
    }
    lastGeocodeAtRef.current = nowMs;

    setGeocodeLoading(true);
    try {
      const result = await searchNominatimAddress(query);
      if (!result) {
        setGeocodeError(
          'No matching location found. Try a clearer address or click on the map.'
        );
        return;
      }
      setLatitude(result.latitude);
      setLongitude(result.longitude);
      setFieldErrors((prev) => ({ ...prev, coordinates: undefined }));
    } catch (err) {
      setGeocodeError(
        err instanceof Error ? err.message : 'Unable to search location right now.'
      );
    } finally {
      setGeocodeLoading(false);
    }
  };

  if (!isAdmin) {
    return null;
  }

  const getInputClass = (hasError = false) =>
    `min-h-[44px] w-full rounded-xl border bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] transition ${
      hasError
        ? 'border-red-500 focus:border-red-600'
        : 'border-[var(--border-subtle)] focus:border-[var(--color-brand-600)]'
    }`;

  return (
    <section
      aria-labelledby="admin-heading"
      className="grid gap-6 lg:grid-cols-[240px_1fr]"
    >
      {/* Left Admin Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className="h-fit space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]"
      >
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            Operations
          </p>
          <p className="mt-0.5 font-display text-sm font-bold text-[var(--text-primary)]">
            Console Workspace
          </p>
        </div>

        <nav aria-label="Admin sections" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          <button
            type="button"
            onClick={() => setActiveSection('events')}
            aria-current={activeSection === 'events' ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              activeSection === 'events'
                ? 'bg-[var(--color-brand-800)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Events</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                activeSection === 'events'
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {summary.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('admins')}
            aria-current={activeSection === 'admins' ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              activeSection === 'admins'
                ? 'bg-[var(--color-brand-800)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ShieldPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Administrators</span>
          </button>
        </nav>

        <div className="hidden space-y-2 border-t border-[var(--border-subtle)] pt-4 lg:block">
          <p className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            Live Breakdown
          </p>
          <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center justify-between">
              <span>Available</span>
              <strong className="tabular-nums text-[var(--text-primary)]">
                {summary.openUpcoming}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span>Sold out</span>
              <strong className="tabular-nums text-[var(--text-primary)]">
                {summary.soldOut}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span>Past</span>
              <strong className="tabular-nums text-[var(--text-primary)]">
                {summary.past}
              </strong>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="min-w-0 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              id="admin-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
            >
              Admin Console
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Manage event listings, live seat inventory, and administrator credentials.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)]"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Add Event
          </button>
        </div>

        {/* Summary Cards (Real API Data Only) */}
        <div
          role="region"
          aria-label="Inventory summary"
          className="grid gap-4 sm:grid-cols-3"
        >
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <span>Total Events</span>
              <Layers className="h-4 w-4 text-[var(--color-brand-600)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {summary.total}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <span>Upcoming Events</span>
              <CalendarDays
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {summary.upcoming}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <span>Total Seats Available</span>
              <Users className="h-4 w-4 text-[var(--color-cta)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {summary.totalSeats.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {activeSection === 'events' ? (
          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            {/* Table Toolbar: Search + Status Chips + Sort */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-sm">
                <Search
                  className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="admin-events-search"
                  type="search"
                  aria-label="Search events"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by code, name, or venue..."
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] py-2 pr-3 pl-10 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter events by status"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'upcoming', label: 'Upcoming' },
                      { id: 'sold-out', label: 'Sold out' },
                      { id: 'past', label: 'Past' },
                    ] as Array<{ id: EventStatusFilter; label: string }>
                  ).map((chip) => {
                    const active = statusFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStatusFilter(chip.id)}
                        className={`min-h-[44px] min-w-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-[var(--color-brand-800)] bg-[var(--color-brand-800)] text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <ArrowUpDown
                    className="h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <select
                    aria-label="Sort events"
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as AdminSortOption)}
                    className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--color-brand-600)]"
                  >
                    <option value="dateTime-asc">Date: Soonest</option>
                    <option value="dateTime-desc">Date: Latest</option>
                    <option value="ticketPrice-asc">Price: Low to High</option>
                    <option value="ticketPrice-desc">Price: High to Low</option>
                    <option value="seatsAvailable-asc">Seats: Low to High</option>
                    <option value="seatsAvailable-desc">Seats: High to Low</option>
                    <option value="name-asc">Name: A-Z</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Events Data Table (Responsive stacked cards < lg, full table >= lg) */}
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table
                aria-label="Events inventory"
                className="w-full border-collapse text-left text-sm lg:min-w-[780px]"
              >
                <thead className="hidden border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] lg:table-header-group">
                  <tr>
                    <th scope="col" className="px-3 py-3">
                      Event
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Date &amp; Venue
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Price
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Seats
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="grid gap-3 p-3 md:grid-cols-2 lg:table-row-group lg:divide-y lg:divide-[var(--border-subtle)] lg:p-0">
                  {filteredEvents.length === 0 ? (
                    <tr className="block md:col-span-2 lg:table-row">
                      <td
                        colSpan={6}
                        className="block px-4 py-10 text-center text-sm text-[var(--text-secondary)] lg:table-cell"
                      >
                        <p>No events match your current search or filter criteria.</p>
                        {(searchQuery || statusFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setStatusFilter('all');
                            }}
                            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                          >
                            Reset Filters
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((event) => {
                      const seatInput = customSeats[event.id] ?? '';
                      const status = getEventStatus(event);
                      const statusBadge =
                        status === 'past'
                          ? {
                              label: 'Past',
                              className:
                                'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                            }
                          : status === 'sold-out'
                            ? {
                                label: 'Sold out',
                                className:
                                  'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
                              }
                            : {
                                label: 'Upcoming',
                                className:
                                  'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
                              };

                      return (
                        <tr
                          key={event.id}
                          className="block space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4 lg:table-row lg:space-y-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:transition lg:hover:bg-[var(--surface-subtle)]/50"
                        >
                          <td className="block lg:table-cell lg:px-3 lg:py-3.5 lg:align-middle">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className="font-mono text-xs font-semibold text-[var(--color-brand-700)] dark:text-blue-300">
                                {event.eventCode}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
                              >
                                {event.category}
                              </span>
                            </div>
                            <p className="mt-1 font-display font-semibold text-[var(--text-primary)]">
                              {event.name}
                            </p>
                          </td>

                          <td className="block text-xs text-[var(--text-secondary)] lg:table-cell lg:px-3 lg:py-3.5 lg:align-middle">
                            <p className="font-medium text-[var(--text-primary)]">
                              {event.venue}
                            </p>
                            <p className="mt-0.5 whitespace-nowrap">{formatDateTime(event.dateTime)}</p>
                          </td>

                          <td className="inline-block pr-4 font-display font-bold tabular-nums text-[var(--text-primary)] lg:table-cell lg:px-3 lg:py-3.5 lg:align-middle">
                            {formatCurrency(event.ticketPrice)}
                          </td>

                          <td className="inline-block font-display font-bold tabular-nums text-[var(--text-primary)] lg:table-cell lg:px-3 lg:py-3.5 lg:align-middle">
                            <span className="text-xs font-normal text-[var(--text-secondary)] lg:hidden">
                              Seats:{' '}
                            </span>
                            {event.seatsAvailable}
                          </td>

                          <td className="block lg:table-cell lg:px-3 lg:py-3.5 lg:align-middle">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>

                          <td className="block border-t border-[var(--border-subtle)] pt-3 lg:table-cell lg:border-t-0 lg:px-3 lg:py-3.5 lg:pt-3.5 lg:align-middle">
                            <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`+25 seats for ${event.name}`}
                                  onClick={() => onAddSeats(event.id, 25)}
                                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition"
                                  style={{
                                    backgroundColor: 'var(--success-bg)',
                                    borderColor: 'var(--success-border)',
                                    color: 'var(--success-text)',
                                  }}
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  +25 Seats
                                </button>

                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    aria-label={`Custom seats for ${event.name}`}
                                    placeholder="Qty"
                                    value={seatInput}
                                    onChange={(e) =>
                                      setCustomSeats((prev) => ({
                                        ...prev,
                                        [event.id]: e.target.value,
                                      }))
                                    }
                                    className="min-h-[44px] w-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Add custom seats for ${event.name}`}
                                    onClick={() => {
                                      const qty = Number(seatInput);
                                      if (Number.isInteger(qty) && qty >= 1) {
                                        onAddSeats(event.id, qty);
                                        setCustomSeats((prev) => ({
                                          ...prev,
                                          [event.id]: '',
                                        }));
                                      }
                                    }}
                                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                                  >
                                    Add
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Edit ${event.name}`}
                                  onClick={() => openEditDrawer(event)}
                                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  aria-label={`Delete ${event.name}`}
                                  onClick={() => setPendingDelete(event)}
                                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition"
                                  style={{
                                    backgroundColor: 'var(--danger-bg)',
                                    borderColor: 'var(--danger-border)',
                                    color: 'var(--danger-text)',
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Delete
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
            {onCreateAdmin ? (
              <form
                onSubmit={handleCreateAdminSubmit}
                aria-labelledby="create-admin-heading"
                className="space-y-4"
              >
                <div>
                  <h2
                    id="create-admin-heading"
                    className="flex items-center gap-2 font-display text-lg font-bold text-[var(--text-primary)]"
                  >
                    <ShieldPlus
                      className="h-5 w-5 text-[var(--color-brand-600)]"
                      aria-hidden="true"
                    />
                    Create Admin Account
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Provision credentials for an additional administrator to manage events and seat capacity.
                  </p>
                </div>

                {adminFormError && (
                  <div
                    role="alert"
                    className="rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }}
                  >
                    {adminFormError}
                  </div>
                )}

                {adminCreatedMsg && (
                  <div
                    role="status"
                    className="rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--success-bg)',
                      borderColor: 'var(--success-border)',
                      color: 'var(--success-text)',
                    }}
                  >
                    {adminCreatedMsg}
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-4 md:items-end">
                  <div>
                    <label
                      htmlFor="new-admin-name"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Admin Full Name
                    </label>
                    <input
                      id="new-admin-name"
                      type="text"
                      required
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Priya Nair"
                      className={getInputClass(false)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-admin-email"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Admin Email
                    </label>
                    <input
                      id="new-admin-email"
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="priya@passharbor.com"
                      className={getInputClass(false)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-admin-password"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Admin Password
                    </label>
                    <input
                      id="new-admin-password"
                      type="password"
                      required
                      minLength={6}
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className={getInputClass(false)}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={adminCreating}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--color-brand-800)] px-5 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[var(--color-brand-700)] disabled:opacity-50"
                  >
                    {adminCreating ? 'Creating...' : 'Create Admin'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">
                Administrator creation is not enabled in this view.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Slide-Over Event Drawer (Add & Edit) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-drawer-heading"
            className="flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-modal)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
              <div>
                <h2
                  id="event-drawer-heading"
                  className="font-display text-lg font-bold text-[var(--text-primary)]"
                >
                  {editingId ? 'Edit Event' : 'Add New Event'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {editingId
                    ? 'Update schedule, venue, pricing, or capacity.'
                    : 'Create a new event listing with INR pricing and live inventory.'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close event drawer"
                onClick={closeDrawer}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-1 flex-col overflow-y-auto px-6 py-5"
            >
              {formError && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border px-4 py-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-text)',
                  }}
                >
                  {formError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-code"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Event Code
                  </label>
                  <input
                    id="admin-code"
                    type="text"
                    value={eventCode}
                    onChange={(e) => {
                      setEventCode(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, eventCode: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.eventCode)}
                    aria-describedby={fieldErrors.eventCode ? 'admin-code-error' : undefined}
                    placeholder="CON-2027-09"
                    className={getInputClass(Boolean(fieldErrors.eventCode))}
                  />
                  {fieldErrors.eventCode && (
                    <p
                      id="admin-code-error"
                      role="alert"
                      className="mt-1 text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.eventCode}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="admin-name"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Event Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'admin-name-error' : undefined}
                    placeholder="Electric Horizon Tour"
                    className={getInputClass(Boolean(fieldErrors.name))}
                  />
                  {fieldErrors.name && (
                    <p
                      id="admin-name-error"
                      role="alert"
                      className="mt-1 text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="admin-venue"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Venue
                  </label>
                  <input
                    id="admin-venue"
                    type="text"
                    value={venue}
                    onChange={(e) => {
                      setVenue(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, venue: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.venue)}
                    aria-describedby={fieldErrors.venue ? 'admin-venue-error' : undefined}
                    placeholder="Grand Civic Arena"
                    className={getInputClass(Boolean(fieldErrors.venue))}
                  />
                  {fieldErrors.venue && (
                    <p
                      id="admin-venue-error"
                      role="alert"
                      className="mt-1 text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.venue}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="admin-category"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Category
                    </label>
                    <select
                      id="admin-category"
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, category: undefined }));
                      }}
                      aria-invalid={Boolean(fieldErrors.category)}
                      className={getInputClass(Boolean(fieldErrors.category))}
                    >
                      {EVENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-datetime"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Date &amp; Time
                    </label>
                    <input
                      id="admin-datetime"
                      type="datetime-local"
                      value={dateTime}
                      onChange={(e) => {
                        setDateTime(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, dateTime: undefined }));
                      }}
                      aria-invalid={Boolean(fieldErrors.dateTime)}
                      aria-describedby={
                        fieldErrors.dateTime ? 'admin-datetime-error' : undefined
                      }
                      className={getInputClass(Boolean(fieldErrors.dateTime))}
                    />
                    {fieldErrors.dateTime && (
                      <p
                        id="admin-datetime-error"
                        role="alert"
                        className="mt-1 text-xs font-medium"
                        style={{ color: 'var(--danger-text)' }}
                      >
                        {fieldErrors.dateTime}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="admin-price"
                        className="block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        Ticket Price (₹)
                      </label>
                      {editingId && originalEditingPrice !== null && (
                        <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                          Current: {formatCurrency(originalEditingPrice)}
                        </span>
                      )}
                    </div>
                    <input
                      id="admin-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={ticketPrice}
                      onChange={(e) => {
                        setTicketPrice(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, ticketPrice: undefined }));
                      }}
                      aria-invalid={Boolean(fieldErrors.ticketPrice)}
                      aria-describedby={
                        fieldErrors.ticketPrice ? 'admin-price-error' : undefined
                      }
                      className={getInputClass(Boolean(fieldErrors.ticketPrice))}
                    />
                    {fieldErrors.ticketPrice && (
                      <p
                        id="admin-price-error"
                        role="alert"
                        className="mt-1 text-xs font-medium"
                        style={{ color: 'var(--danger-text)' }}
                      >
                        {fieldErrors.ticketPrice}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admin-seats"
                      className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Seats Available
                    </label>
                    <input
                      id="admin-seats"
                      type="number"
                      min="0"
                      step="1"
                      value={seatsAvailable}
                      onChange={(e) => {
                        setSeatsAvailable(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, seatsAvailable: undefined }));
                      }}
                      aria-invalid={Boolean(fieldErrors.seatsAvailable)}
                      aria-describedby={
                        fieldErrors.seatsAvailable ? 'admin-seats-error' : undefined
                      }
                      className={getInputClass(Boolean(fieldErrors.seatsAvailable))}
                    />
                    {fieldErrors.seatsAvailable && (
                      <p
                        id="admin-seats-error"
                        role="alert"
                        className="mt-1 text-xs font-medium"
                        style={{ color: 'var(--danger-text)' }}
                      >
                        {fieldErrors.seatsAvailable}
                      </p>
                    )}
                  </div>
                </div>

                {/* Live Price Preview & Discount Toggle */}
                {(() => {
                  const nextPrice = Number(ticketPrice);
                  const validNext = Number.isFinite(nextPrice) && nextPrice >= 0;
                  const isLowerThanCurrent =
                    editingId !== null &&
                    originalEditingPrice !== null &&
                    validNext &&
                    nextPrice < originalEditingPrice;
                  const previewOriginal =
                    isLowerThanCurrent && markAsDiscount
                      ? originalEditingPrice
                      : null;

                  if (!validNext) return null;
                  return (
                    <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                      {isLowerThanCurrent && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                          <input
                            type="checkbox"
                            checked={markAsDiscount}
                            onChange={(e) => setMarkAsDiscount(e.target.checked)}
                            className="h-4 w-4 rounded accent-[var(--color-brand-800)]"
                          />
                          <span>Show old price crossed out (discount)</span>
                        </label>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Card Price Preview
                        </span>
                        <PriceTag
                          price={nextPrice}
                          originalPrice={previewOriginal}
                          size="sm"
                          align="right"
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Read-only Price History (Edit Mode) */}
                {editingId && (
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      Price History
                    </h3>
                    {loadingPriceHistory ? (
                      <p className="text-xs text-[var(--text-muted)]">Loading history...</p>
                    ) : priceHistory.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        No price changes recorded yet.
                      </p>
                    ) : (
                      <ul className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                        {priceHistory.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                          >
                            <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                              {formatCurrency(item.oldPrice)} → {formatCurrency(item.newPrice)}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {formatDateTime(item.changedAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-desc"
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Description (Optional)
                    </label>
                    <span
                      className="text-[11px] font-medium tabular-nums"
                      style={{
                        color:
                          description.trim().length > MAX_DESCRIPTION_CHARS
                            ? 'var(--danger-text)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {description.trim().length}/{MAX_DESCRIPTION_CHARS}
                    </span>
                  </div>
                  <textarea
                    id="admin-desc"
                    rows={3}
                    maxLength={MAX_DESCRIPTION_CHARS}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, description: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.description)}
                    placeholder="Brief highlight of the event..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]"
                  />
                  {fieldErrors.description && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.description}
                    </p>
                  )}
                </div>

                {/* Performers / Speakers Dynamic Section */}
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        {getPerformerSectionTitle(category)}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {performers.length}/{MAX_PERFORMERS} entries
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={performers.length >= MAX_PERFORMERS}
                      onClick={() => {
                        setPerformers((prev) => [
                          ...prev,
                          {
                            key: `perf-${Date.now()}-${prev.length}`,
                            name: '',
                            role:
                              category === 'conference'
                                ? 'speaker'
                                : category === 'concert'
                                  ? 'artist'
                                  : 'performer',
                          },
                        ]);
                        setFieldErrors((prev) => ({ ...prev, performers: undefined }));
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Row
                    </button>
                  </div>

                  {performers.map((row, idx) => (
                    <div key={row.key} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                      <input
                        type="text"
                        maxLength={100}
                        aria-label={`Performer ${idx + 1} name`}
                        placeholder="Full name"
                        value={row.name}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setPerformers((prev) =>
                            prev.map((item) =>
                              item.key === row.key ? { ...item, name: nextVal } : item
                            )
                          );
                          setFieldErrors((prev) => ({ ...prev, performers: undefined }));
                        }}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                      />
                      <select
                        aria-label={`Performer ${idx + 1} role`}
                        value={row.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as PerformerRole;
                          setPerformers((prev) =>
                            prev.map((item) =>
                              item.key === row.key ? { ...item, role: nextRole } : item
                            )
                          );
                          setFieldErrors((prev) => ({ ...prev, performers: undefined }));
                        }}
                        className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 text-xs font-medium capitalize text-[var(--text-primary)]"
                      >
                        {PERFORMER_ROLES.map((roleOpt) => (
                          <option key={roleOpt} value={roleOpt}>
                            {roleOpt.charAt(0).toUpperCase() + roleOpt.slice(1)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Remove performer ${idx + 1}`}
                        onClick={() => {
                          setPerformers((prev) => prev.filter((item) => item.key !== row.key));
                          setFieldErrors((prev) => ({ ...prev, performers: undefined }));
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--danger-text)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}

                  {fieldErrors.performers && (
                    <p
                      role="alert"
                      className="text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.performers}
                    </p>
                  )}
                </div>

                {/* Address Search + Interactive Location Map Picker */}
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-3.5">
                  <div>
                    <label
                      htmlFor="admin-address"
                      className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[var(--color-cta)]" aria-hidden="true" />
                      Full Address &amp; Map Pin (Optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="admin-address"
                        type="text"
                        maxLength={500}
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          setGeocodeError(null);
                          setFieldErrors((prev) => ({ ...prev, address: undefined }));
                        }}
                        placeholder="Street address, landmark, city"
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddressSearch()}
                        disabled={geocodeLoading}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] disabled:opacity-50"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        {geocodeLoading ? 'Searching...' : 'Search'}
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Click Search to geocode via OpenStreetMap, or click/drag directly on the map below.
                    </p>
                  </div>

                  {geocodeError && (
                    <p
                      role="alert"
                      className="text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {geocodeError}
                    </p>
                  )}

                  {fieldErrors.coordinates && (
                    <p
                      role="alert"
                      className="text-xs font-medium"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      {fieldErrors.coordinates}
                    </p>
                  )}

                  <Suspense
                    fallback={
                      <div className="flex h-48 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs text-[var(--text-muted)]">
                        Loading map picker...
                      </div>
                    }
                  >
                    <LazyEventLeafletMap
                      interactive
                      heightClassName="h-48"
                      latitude={latitude}
                      longitude={longitude}
                      venueLabel={venue || name}
                      addressLabel={address}
                      onSelectCoordinates={(lat, lng) => {
                        setLatitude(lat);
                        setLongitude(lng);
                        setGeocodeError(null);
                        setFieldErrors((prev) => ({ ...prev, coordinates: undefined }));
                      }}
                    />
                  </Suspense>

                  {latitude !== null && longitude !== null && (
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-mono tabular-nums">
                        Pin: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLatitude(null);
                          setLongitude(null);
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-xs font-semibold text-[var(--danger-text)] hover:underline"
                      >
                        Clear pin
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-auto flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-5 pb-[env(safe-area-inset-bottom,0px)]">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  {submitting
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete event?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.name}" (${pendingDelete.eventCode}) and all associated bookings? This action cannot be undone.`
            : ''
        }
        cancelLabel="Keep Event"
        confirmLabel="Confirm Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmedDelete}
      />
    </section>
  );
}
