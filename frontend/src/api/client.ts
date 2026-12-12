import {
  BookingItem,
  EventItem,
  EventSortField,
  PaginationMeta,
  PerformerRole,
  PriceHistoryEntry,
  SortOrder,
  TicketVerificationResult,
  User,
} from '../types';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const API_BASE = configuredApiUrl
  ? configuredApiUrl.endsWith('/api')
    ? configuredApiUrl
    : `${configuredApiUrl}/api`
  : '/api';

export type ErrorDetails = Record<string, unknown> | null;

export class ApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details: ErrorDetails;

  constructor(
    message: string,
    code: string,
    status: number,
    details: ErrorDetails = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function mapErrorCodeToFriendlyMessage(
  code: string,
  fallbackMessage: string,
  details: ErrorDetails = null
): string {
  switch (code) {
    case 'EVENT_CODE_TAKEN':
      return details?.eventCode
        ? `Event code "${String(details.eventCode)}" is already in use. Please choose another code.`
        : 'That event code is already in use. Please choose another code.';
    case 'EMAIL_TAKEN':
      return 'An account with this email already exists. Try signing in instead.';
    case 'INVALID_CREDENTIALS':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'INSUFFICIENT_SEATS':
      return typeof details?.available === 'number'
        ? `Not enough seats available — only ${details.available} seat(s) remain for this event.`
        : 'Not enough seats remain for the requested ticket count.';
    case 'PRICE_CHANGED':
      return typeof details?.currentPrice === 'number'
        ? `Ticket price just changed to ₹${details.currentPrice.toFixed(2)}.`
        : 'The ticket price has changed since you opened checkout.';
    case 'EVENT_ALREADY_STARTED':
      return 'This event has already started, so bookings and cancellations are closed.';
    case 'BOOKING_ALREADY_CANCELLED':
      return 'This booking has already been cancelled.';
    case 'BOOKING_FORBIDDEN':
      return 'You can only cancel bookings that belong to your own account.';
    case 'ADMIN_REQUIRED':
      return 'Administrator permissions are required for this action.';
    case 'EVENT_NOT_FOUND':
      return 'The requested event could not be found.';
    case 'BOOKING_NOT_FOUND':
      return 'The requested booking could not be found.';
    case 'TICKET_NOT_FOUND':
      return 'No booking was found matching that ticket code.';
    case 'TICKET_CANCELLED':
      return 'This ticket has been cancelled and is no longer valid.';
    case 'ALREADY_CHECKED_IN':
      return typeof details?.checkedInAt === 'string'
        ? `This ticket was already checked in (${new Date(details.checkedInAt).toLocaleString()}).`
        : 'This ticket has already been checked in.';
    case 'TICKET_ALREADY_CHECKED_IN':
      return 'Checked-in tickets cannot be cancelled.';
    case 'RATE_LIMIT_EXCEEDED':
      return 'Too many requests. Please wait a moment and try again.';
    case 'ACCOUNT_LOCKED':
      return typeof details?.retryAfterSeconds === 'number'
        ? `Too many failed login attempts. Try again in ${details.retryAfterSeconds} seconds.`
        : 'Too many failed login attempts. Please try again later.';
    case 'UNAUTHORIZED':
      return 'Your session has expired or is invalid. Please sign in again.';
    case 'VALIDATION_ERROR':
      return fallbackMessage.trim()
        ? fallbackMessage
        : 'Please check the highlighted details and try again.';
    case 'USER_NOT_FOUND':
      return 'We could not find an account matching those credentials.';
    case 'INVALID_JSON':
      return 'Unable to process your request data. Please verify your input and try again.';
    case 'CONFLICT':
      return fallbackMessage.trim()
        ? fallbackMessage
        : 'That request conflicts with an existing record.';
    case 'INTERNAL_ERROR':
      return 'Something went wrong on the server. Please try again shortly.';
    default:
      return fallbackMessage;
  }
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  hideSoldOut?: boolean;
  page?: number;
  limit?: number;
  sortBy?: EventSortField;
  sortOrder?: SortOrder;
}

export interface PaginatedEventsResponse {
  events: EventItem[];
  pagination?: PaginationMeta;
}

export interface EventFormPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  markAsDiscount?: boolean;
  seatsAvailable: number;
  description?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  performers?: Array<{ name: string; role: PerformerRole }>;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errObj = data?.error;
    if (errObj && typeof errObj === 'object') {
      const code = typeof errObj.code === 'string' ? errObj.code : 'UNKNOWN_ERROR';
      const rawMessage =
        typeof errObj.message === 'string'
          ? errObj.message
          : `Request failed with status ${response.status}`;
      const details: ErrorDetails =
        errObj.details && typeof errObj.details === 'object' ? errObj.details : null;
      const friendly = mapErrorCodeToFriendlyMessage(code, rawMessage, details);
      throw new ApiError(friendly, code, response.status, details);
    }

    const fallback =
      typeof errObj === 'string'
        ? errObj
        : `Request failed with status ${response.status}`;
    throw new ApiError(fallback, 'UNKNOWN_ERROR', response.status, null);
  }

  return data as T;
}

export const apiClient = {
  register(payload: { name: string; email: string; password: string }) {
    return requestJson<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return requestJson<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(token: string) {
    return requestJson<{ user: User }>('/auth/me', {}, token);
  },

  getEvents(token: string, includePast = false, params: EventSearchParams = {}) {
    const query = new URLSearchParams();
    if (includePast) query.set('includePast', 'true');
    if (params.hideSoldOut) query.set('hideSoldOut', 'true');
    if (params.page && params.page > 1) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);
    const qs = query.toString();
    return requestJson<PaginatedEventsResponse>(qs ? `/events?${qs}` : '/events', {}, token);
  },

  searchEvents(token: string, params: EventSearchParams) {
    const query = new URLSearchParams();
    const filterKeys: Array<keyof EventSearchParams> = [
      'name',
      'venue',
      'category',
      'startDate',
      'endDate',
      'minPrice',
      'maxPrice',
    ];
    let hasSearchCriteria = false;
    for (const key of filterKeys) {
      const value = params[key];
      if (typeof value === 'string' && value.trim() !== '') {
        query.set(key, value.trim());
        hasSearchCriteria = true;
      }
    }
    if (params.hideSoldOut) query.set('hideSoldOut', 'true');
    if (params.page && params.page > 1) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);

    const qs = query.toString();
    const path = hasSearchCriteria
      ? `/events/search?${qs}`
      : qs
        ? `/events?${qs}`
        : '/events';
    return requestJson<PaginatedEventsResponse>(path, {}, token);
  },

  getEventById(token: string, id: string) {
    return requestJson<{ event: EventItem }>(`/events/${encodeURIComponent(id)}`, {}, token);
  },

  createEvent(token: string, payload: EventFormPayload) {
    return requestJson<{ event: EventItem }>(
      '/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  updateEvent(token: string, id: string, payload: Partial<EventFormPayload>) {
    return requestJson<{ event: EventItem }>(
      `/events/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  deleteEvent(token: string, id: string) {
    return requestJson<{ message: string }>(
      `/events/${id}`,
      { method: 'DELETE' },
      token
    );
  },

  addSeats(token: string, eventId: string, seats: number) {
    return requestJson<{ event: EventItem }>(
      `/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
      token
    );
  },

  bookTickets(token: string, eventId: string, tickets: number, expectedPrice?: number) {
    return requestJson<{ booking: BookingItem; event: EventItem }>(
      `/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify(
          expectedPrice !== undefined ? { tickets, expectedPrice } : { tickets }
        ),
      },
      token
    );
  },

  getPriceHistory(token: string, eventId: string) {
    return requestJson<{ priceHistory: PriceHistoryEntry[] }>(
      `/events/${encodeURIComponent(eventId)}/price-history`,
      {},
      token
    );
  },

  getMyBookings(token: string) {
    return requestJson<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
  },

  getBookingById(token: string, bookingId: string) {
    return requestJson<{ booking: BookingItem }>(
      `/bookings/${encodeURIComponent(bookingId)}`,
      {},
      token
    );
  },

  verifyTicket(token: string, code: string) {
    return requestJson<{ ticket: TicketVerificationResult }>(
      `/tickets/${encodeURIComponent(code.trim().toUpperCase())}`,
      {},
      token
    );
  },

  checkInTicket(token: string, code: string) {
    return requestJson<{ ticket: TicketVerificationResult }>(
      `/tickets/${encodeURIComponent(code.trim().toUpperCase())}/check-in`,
      { method: 'POST' },
      token
    );
  },

  cancelBooking(token: string, bookingId: string) {
    return requestJson<{ booking: BookingItem; event: EventItem }>(
      `/bookings/${bookingId}/cancel`,
      { method: 'POST' },
      token
    );
  },

  createAdmin(
    token: string,
    payload: { name: string; email: string; password: string }
  ) {
    return requestJson<{ user: User }>(
      '/auth/admins',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },
};
