import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  apiClient,
  ApiError,
  EventFormPayload,
  EventSearchParams,
} from './api/client';
import { AdminPanel } from './components/AdminPanel';
import { AuthErrorInput, AuthPage } from './components/AuthPage';
import { EventDetailPage } from './components/EventDetailPage';
import { EventsDashboard } from './components/EventsDashboard';
import { EventsResultsPage } from './components/EventsResultsPage';
import { MyBookingsPage } from './components/MyBookingsPage';
import { ActiveView, Navbar } from './components/Navbar';
import { TicketViewPage } from './components/TicketViewPage';
import { VerifyTicketsPage } from './components/VerifyTicketsPage';
import { useTheme } from './hooks/useTheme';
import { BookingItem, EventItem, PaginationMeta, User } from './types';
import {
  buildAuthUrl,
  getRedirectFromLocation,
  sanitizeRedirectPath,
} from './utils/authRedirect';
import {
  buildSearchQueryString,
  hasSearchFilters,
  parseSearchQueryString,
} from './utils/searchQuery';

const TOKEN_STORAGE_KEY = 'eventpulse_token';

interface RouteState {
  view: ActiveView;
  isResults: boolean;
  searchParams: EventSearchParams;
  eventId?: string;
  bookingId?: string;
}

function readRouteStateFromLocation(): RouteState {
  if (typeof window === 'undefined') {
    return { view: 'events', isResults: false, searchParams: {} };
  }
  const path = window.location.pathname;
  if (path === '/bookings') {
    return { view: 'bookings', isResults: false, searchParams: {} };
  }
  const ticketMatch = path.match(/^\/bookings\/([^/]+)\/ticket$/);
  if (ticketMatch) {
    return {
      view: 'ticket',
      isResults: false,
      searchParams: {},
      bookingId: decodeURIComponent(ticketMatch[1]),
    };
  }
  if (path === '/admin/verify') {
    return { view: 'verify-tickets', isResults: false, searchParams: {} };
  }
  if (path === '/admin') {
    return { view: 'admin', isResults: false, searchParams: {} };
  }
  if (path === '/events') {
    return {
      view: 'browse',
      isResults: true,
      searchParams: parseSearchQueryString(window.location.search),
    };
  }
  const eventDetailMatch = path.match(/^\/events\/([^/]+)$/);
  if (eventDetailMatch) {
    return {
      view: 'event-detail',
      isResults: false,
      searchParams: {},
      eventId: decodeURIComponent(eventDetailMatch[1]),
    };
  }
  if (path === '/results') {
    return {
      view: 'events',
      isResults: true,
      searchParams: parseSearchQueryString(window.location.search),
    };
  }
  return { view: 'events', isResults: false, searchParams: {} };
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const initialRoute = readRouteStateFromLocation();

  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.view);
  const [isSearchResults, setIsSearchResults] = useState<boolean>(initialRoute.isResults);
  const [activeSearchParams, setActiveSearchParams] = useState<EventSearchParams>(
    initialRoute.searchParams
  );
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsPagination, setEventsPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [detailEventId, setDetailEventId] = useState<string | null>(
    initialRoute.eventId ?? null
  );
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [ticketBookingId, setTicketBookingId] = useState<string | null>(
    initialRoute.bookingId ?? null
  );
  const [ticketBooking, setTicketBooking] = useState<BookingItem | null>(null);
  const [loadingTicket, setLoadingTicket] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInput>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [postAuthRedirect, setPostAuthRedirect] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    return getRedirectFromLocation(window.location.pathname, window.location.search);
  });
  const [toasts, setToasts] = useState<
    Array<{ id: string; type: 'success' | 'error'; text: string }>
  >([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const toastCounterRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      toastCounterRef.current += 1;
      const id = `toast-${Date.now()}-${toastCounterRef.current}`;
      setToasts((prev) => {
        const next = [...prev, { id, type, text }];
        if (next.length > 4) {
          const evicted = next[0];
          const evictedTimer = toastTimersRef.current.get(evicted.id);
          if (evictedTimer !== undefined) {
            window.clearTimeout(evictedTimer);
            toastTimersRef.current.delete(evicted.id);
          }
          return next.slice(-4);
        }
        return next;
      });
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const clearSessionState = useCallback((redirectTarget: string) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setDetailEventId(null);
    setDetailEvent(null);
    setDetailError(null);
    setAdminEvents([]);
    setBookings([]);
    setActiveView('events');
    setIsSearchResults(false);
    setActiveSearchParams({});
    const safeTarget = sanitizeRedirectPath(redirectTarget);
    setPostAuthRedirect(safeTarget);
    if (safeTarget === '/') {
      window.history.replaceState({}, '', '/');
    } else {
      window.history.replaceState({}, '', buildAuthUrl('login', safeTarget));
    }
  }, []);

  const handleLogout = useCallback(() => {
    clearSessionState('/');
  }, [clearSessionState]);

  const loadEvents = useCallback(async (authToken: string) => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const { events: upcoming, pagination } = await apiClient.getEvents(authToken, false);
      setEvents(upcoming);
      setEventsPagination(
        pagination ?? {
          page: 1,
          limit: 20,
          total: upcoming.length,
          totalPages: 1,
        }
      );
    } catch (err) {
      setEventsError(
        err instanceof Error ? err.message : 'Unable to load upcoming events'
      );
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadSearchedEvents = useCallback(
    async (authToken: string, params: EventSearchParams) => {
      setLoadingEvents(true);
      setEventsError(null);
      try {
        const res = hasSearchFilters(params)
          ? await apiClient.searchEvents(authToken, params)
          : await apiClient.getEvents(authToken, false);
        setEvents(res.events);
        setEventsPagination(
          res.pagination ?? {
            page: params.page ?? 1,
            limit: params.limit ?? 20,
            total: res.events.length,
            totalPages: 1,
          }
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to load upcoming events';
        setEventsError(message);
        throw err;
      } finally {
        setLoadingEvents(false);
      }
    },
    []
  );

  const loadAdminEvents = useCallback(async (authToken: string) => {
    const { events: all } = await apiClient.getEvents(authToken, true);
    setAdminEvents(all);
  }, []);

  const loadEventDetail = useCallback(async (authToken: string, id: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const { event } = await apiClient.getEventById(authToken, id);
      setDetailEvent(event);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to load event details'
      );
    } finally {
      setLoadingDetail(false);
    }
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
    const route = readRouteStateFromLocation();

    (async () => {
      try {
        const { user: currentUser } = await apiClient.me(token);
        if (cancelled) return;
        setUser(currentUser);
        if ((route.view === 'admin' || route.view === 'verify-tickets') && currentUser.role !== 'ADMIN') {
          window.history.replaceState({}, '', '/');
          setActiveView('events');
        }
        const ticketLoad =
          route.view === 'ticket' && route.bookingId
            ? (async () => {
                setLoadingTicket(true);
                setTicketError(null);
                try {
                  const res = await apiClient.getBookingById(token, route.bookingId!);
                  if (!cancelled) setTicketBooking(res.booking);
                } catch (err) {
                  if (!cancelled) {
                    setTicketBooking(null);
                    setTicketError(
                      err instanceof Error ? err.message : 'Unable to load ticket'
                    );
                  }
                } finally {
                  if (!cancelled) setLoadingTicket(false);
                }
              })()
            : Promise.resolve();
        await Promise.all([
          route.view === 'event-detail' && route.eventId
            ? loadEventDetail(token, route.eventId)
            : (route.view === 'browse' || route.isResults) && hasSearchFilters(route.searchParams)
              ? loadSearchedEvents(token, route.searchParams)
              : loadEvents(token),
          loadBookings(token),
          ticketLoad,
          currentUser.role === 'ADMIN' ? loadAdminEvents(token) : Promise.resolve(),
        ]);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          const currentDest = getRedirectFromLocation(
            window.location.pathname,
            window.location.search
          );
          clearSessionState(currentDest);
        } else {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Unable to reach server'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, clearSessionState, loadEvents, loadSearchedEvents, loadEventDetail, loadBookings, loadAdminEvents, showToast]);

  useEffect(() => {
    if (token || typeof window === 'undefined') return;
    const path = window.location.pathname;
    if (path !== '/' && path !== '/login' && path !== '/register') {
      const target = getRedirectFromLocation(path, window.location.search);
      window.history.replaceState({}, '', buildAuthUrl('login', target));
    }
  }, [token]);

  useEffect(() => {
    const onPopState = () => {
      const next = readRouteStateFromLocation();
      if (
        (next.view === 'admin' || next.view === 'verify-tickets') &&
        user?.role !== 'ADMIN'
      ) {
        window.history.replaceState({}, '', '/');
        setActiveView('events');
        setIsSearchResults(false);
        setActiveSearchParams({});
        setDetailEventId(null);
        return;
      }
      setActiveView(next.view);
      setIsSearchResults(next.isResults);
      setActiveSearchParams(next.searchParams);
      setDetailEventId(next.eventId ?? null);
      setTicketBookingId(next.bookingId ?? null);
      if (token && next.view === 'ticket' && next.bookingId) {
        setLoadingTicket(true);
        setTicketError(null);
        void apiClient
          .getBookingById(token, next.bookingId)
          .then((res) => setTicketBooking(res.booking))
          .catch((err) => {
            setTicketBooking(null);
            setTicketError(err instanceof Error ? err.message : 'Unable to load ticket');
          })
          .finally(() => setLoadingTicket(false));
      } else if (token && next.view === 'event-detail' && next.eventId) {
        void loadEventDetail(token, next.eventId);
      } else if (token && (next.view === 'events' || next.view === 'browse')) {
        void loadSearchedEvents(token, next.searchParams).catch(() => {});
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [token, user, loadSearchedEvents, loadEventDetail]);

  const handleSelectView = useCallback(
    (view: ActiveView) => {
      if ((view === 'admin' || view === 'verify-tickets') && user?.role !== 'ADMIN') {
        return;
      }
      setActiveView(view);
      if (view === 'events') {
        setIsSearchResults(false);
        setActiveSearchParams({});
        window.history.pushState({}, '', '/');
        if (token) {
          void loadEvents(token);
        }
      } else if (view === 'browse') {
        setIsSearchResults(true);
        const qs = buildSearchQueryString(activeSearchParams);
        window.history.pushState({}, '', qs ? `/events?${qs}` : '/events');
        if (token) {
          void loadSearchedEvents(token, activeSearchParams).catch(() => {});
        }
      } else if (view === 'bookings') {
        window.history.pushState({}, '', '/bookings');
      } else if (view === 'admin') {
        window.history.pushState({}, '', '/admin');
      } else if (view === 'verify-tickets') {
        window.history.pushState({}, '', '/admin/verify');
      }
    },
    [token, user, activeSearchParams, loadEvents, loadSearchedEvents]
  );

  const loadTicketDetail = useCallback(
    async (authToken: string, bookingId: string) => {
      setLoadingTicket(true);
      setTicketError(null);
      try {
        const res = await apiClient.getBookingById(authToken, bookingId);
        setTicketBooking(res.booking);
      } catch (err) {
        setTicketBooking(null);
        setTicketError(err instanceof Error ? err.message : 'Unable to load ticket');
      } finally {
        setLoadingTicket(false);
      }
    },
    []
  );

  const handleOpenTicket = useCallback(
    (bookingId: string) => {
      const cached = bookings.find((b) => b.id === bookingId) ?? null;
      setTicketBookingId(bookingId);
      setTicketBooking(cached);
      setTicketError(null);
      setActiveView('ticket');
      window.history.pushState({}, '', `/bookings/${encodeURIComponent(bookingId)}/ticket`);
      if (token) {
        void loadTicketDetail(token, bookingId);
      }
    },
    [bookings, token, loadTicketDetail]
  );

  const completeAuthentication = (res: { token: string; user: User }) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    const sanitized = sanitizeRedirectPath(postAuthRedirect);
    const target =
      sanitized === '/admin' && res.user.role !== 'ADMIN' ? '/' : sanitized;

    window.history.replaceState({}, '', target);
    const nextRoute = readRouteStateFromLocation();
    setActiveView(nextRoute.view);
    setIsSearchResults(nextRoute.isResults);
    setActiveSearchParams(nextRoute.searchParams);
    setDetailEventId(nextRoute.eventId ?? null);
    setPostAuthRedirect('/');
    setToken(res.token);
    setUser(res.user);
  };

  const toAuthErrorInput = (err: unknown, fallback: string): AuthErrorInput => {
    if (err instanceof ApiError) {
      return { code: err.code, message: err.message, details: err.details };
    }
    return err instanceof Error ? err.message : fallback;
  };

  const handleLogin = async (payload: { email: string; password: string }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await apiClient.login(payload);
      completeAuthentication(res);
    } catch (err) {
      setAuthError(toAuthErrorInput(err, 'Login failed'));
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
      completeAuthentication(res);
    } catch (err) {
      setAuthError(toAuthErrorInput(err, 'Registration failed'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSearch = async (params: EventSearchParams) => {
    if (!token) return;
    const filtered = hasSearchFilters(params);
    const qs = buildSearchQueryString(params);
    const nextUrl = filtered ? `/results?${qs}` : '/';

    setActiveView('events');
    setIsSearchResults(filtered);
    setActiveSearchParams(filtered ? parseSearchQueryString(qs) : {});
    window.history.pushState({}, '', nextUrl);

    try {
      await loadSearchedEvents(token, params);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Search failed');
    }
  };

  const handleBrowseParamsChange = async (params: EventSearchParams) => {
    const qs = buildSearchQueryString(params);
    const nextUrl = qs ? `/events?${qs}` : '/events';
    const parsed = qs ? parseSearchQueryString(qs) : {};

    setActiveView('browse');
    setIsSearchResults(true);
    setActiveSearchParams(parsed);
    window.history.pushState({}, '', nextUrl);

    if (!token) return;
    try {
      await loadSearchedEvents(token, parsed);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Search failed');
    }
  };

  const refreshAllData = async () => {
    if (!token || !user) return;
    await Promise.all([
      activeView === 'browse' || isSearchResults
        ? loadSearchedEvents(token, activeSearchParams)
        : loadEvents(token),
      loadBookings(token),
      user.role === 'ADMIN' ? loadAdminEvents(token) : Promise.resolve(),
    ]);
  };

  const handleOpenEvent = useCallback(
    (eventId: string) => {
      const cached = events.find((e) => e.id === eventId) ?? null;
      setDetailEventId(eventId);
      setDetailEvent(cached);
      setDetailError(null);
      setActiveView('event-detail');
      window.history.pushState({}, '', `/events/${encodeURIComponent(eventId)}`);
      if (token) {
        void loadEventDetail(token, eventId);
      }
    },
    [events, token, loadEventDetail]
  );

  const handleBookTickets = async (
    eventId: string,
    tickets: number,
    expectedPrice?: number
  ) => {
    if (!token) {
      throw new Error('Authentication required');
    }
    const knownEvent =
      (detailEvent?.id === eventId ? detailEvent : undefined) ??
      events.find((e) => e.id === eventId);
    const priceToExpect =
      expectedPrice ?? knownEvent?.price ?? knownEvent?.ticketPrice;
    try {
      const result = await apiClient.bookTickets(token, eventId, tickets, priceToExpect);
      if (detailEventId === eventId) {
        setDetailEvent(result.event);
      }
      await refreshAllData();
      showToast('success', `Successfully booked ${tickets} ticket(s)!`);
      return result;
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.code === 'PRICE_CHANGED' &&
        typeof err.details?.currentPrice === 'number'
      ) {
        const nextPrice = err.details.currentPrice;
        setEvents((prev) =>
          prev.map((evt) =>
            evt.id === eventId
              ? { ...evt, ticketPrice: nextPrice, price: nextPrice }
              : evt
          )
        );
        if (detailEvent?.id === eventId) {
          setDetailEvent((prev) =>
            prev ? { ...prev, ticketPrice: nextPrice, price: nextPrice } : prev
          );
        }
      }
      throw err;
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!token) return;
    const previousBookings = bookings;
    const previousEvents = events;
    const targetBooking = bookings.find((b) => b.id === bookingId);

    if (targetBooking) {
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
      );
      setEvents((prev) =>
        prev.map((evt) =>
          evt.id === targetBooking.eventId
            ? { ...evt, seatsAvailable: evt.seatsAvailable + targetBooking.tickets }
            : evt
        )
      );
    }

    try {
      await apiClient.cancelBooking(token, bookingId);
      await refreshAllData();
      showToast('success', 'Booking cancelled and seats returned.');
    } catch (err) {
      setBookings(previousBookings);
      setEvents(previousEvents);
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

  const handleCreateAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
  }) => {
    if (!token) return;
    const { user: createdAdmin } = await apiClient.createAdmin(token, payload);
    showToast('success', `Admin account created for ${createdAdmin.email}.`);
  };

  if (!token || !user) {
    const authPath =
      typeof window !== 'undefined' ? window.location.pathname : '/';
    const initialMode = authPath === '/register' ? 'register' : 'login';

    return (
      <AuthPage
        key={initialMode}
        initialMode={initialMode}
        redirectTo={postAuthRedirect}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onClearError={() => setAuthError(null)}
        onModeChange={(nextMode) => {
          if (typeof window === 'undefined') return;
          const curPath = window.location.pathname;
          if (curPath === '/login' || curPath === '/register') {
            window.history.replaceState({}, '', buildAuthUrl(nextMode, postAuthRedirect));
          }
        }}
        error={authError}
        loading={authLoading}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--color-brand-800)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Navbar
        user={user}
        activeView={activeView}
        onSelectView={handleSelectView}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {toasts.length > 0 && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm md:top-20 md:bottom-auto"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.type === 'error' ? 'alert' : 'status'}
              aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
              className="animate-toast-enter flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-[var(--shadow-modal)] backdrop-blur motion-reduce:animate-none"
              style={
                toast.type === 'success'
                  ? {
                      backgroundColor: 'var(--success-bg)',
                      borderColor: 'var(--success-border)',
                      color: 'var(--success-text)',
                    }
                  : {
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }
              }
            >
              <span>{toast.text}</span>
              <button
                type="button"
                aria-label={`Dismiss notification: ${toast.text}`}
                onClick={() => dismissToast(toast.id)}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-current opacity-80 transition hover:opacity-100 active:scale-[0.98] motion-reduce:active:scale-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] focus:outline-none md:pb-8"
      >
        <div
          key={activeView}
          data-testid="route-transition-container"
          data-route-view={activeView}
          className="animate-route-enter motion-reduce:animate-none"
        >
        {activeView === 'events' && (
          <EventsDashboard
            events={events}
            loading={loadingEvents}
            error={eventsError}
            onRetry={() => {
              if (!token) return;
              void (isSearchResults
                ? loadSearchedEvents(token, activeSearchParams).catch(() => {})
                : loadEvents(token));
            }}
            onSearch={handleSearch}
            onBrowseAll={() => handleSelectView('browse')}
            onOpenEvent={handleOpenEvent}
            onBookTickets={handleBookTickets}
            activeFilters={activeSearchParams}
            isSearchResults={isSearchResults}
          />
        )}

        {activeView === 'browse' && (
          <EventsResultsPage
            events={events}
            pagination={eventsPagination}
            loading={loadingEvents}
            error={eventsError}
            onRetry={() => {
              if (!token) return;
              void loadSearchedEvents(token, activeSearchParams).catch(() => {});
            }}
            params={activeSearchParams}
            onParamsChange={handleBrowseParamsChange}
            onOpenEvent={handleOpenEvent}
            onBookTickets={handleBookTickets}
          />
        )}

        {activeView === 'event-detail' && (
          <EventDetailPage
            key={detailEventId ?? 'event-detail'}
            event={detailEvent}
            loading={loadingDetail}
            error={detailError}
            onRetry={() => {
              if (!token || !detailEventId) return;
              void loadEventDetail(token, detailEventId);
            }}
            onBack={() => handleSelectView('browse')}
            onBookTickets={handleBookTickets}
            onGoToMyBookings={() => handleSelectView('bookings')}
            onViewTicket={handleOpenTicket}
          />
        )}

        {activeView === 'bookings' && (
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <MyBookingsPage
              bookings={bookings}
              loading={loadingBookings}
              onCancelBooking={handleCancelBooking}
              onOpenTicket={handleOpenTicket}
              onExploreEvents={() => handleSelectView('events')}
            />
          </div>
        )}

        {activeView === 'ticket' && (
          <TicketViewPage
            booking={ticketBooking}
            loading={loadingTicket}
            error={ticketError}
            onRetry={() => {
              if (!token || !ticketBookingId) return;
              void loadTicketDetail(token, ticketBookingId);
            }}
            onBack={() => handleSelectView('bookings')}
          />
        )}

        {activeView === 'verify-tickets' && user.role === 'ADMIN' && (
          <VerifyTicketsPage
            isAdmin={user.role === 'ADMIN'}
            onVerify={async (code) => {
              if (!token) throw new Error('Authentication required');
              const res = await apiClient.verifyTicket(token, code);
              return res.ticket;
            }}
            onCheckIn={async (code) => {
              if (!token) throw new Error('Authentication required');
              const res = await apiClient.checkInTicket(token, code);
              return res.ticket;
            }}
          />
        )}

        {activeView === 'admin' && user.role === 'ADMIN' && (
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <AdminPanel
              isAdmin={user.role === 'ADMIN'}
              events={adminEvents}
              onCreateEvent={handleCreateEvent}
              onUpdateEvent={handleUpdateEvent}
              onDeleteEvent={handleDeleteEvent}
              onAddSeats={handleAddSeats}
              onCreateAdmin={handleCreateAdmin}
              onFetchPriceHistory={async (id) => {
                if (!token) return [];
                const res = await apiClient.getPriceHistory(token, id);
                return res.priceHistory;
              }}
            />
          </div>
        )}
        </div>
      </main>
    </div>
  );
}

export default App;
