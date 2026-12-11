import Database from 'better-sqlite3';
import {
  EventQueryOptions,
  EventSearchFilters,
  IEventRepository,
} from '../ports';
import {
  EventEntity,
  PaginatedEventsResult,
} from '../types';

export type { EventQueryOptions, EventSearchFilters };

import { EventSortField } from '../types';

const SORT_COLUMN_MAP: Record<EventSortField, string> = {
  dateTime: 'date_time',
  ticketPrice: 'ticket_price',
  name: 'name COLLATE NOCASE',
  seatsAvailable: 'seats_available',
};

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export class EventRepository implements IEventRepository {
  constructor(private readonly db: Database.Database) {}

  private mapRow(row: EventRow): EventEntity {
    return {
      id: row.id,
      eventCode: row.event_code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      dateTime: row.date_time,
      ticketPrice: row.ticket_price,
      seatsAvailable: row.seats_available,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public findById(id: string): EventEntity | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(id) as EventRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findByEventCode(eventCode: string): EventEntity | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE event_code = ? COLLATE NOCASE')
      .get(eventCode.trim()) as EventRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public findAll(
    opts: { includePast: boolean; hideSoldOut?: boolean; nowIso: string },
    queryOpts: EventQueryOptions = {
      page: 1,
      limit: 20,
      sortBy: 'dateTime',
      sortOrder: 'asc',
    }
  ): PaginatedEventsResult {
    return this.search(
      {
        includePast: opts.includePast,
        hideSoldOut: opts.hideSoldOut,
        nowIso: opts.nowIso,
      },
      queryOpts
    );
  }

  public search(
    filters: EventSearchFilters,
    queryOpts: EventQueryOptions = {
      page: 1,
      limit: 20,
      sortBy: 'dateTime',
      sortOrder: 'asc',
    }
  ): PaginatedEventsResult {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(filters.nowIso);
    }

    if (filters.hideSoldOut) {
      conditions.push('seats_available > 0');
    }

    if (filters.name) {
      conditions.push('LOWER(name) LIKE LOWER(?)');
      params.push(`%${filters.name}%`);
    }

    if (filters.venue) {
      conditions.push('LOWER(venue) LIKE LOWER(?)');
      params.push(`%${filters.venue}%`);
    }

    if (filters.category) {
      const categories = filters.category
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (categories.length === 1) {
        conditions.push('LOWER(category) = LOWER(?)');
        params.push(categories[0]);
      } else if (categories.length > 1) {
        conditions.push(
          `LOWER(category) IN (${categories.map(() => 'LOWER(?)').join(', ')})`
        );
        params.push(...categories);
      }
    }

    if (filters.startDate) {
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }

    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }

    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS total FROM events ${whereClause}`)
      .get(...params) as { total: number };
    const total = countRow.total;

    const sortColumn = SORT_COLUMN_MAP[queryOpts.sortBy];
    const sortDirection = queryOpts.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const offset = (queryOpts.page - 1) * queryOpts.limit;

    const rows = this.db
      .prepare(
        `SELECT * FROM events ${whereClause}
         ORDER BY ${sortColumn} ${sortDirection}, date_time ASC, id ASC
         LIMIT ? OFFSET ?`
      )
      .all(...params, queryOpts.limit, offset) as EventRow[];

    return {
      events: rows.map((row) => this.mapRow(row)),
      pagination: {
        page: queryOpts.page,
        limit: queryOpts.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / queryOpts.limit),
      },
    };
  }

  public create(event: EventEntity): EventEntity {
    this.db
      .prepare(
        `INSERT INTO events (
          id, event_code, name, venue, category, date_time,
          ticket_price, seats_available, description, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        event.id,
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.dateTime,
        event.ticketPrice,
        event.seatsAvailable,
        event.description,
        event.createdAt,
        event.updatedAt
      );
    return event;
  }

  public update(event: EventEntity): EventEntity {
    this.db
      .prepare(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?,
             ticket_price = ?, seats_available = ?, description = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.dateTime,
        event.ticketPrice,
        event.seatsAvailable,
        event.description,
        event.updatedAt,
        event.id
      );
    return event;
  }

  public delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
