export type UserRole = 'USER' | 'ADMIN';

export type Clock = () => Date;

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

export interface AuthPayload {
  userId: string;
  email: string;
  role: UserRole;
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

export interface EventPerformerEntity {
  id: string;
  name: string;
  role: PerformerRole;
  displayOrder: number;
}

export type EventUrgencyLevel =
  | 'sold_out'
  | 'almost_gone'
  | 'selling_fast'
  | 'filling_up'
  | 'none';

export interface EventUrgency {
  level: EventUrgencyLevel;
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

export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  seatsAvailable: number;
  urgency: EventUrgency;
  startsInLabel: string | null;
  description: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  performers: EventPerformerEntity[];
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export type EventSortField = 'dateTime' | 'ticketPrice' | 'name' | 'seatsAvailable';
export type SortOrder = 'asc' | 'desc';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedEventsResult {
  events: EventEntity[];
  pagination: PaginationMeta;
}

export type TicketVerificationState =
  | 'VALID'
  | 'CANCELLED'
  | 'ALREADY_CHECKED_IN';

export interface TicketVerificationResult {
  ticketCode: string;
  bookingId: string;
  status: BookingStatus;
  verificationState: TicketVerificationState;
  checkedInAt: string | null;
  tickets: number;
  holderName: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  eventVenue: string;
  eventAddress: string | null;
  eventDateTime: string;
}

export interface BookingEntity {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice?: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  ticketCode: string;
  checkedInAt: string | null;
  holderName?: string | null;
}

export interface BookingWithEvent extends BookingEntity {
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    address?: string | null;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  };
}
