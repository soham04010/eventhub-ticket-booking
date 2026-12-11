import { useCallback, useEffect, useState } from 'react';
import { apiClient, EventFormPayload, EventSearchParams } from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { EventsDashboard } from './components/EventsDashboard';
import { MyBookingsPage } from './components/MyBookingsPage';
import { ActiveView, Navbar } from './components/Navbar';
import { BookingItem, EventItem, User } from './types';

const TOKEN_STORAGE_KEY = 'eventpulse_token';

export function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setAdminEvents([]);
    setBookings([]);
    setActiveView('events');
  }, []);

  const loadEvents = useCallback(async (authToken: string) => {
    setLoadingEvents(true);
    try {
      const { events: upcoming } = await apiClient.getEvents(authToken, false);
      setEvents(upcoming);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadAdminEvents = useCallback(async (authToken: string) => {
    const { events: all } = await apiClient.getEvents(authToken, true);
    setAdminEvents(all);
  }, []);

  const loadBookings = useCallback(async (authToken: string) => {
    setLoadingBookings(true);
    try {
      const { bookings: list } = await apiClient.getMyBookings(authToken);
      setBookings(list);
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      try {
        const { user: currentUser } = await apiClient.me(token);
        if (cancelled) return;
        setUser(currentUser);
        await Promise.all([
          loadEvents(token),
          loadBookings(token),
          currentUser.role === 'ADMIN' ? loadAdminEvents(token) : Promise.resolve(),
        ]);
      } catch {
        if (!cancelled) handleLogout();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, handleLogout, loadEvents, loadBookings, loadAdminEvents]);

  const handleLogin = async (payload: { email: string; password: string }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await apiClient.login(payload);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (payload: {
    name: string;
    email: string;
    password: string;
  }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await apiClient.register(payload);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSearch = async (params: EventSearchParams) => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const hasFilters = Object.values(params).some(
        (v) => v !== undefined && String(v).trim() !== ''
      );
      const res = hasFilters
        ? await apiClient.searchEvents(token, params)
        : await apiClient.getEvents(token, false);
      setEvents(res.events);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoadingEvents(false);
    }
  };

  const refreshAllData = async () => {
    if (!token || !user) return;
    await Promise.all([
      loadEvents(token),
      loadBookings(token),
      user.role === 'ADMIN' ? loadAdminEvents(token) : Promise.resolve(),
    ]);
  };

  const handleBookTickets = async (eventId: string, tickets: number) => {
    if (!token) return;
    await apiClient.bookTickets(token, eventId, tickets);
    await refreshAllData();
    showToast('success', `Successfully booked ${tickets} ticket(s)!`);
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!token) return;
    try {
      await apiClient.cancelBooking(token, bookingId);
      await refreshAllData();
      showToast('success', 'Booking cancelled and seats returned.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Cancellation failed');
    }
  };

  const handleCreateEvent = async (payload: EventFormPayload) => {
    if (!token) return;
    await apiClient.createEvent(token, payload);
    await refreshAllData();
    showToast('success', 'Event created successfully.');
  };

  const handleUpdateEvent = async (
    id: string,
    payload: Partial<EventFormPayload>
  ) => {
    if (!token) return;
    await apiClient.updateEvent(token, id, payload);
    await refreshAllData();
    showToast('success', 'Event updated successfully.');
  };

  const handleDeleteEvent = async (id: string) => {
    if (!token) return;
    try {
      await apiClient.deleteEvent(token, id);
      await refreshAllData();
      showToast('success', 'Event deleted.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleAddSeats = async (eventId: string, seats: number) => {
    if (!token) return;
    try {
      await apiClient.addSeats(token, eventId, seats);
      await refreshAllData();
      showToast('success', `Added ${seats} seat(s).`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  if (!token || !user) {
    return (
      <AuthPage
        onLogin={handleLogin}
        onRegister={handleRegister}
        error={authError}
        loading={authLoading}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        user={user}
        activeView={activeView}
        onSelectView={setActiveView}
        onLogout={handleLogout}
      />

      {toast && (
        <div className="fixed right-5 bottom-5 z-50">
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur ${
              toast.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/90 text-rose-200'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeView === 'events' && (
          <EventsDashboard
            events={events}
            loading={loadingEvents}
            onSearch={handleSearch}
            onBookTickets={handleBookTickets}
          />
        )}

        {activeView === 'bookings' && (
          <MyBookingsPage
            bookings={bookings}
            loading={loadingBookings}
            onCancelBooking={handleCancelBooking}
          />
        )}

        {activeView === 'admin' && user.role === 'ADMIN' && (
          <AdminPanel
            events={adminEvents}
            onCreateEvent={handleCreateEvent}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onAddSeats={handleAddSeats}
          />
        )}
      </main>
    </div>
  );
}

export default App;
