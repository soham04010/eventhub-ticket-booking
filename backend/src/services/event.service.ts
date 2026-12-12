import crypto from 'crypto';
import { computeEventUrgency, computeStartsInLabel } from '../config/urgency';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import { Clock, IEventRepository, PriceChangeRecord } from '../ports';
import { EventEntity, PaginatedEventsResult, PriceHistoryEntry } from '../types';
import {
  CreateEventDto,
  PaginationDto,
  SearchEventDto,
  UpdateEventDto,
  parseCreateEventInput,
  parseEventListQuery,
  parseEventSearchQuery,
  parseUpdateEventInput,
} from '../validation/schemas';

export type PaginationQuery = Record<string, string | undefined>;
export type SearchEventQuery = Record<string, string | undefined>;

export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly clock: Clock = () => new Date()
  ) {}

  public listEvents(query: PaginationQuery = {}): PaginatedEventsResult {
    const parsed: PaginationDto = parseEventListQuery(query);
    return this.eventRepo.findAll(
      {
        includePast: parsed.includePast,
        hideSoldOut: parsed.hideSoldOut,
        nowIso: this.clock().toISOString(),
      },
      {
        page: parsed.page,
        limit: parsed.limit,
        sortBy: parsed.sortBy,
        sortOrder: parsed.sortOrder,
      }
    );
  }

  public searchEvents(query: SearchEventQuery): PaginatedEventsResult {
    const parsed: SearchEventDto = parseEventSearchQuery(query);
    return this.eventRepo.search(
      {
        name: parsed.name,
        venue: parsed.venue,
        category: parsed.category,
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        minPrice: parsed.minPrice,
        maxPrice: parsed.maxPrice,
        includePast: parsed.includePast,
        hideSoldOut: parsed.hideSoldOut,
        nowIso: this.clock().toISOString(),
      },
      {
        page: parsed.page,
        limit: parsed.limit,
        sortBy: parsed.sortBy,
        sortOrder: parsed.sortOrder,
      }
    );
  }

  public getEventById(id: string): EventEntity {
    const event = this.eventRepo.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND', { eventId: id });
    }
    return event;
  }

  public getPriceHistory(eventId: string): PriceHistoryEntry[] {
    this.getEventById(eventId);
    return this.eventRepo.findPriceHistory(eventId);
  }

  public createEvent(input: Record<string, unknown>): EventEntity {
    const dto: CreateEventDto = parseCreateEventInput(input);

    if (this.eventRepo.findByEventCode(dto.eventCode)) {
      throw new ConflictError(
        `An event with event code "${dto.eventCode}" already exists`,
        'EVENT_CODE_TAKEN',
        { eventCode: dto.eventCode }
      );
    }

    const nowDate = this.clock();
    const now = nowDate.toISOString();
    return this.eventRepo.create({
      id: crypto.randomUUID(),
      ...dto,
      price: dto.ticketPrice,
      originalPrice: null,
      discountPercent: null,
      urgency: computeEventUrgency({
        seatsLeft: dto.seatsAvailable,
        confirmedTickets: 0,
        bookedLast24h: 0,
      }),
      startsInLabel: computeStartsInLabel(dto.dateTime, nowDate),
      performers: dto.performers.map((p) => ({
        id: crypto.randomUUID(),
        name: p.name,
        role: p.role,
        displayOrder: p.displayOrder,
      })),
      createdAt: now,
      updatedAt: now,
    });
  }

  public updateEvent(
    id: string,
    input: Record<string, unknown>,
    changedByUserId: string | null = null
  ): EventEntity {
    const existing = this.getEventById(id);
    const dto: UpdateEventDto = parseUpdateEventInput(input);
    const nextEventCode = dto.eventCode ?? existing.eventCode;

    if (nextEventCode.toLowerCase() !== existing.eventCode.toLowerCase()) {
      const conflict = this.eventRepo.findByEventCode(nextEventCode);
      if (conflict && conflict.id !== id) {
        throw new ConflictError(
          `An event with event code "${nextEventCode}" already exists`,
          'EVENT_CODE_TAKEN',
          { eventCode: nextEventCode }
        );
      }
    }

    const replacePerformers = dto.performers !== undefined;
    const nextPerformers = replacePerformers
      ? dto.performers!.map((p) => ({
          id: crypto.randomUUID(),
          name: p.name,
          role: p.role,
          displayOrder: p.displayOrder,
        }))
      : existing.performers;

    const nextLatitude =
      dto.latitude !== undefined ? dto.latitude : existing.latitude;
    const nextLongitude =
      dto.longitude !== undefined ? dto.longitude : existing.longitude;

    if ((nextLatitude === null) !== (nextLongitude === null)) {
      throw new BadRequestError(
        'Both latitude and longitude must be provided together or both omitted',
        'VALIDATION_ERROR',
        { field: nextLatitude === null ? 'latitude' : 'longitude' }
      );
    }

    const nextPrice = dto.ticketPrice ?? existing.ticketPrice;
    const priceChanged = nextPrice !== existing.ticketPrice;
    const nowIso = this.clock().toISOString();

    let nextOriginalPrice: number | null;
    if (priceChanged) {
      nextOriginalPrice =
        nextPrice < existing.ticketPrice && dto.markAsDiscount === true
          ? existing.ticketPrice
          : null;
    } else if (dto.markAsDiscount === false) {
      nextOriginalPrice = null;
    } else {
      nextOriginalPrice =
        existing.originalPrice !== null && existing.originalPrice > nextPrice
          ? existing.originalPrice
          : null;
    }

    const priceChange: PriceChangeRecord | undefined = priceChanged
      ? {
          oldPrice: existing.ticketPrice,
          newPrice: nextPrice,
          changedAt: nowIso,
          changedBy: changedByUserId,
        }
      : undefined;

    const { markAsDiscount: _ignoredDiscount, ...restDto } = dto;
    void _ignoredDiscount;

    const updated: EventEntity = {
      ...existing,
      ...restDto,
      ticketPrice: nextPrice,
      price: nextPrice,
      originalPrice: nextOriginalPrice,
      discountPercent:
        nextOriginalPrice !== null
          ? Math.round(((nextOriginalPrice - nextPrice) / nextOriginalPrice) * 100)
          : null,
      latitude: nextLatitude,
      longitude: nextLongitude,
      performers: nextPerformers,
      eventCode: nextEventCode,
      updatedAt: nowIso,
    };

    this.eventRepo.update(updated, { replacePerformers, priceChange });
    return this.getEventById(id);
  }

  public deleteEvent(id: string): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND', { eventId: id });
    }
  }
}
