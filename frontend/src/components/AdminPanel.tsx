import { FormEvent, useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { EventFormPayload } from '../api/client';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime, toLocalDateTimeInput } from '../utils/format';

interface AdminPanelProps {
  events: EventItem[];
  onCreateEvent: (payload: EventFormPayload) => Promise<void>;
  onUpdateEvent: (id: string, payload: Partial<EventFormPayload>) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onAddSeats: (eventId: string, seats: number) => Promise<void>;
}

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'workshop', 'other'];

export function AdminPanel({
  events,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats,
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
    setSubmitting(true);
    try {
      const payload: EventFormPayload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: new Date(dateTime).toISOString(),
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

  const inputClass =
    'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none';

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Admin Console
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Create new events, update existing details, add seat inventory, or remove listings.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {editingId ? 'Edit Event' : 'Add New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {formError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
            {formError}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-code" className="mb-1 block text-xs font-medium text-slate-300">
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
            <label htmlFor="admin-name" className="mb-1 block text-xs font-medium text-slate-300">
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
            <label htmlFor="admin-venue" className="mb-1 block text-xs font-medium text-slate-300">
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
            <label htmlFor="admin-category" className="mb-1 block text-xs font-medium text-slate-300">
              Category
            </label>
            <select
              id="admin-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputClass}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-datetime" className="mb-1 block text-xs font-medium text-slate-300">
              Date & Time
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
              <label htmlFor="admin-price" className="mb-1 block text-xs font-medium text-slate-300">
                Ticket Price ($)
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
              <label htmlFor="admin-seats" className="mb-1 block text-xs font-medium text-slate-300">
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
            <label htmlFor="admin-desc" className="mb-1 block text-xs font-medium text-slate-300">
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
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Save Changes'
                : 'Create Event'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">
          Manage Events ({events.length})
        </h2>

        <div className="space-y-3">
          {events.map((event) => {
            const seatInput = customSeats[event.id] ?? '';
            return (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-300">
                      {event.eventCode}
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs capitalize text-slate-300">
                      {event.category}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(event.dateTime)}
                    </span>
                  </div>
                  <h3 className="mt-1 font-semibold text-white">{event.name}</h3>
                  <p className="text-xs text-slate-400">
                    {event.venue} • {formatCurrency(event.ticketPrice)} •{' '}
                    <strong className="text-emerald-400">{event.seatsAvailable}</strong> seats left
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddSeats(event.id, 25)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    <Plus className="h-3.5 w-3.5" />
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
                      className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const qty = Number(seatInput);
                        if (Number.isInteger(qty) && qty >= 1) {
                          onAddSeats(event.id, qty);
                          setCustomSeats((prev) => ({ ...prev, [event.id]: '' }));
                        }
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      Add
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEdit(event)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteEvent(event.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
