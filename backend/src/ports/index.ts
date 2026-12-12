import {
  AuthPayload,
  BookingEntity,
  BookingWithEvent,
  Clock,
  EventEntity,
  EventSortField,
  PaginatedEventsResult,
  PriceHistoryEntry,
  PublicUser,
  SortOrder,
  TicketVerificationResult,
  User,
} from '../types';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
  hideSoldOut?: boolean;
  nowIso: string;
}

export interface EventQueryOptions {
  page: number;
  limit: number;
  sortBy: EventSortField;
  sortOrder: SortOrder;
}

export interface IUserRepository {
  findByEmail(email: string): User | null;
  findById(id: string): User | null;
  create(user: User): User;
  toPublicUser(user: User): PublicUser;
}

export interface PriceChangeRecord {
  oldPrice: number;
  newPrice: number;
  changedAt: string;
  changedBy: string | null;
}

export interface IEventRepository {
  findById(id: string): EventEntity | null;
  findByEventCode(eventCode: string): EventEntity | null;
  findPriceHistory(eventId: string): PriceHistoryEntry[];
  findAll(
    opts: { includePast: boolean; hideSoldOut?: boolean; nowIso: string },
    queryOpts?: EventQueryOptions
  ): PaginatedEventsResult;
  search(
    filters: EventSearchFilters,
    queryOpts?: EventQueryOptions
  ): PaginatedEventsResult;
  create(event: EventEntity): EventEntity;
  update(
    event: EventEntity,
    opts?: { replacePerformers?: boolean; priceChange?: PriceChangeRecord }
  ): EventEntity;
  delete(id: string): boolean;
}

export interface IBookingRepository {
  findByUserId(userId: string): BookingWithEvent[];
  findById(bookingId: string): BookingWithEvent | null;
  findByTicketCode(ticketCode: string): TicketVerificationResult | null;
  checkInByTicketCodeAtomic(
    ticketCode: string,
    nowIso: string
  ): TicketVerificationResult;
  createBookingAtomic(params: {
    bookingId: string;
    userId: string;
    eventId: string;
    tickets: number;
    expectedPrice?: number;
    nowIso: string;
    nowMs: number;
  }): { booking: BookingEntity; event: EventEntity };
  cancelBookingAtomic(params: {
    bookingId: string;
    userId: string;
    nowIso: string;
    nowMs: number;
  }): { booking: BookingEntity; event: EventEntity };
  addSeatsAtomic(eventId: string, seats: number, nowIso: string): EventEntity;
}

export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, hashed: string): Promise<boolean>;
}

export interface ITokenService {
  sign(payload: AuthPayload): string;
  verify(token: string): AuthPayload;
}

export interface ILoginThrottle {
  assertNotLocked(email: string, nowMs: number): void;
  recordFailure(email: string, nowMs: number): void;
  reset(email: string): void;
}

export type { Clock };
