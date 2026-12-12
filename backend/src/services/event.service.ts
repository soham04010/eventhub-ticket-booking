import crypto from 'crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import { Clock, IEventRepository } from '../ports';
import { EventEntity, PaginatedEventsResult } from '../types';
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

  public createEvent(input: Record<string, unknown>): EventEntity {
    const dto: CreateEventDto = parseCreateEventInput(input);

    if (this.eventRepo.findByEventCode(dto.eventCode)) {
      throw new ConflictError(
        `An event with event code "${dto.eventCode}" already exists`,
        'EVENT_CODE_TAKEN',
        { eventCode: dto.eventCode }
      );
    }

    const now = this.clock().toISOString();
    return this.eventRepo.create({
      id: crypto.randomUUID(),
      ...dto,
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

  public updateEvent(id: string, input: Record<string, unknown>): EventEntity {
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

    const updated: EventEntity = {
      ...existing,
      ...dto,
      latitude: nextLatitude,
      longitude: nextLongitude,
      performers: nextPerformers,
      eventCode: nextEventCode,
      updatedAt: this.clock().toISOString(),
    };

    return this.eventRepo.update(updated, { replacePerformers });
  }

  public deleteEvent(id: string): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND', { eventId: id });
    }
  }
}
