import { FormEvent, useState } from 'react';
import { Pencil, Plus, PlusCircle, ShieldPlus, Trash2 } from 'lucide-react';
import { EventFormPayload } from '../api/client';
import { EventItem } from '../types';
import {
  EVENT_CATEGORIES,
  formatCurrency,
  formatDateTime,
  toLocalDateTimeInput,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminPanelProps {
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
}

export function AdminPanel({
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats,
  onCreateAdmin,
}: AdminPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('50');
  const [seatsAvailable, setSeatsAvailable] = useState('100');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [customSeats, setCustomSeats] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminCreating, setAdminCreating] = useState(false);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [adminCreatedMsg, setAdminCreatedMsg] = useState<string | null>(null);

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

  const resetForm = () => {
    setEditingId(null);
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('concert');
    setDateTime('');
    setTicketPrice('50');
    setSeatsAvailable('100');
    setDescription('');
    setFormError(null);
  };

  const startEdit = (event: EventItem) => {
    setEditingId(event.id);
    setEventCode(event.eventCode);
    setName(event.name);
    setVenue(event.venue);
    setCategory(event.category);
    setDateTime(toLocalDateTimeInput(event.dateTime));
    setTicketPrice(String(event.ticketPrice));
    setSeatsAvailable(String(event.seatsAvailable));
    setDescription(event.description ?? '');
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime())) {
      setFormError('Please provide a valid date and time for the event.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: EventFormPayload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: parsedDate.toISOString(),
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number(seatsAvailable),
        description: description.trim() || undefined,
      };

      if (editingId) {
        await onUpdateEvent(editingId, payload);
      } else {
        await onCreateEvent(payload);
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save event');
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

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]';

  return (
    <section aria-labelledby="admin-heading" className="space-y-8">
      <div>
        <h1
          id="admin-heading"
          className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
        >
          Admin Console
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Create new events, update existing details, add seat inventory, or remove listings.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {editingId ? 'Edit Event' : 'Add New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] rounded-lg px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            {formError}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CON-2027-09"
              className={inputClass}
            />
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
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Electric Horizon Tour"
              className={inputClass}
            />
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
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Grand Civic Arena"
              className={inputClass}
            />
          </div>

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
              onChange={(e) => setCategory(e.target.value)}
              className={inputClass}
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
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-price"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Ticket Price (₹)
              </label>
              <input
                id="admin-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className={inputClass}
              />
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
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="admin-desc"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Description (Optional)
            </label>
            <input
              id="admin-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief highlight of the event..."
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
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

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Manage Events ({events.length})
        </h2>

        <div className="space-y-3">
          {events.map((event) => {
            const seatInput = customSeats[event.id] ?? '';
            return (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)] lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--color-brand-700)]">
                      {event.eventCode}
                    </span>
                    <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium capitalize text-[var(--text-primary)]">
                      {event.category}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {formatDateTime(event.dateTime)}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display font-semibold text-[var(--text-primary)]">
                    {event.name}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {event.venue} • {formatCurrency(event.ticketPrice)} •{' '}
                    <strong className="tabular-nums" style={{ color: 'var(--success-text)' }}>
                      {event.seatsAvailable}
                    </strong>{' '}
                    seats left
                  </p>
                </div>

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

                  <div className="flex items-center gap-1.5">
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
                      className="min-h-[44px] w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                    />
                    <button
                      type="button"
                      aria-label={`Add custom seats for ${event.name}`}
                      onClick={() => {
                        const qty = Number(seatInput);
                        if (Number.isInteger(qty) && qty >= 1) {
                          onAddSeats(event.id, qty);
                          setCustomSeats((prev) => ({ ...prev, [event.id]: '' }));
                        }
                      }}
                      className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    >
                      Add
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={`Edit ${event.name}`}
                    onClick={() => startEdit(event)}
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
            );
          })}
        </div>
      </div>

      {onCreateAdmin && (
        <form
          onSubmit={handleCreateAdminSubmit}
          aria-labelledby="create-admin-heading"
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="create-admin-heading"
                className="flex items-center gap-2 font-display text-lg font-bold text-[var(--text-primary)]"
              >
                <ShieldPlus className="h-5 w-5 text-[var(--color-brand-600)]" aria-hidden="true" />
                Create Admin Account
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Provision credentials for an additional administrator to manage events and capacity.
              </p>
            </div>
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
                className={inputClass}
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
                className={inputClass}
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
                className={inputClass}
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
