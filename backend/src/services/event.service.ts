import crypto from 'crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import {
  EventRepository,
  EventSearchFilters,
} from '../repositories/event.repository';
import { Clock, EventEntity } from '../types';
import {
  requireIsoDateTime,
  requireNonEmptyString,
  requireNonNegativeNumber,
  requireWholeNumber,
} from '../utils/validation';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
  description?: unknown;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventQuery {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  includePast?: string;
}

export class EventService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly clock: Clock = () => new Date()
  ) {}

  public listEvents(includePast = false): EventEntity[] {
    return this.eventRepo.findAll({
      includePast,
      nowIso: this.clock().toISOString(),
    });
  }

  public searchEvents(query: SearchEventQuery): EventEntity[] {
    const filters: EventSearchFilters = {
      nowIso: this.clock().toISOString(),
      includePast: query.includePast === 'true',
    };

    if (query.name?.trim()) filters.name = query.name.trim();
    if (query.venue?.trim()) filters.venue = query.venue.trim();
    if (query.category?.trim()) filters.category = query.category.trim();

    if (query.startDate?.trim()) {
      filters.startDate = this.parseDateBound(query.startDate.trim(), 'start');
    }
    if (query.endDate?.trim()) {
      filters.endDate = this.parseDateBound(query.endDate.trim(), 'end');
    }

    const minPrice = this.parseOptionalPrice(query.minPrice, 'minPrice');
    if (minPrice !== undefined) filters.minPrice = minPrice;

    const maxPrice = this.parseOptionalPrice(query.maxPrice, 'maxPrice');
    if (maxPrice !== undefined) filters.maxPrice = maxPrice;

    return this.eventRepo.search(filters);
  }

  public getEventById(id: string): EventEntity {
    const event = this.eventRepo.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND', { eventId: id });
    }
    return event;
  }

  public createEvent(input: CreateEventInput): EventEntity {
    const eventCode = requireNonEmptyString(input.eventCode, 'Event code');
    const name = requireNonEmptyString(input.name, 'Event name');
    const venue = requireNonEmptyString(input.venue, 'Venue');
    const category = requireNonEmptyString(input.category, 'Category').toLowerCase();
    const dateTime = requireIsoDateTime(input.dateTime, 'Date and time');
    const ticketPrice = requireNonNegativeNumber(input.ticketPrice, 'Ticket price');
    const seatsAvailable = requireWholeNumber(input.seatsAvailable, 'Seats available', 0);
    const description = this.normalizeDescription(input.description);

    if (this.eventRepo.findByEventCode(eventCode)) {
      throw new ConflictError(
        `An event with event code "${eventCode}" already exists`,
        'EVENT_CODE_TAKEN',
        { eventCode }
      );
    }

    const now = this.clock().toISOString();
    return this.eventRepo.create({
      id: crypto.randomUUID(),
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      seatsAvailable,
      description,
      createdAt: now,
      updatedAt: now,
    });
  }

  public updateEvent(id: string, input: UpdateEventInput): EventEntity {
    const existing = this.getEventById(id);

    const eventCode =
      input.eventCode !== undefined
        ? requireNonEmptyString(input.eventCode, 'Event code')
        : existing.eventCode;

    if (eventCode.toLowerCase() !== existing.eventCode.toLowerCase()) {
      const conflict = this.eventRepo.findByEventCode(eventCode);
      if (conflict && conflict.id !== id) {
        throw new ConflictError(
          `An event with event code "${eventCode}" already exists`,
          'EVENT_CODE_TAKEN',
          { eventCode }
        );
      }
    }

    const updated: EventEntity = {
      ...existing,
      eventCode,
      name:
        input.name !== undefined
          ? requireNonEmptyString(input.name, 'Event name')
          : existing.name,
      venue:
        input.venue !== undefined
          ? requireNonEmptyString(input.venue, 'Venue')
          : existing.venue,
      category:
        input.category !== undefined
          ? requireNonEmptyString(input.category, 'Category').toLowerCase()
          : existing.category,
      dateTime:
        input.dateTime !== undefined
          ? requireIsoDateTime(input.dateTime, 'Date and time')
          : existing.dateTime,
      ticketPrice:
        input.ticketPrice !== undefined
          ? requireNonNegativeNumber(input.ticketPrice, 'Ticket price')
          : existing.ticketPrice,
      seatsAvailable:
        input.seatsAvailable !== undefined
          ? requireWholeNumber(input.seatsAvailable, 'Seats available', 0)
          : existing.seatsAvailable,
      description:
        input.description !== undefined
          ? this.normalizeDescription(input.description)
          : existing.description,
      updatedAt: this.clock().toISOString(),
    };

    return this.eventRepo.update(updated);
  }

  public deleteEvent(id: string): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND', { eventId: id });
    }
  }

  private normalizeDescription(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  private parseOptionalPrice(
    raw: string | undefined,
    fieldName: string
  ): number | undefined {
    if (raw === undefined || raw === '') return undefined;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new BadRequestError(`${fieldName} must be a non-negative number`);
    }
    return parsed;
  }

  private parseDateBound(raw: string, bound: 'start' | 'end'): string {
    const dateOnlyMatch = /^\d{4}-\d{2}-\d{2}$/.test(raw);
    const normalized = dateOnlyMatch
      ? `${raw}${bound === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z'}`
      : raw;
    return requireIsoDateTime(normalized, `${bound}Date`);
  }
}
