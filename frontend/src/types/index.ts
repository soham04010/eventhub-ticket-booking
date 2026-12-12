export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export const PERFORMER_ROLES = [
  'speaker',
  'band',
  'artist',
  'performer',
  'host',
  'guest',
] as const;

export type PerformerRole = (typeof PERFORMER_ROLES)[number];

export interface EventPerformer {
  id?: string;
  name: string;
  role: PerformerRole;
  displayOrder?: number;
}

export type UrgencyLevel =
  | 'sold_out'
  | 'almost_gone'
  | 'selling_fast'
  | 'filling_up'
  | 'none';

export interface EventUrgency {
  level: UrgencyLevel;
  label: string | null;
  seatsLeft: number;
  soldPercent: number;
  bookedLast24h: number;
}

export interface PriceHistoryEntry {
  id: string;
  eventId: string;
  oldPrice: number;
  newPrice: number;
  changedAt: string;
  changedBy: string | null;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  price?: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  seatsAvailable: number;
  urgency?: EventUrgency;
  startsInLabel?: string | null;
  description: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  performers?: EventPerformer[];
}

export type EventSortField = 'dateTime' | 'ticketPrice' | 'name' | 'seatsAvailable';
export type SortOrder = 'asc' | 'desc';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice?: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  };
}
