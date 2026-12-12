import crypto from 'crypto';
import Database from 'better-sqlite3';
import {
  computeEventUrgency,
  computeStartsInLabel,
} from '../config/urgency';
import {
  Clock,
  EventQueryOptions,
  EventSearchFilters,
  IEventRepository,
  PriceChangeRecord,
} from '../ports';
import {
  EventEntity,
  EventPerformerEntity,
  EventSortField,
  PaginatedEventsResult,
  PerformerRole,
  PriceHistoryEntry,
} from '../types';

export type { EventQueryOptions, EventSearchFilters };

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
  original_price?: number | null;
  seats_available: number;
  description: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string;
  updated_at: string;
}

interface PerformerRow {
  id: string;
  event_id: string;
  name: string;
  role: PerformerRole;
  display_order: number;
}

interface BookingStatsRow {
  event_id: string;
  confirmed_tickets: number;
  booked_last_24h: number;
}

interface PriceHistoryRow {
  id: string;
  event_id: string;
  old_price: number;
  new_price: number;
  changed_at: string;
  changed_by: string | null;
}

export class EventRepository implements IEventRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly clock: Clock = () => new Date()
  ) {}

  private mapRow(
    row: EventRow,
    performers: EventPerformerEntity[] = [],
    stats: { confirmedTickets: number; bookedLast24h: number } = {
      confirmedTickets: 0,
      bookedLast24h: 0,
    },
    nowDate: Date = this.clock()
  ): EventEntity {
    const rawOriginal = row.original_price ?? null;
    const originalPrice =
      rawOriginal !== null && rawOriginal > row.ticket_price ? rawOriginal : null;
    const discountPercent =
      originalPrice !== null
        ? Math.round(((originalPrice - row.ticket_price) / originalPrice) * 100)
        : null;

    return {
      id: row.id,
      eventCode: row.event_code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      dateTime: row.date_time,
      ticketPrice: row.ticket_price,
      price: row.ticket_price,
      originalPrice,
      discountPercent,
      seatsAvailable: row.seats_available,
      urgency: computeEventUrgency({
        seatsLeft: row.seats_available,
        confirmedTickets: stats.confirmedTickets,
        bookedLast24h: stats.bookedLast24h,
      }),
      startsInLabel: computeStartsInLabel(row.date_time, nowDate),
      description: row.description,
      address: row.address ?? null,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      performers,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private loadBookingStatsMap(
    eventIds: string[],
    nowDate: Date
  ): Map<string, { confirmedTickets: number; bookedLast24h: number }> {
    const map = new Map<string, { confirmedTickets: number; bookedLast24h: number }>();
    if (eventIds.length === 0) return map;

    const nowIso = nowDate.toISOString();
    const minus24hIso = new Date(nowDate.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const placeholders = eventIds.map(() => '?').join(', ');

    const rows = this.db
      .prepare(
        `SELECT
           event_id,
           COALESCE(SUM(CASE WHEN status = 'confirmed' THEN tickets ELSE 0 END), 0) AS confirmed_tickets,
           COALESCE(SUM(CASE WHEN status = 'confirmed' AND booked_at >= ? AND booked_at <= ? THEN tickets ELSE 0 END), 0) AS booked_last_24h
         FROM bookings
         WHERE event_id IN (${placeholders})
         GROUP BY event_id`
      )
      .all(minus24hIso, nowIso, ...eventIds) as BookingStatsRow[];

    for (const row of rows) {
      map.set(row.event_id, {
        confirmedTickets: row.confirmed_tickets,
        bookedLast24h: row.booked_last_24h,
      });
    }

    return map;
  }

  private loadPerformersMap(eventIds: string[]): Map<string, EventPerformerEntity[]> {
    const map = new Map<string, EventPerformerEntity[]>();
    if (eventIds.length === 0) return map;

    const placeholders = eventIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, event_id, name, role, display_order
         FROM event_performers
         WHERE event_id IN (${placeholders})
         ORDER BY display_order ASC, id ASC`
      )
      .all(...eventIds) as PerformerRow[];

    for (const row of rows) {
      const list = map.get(row.event_id) ?? [];
      list.push({
        id: row.id,
        name: row.name,
        role: row.role,
        displayOrder: row.display_order,
      });
      map.set(row.event_id, list);
    }

    return map;
  }

  public findById(id: string): EventEntity | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(id) as EventRow | undefined;
    if (!row) return null;
    const nowDate = this.clock();
    const performersMap = this.loadPerformersMap([row.id]);
    const statsMap = this.loadBookingStatsMap([row.id], nowDate);
    return this.mapRow(
      row,
      performersMap.get(row.id) ?? [],
      statsMap.get(row.id),
      nowDate
    );
  }

  public findByEventCode(eventCode: string): EventEntity | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE event_code = ? COLLATE NOCASE')
      .get(eventCode.trim()) as EventRow | undefined;
    if (!row) return null;
    const nowDate = this.clock();
    const performersMap = this.loadPerformersMap([row.id]);
    const statsMap = this.loadBookingStatsMap([row.id], nowDate);
    return this.mapRow(
      row,
      performersMap.get(row.id) ?? [],
      statsMap.get(row.id),
      nowDate
    );
  }

  public findPriceHistory(eventId: string): PriceHistoryEntry[] {
    const rows = this.db
      .prepare(
        `SELECT id, event_id, old_price, new_price, changed_at, changed_by
         FROM price_history
         WHERE event_id = ?
         ORDER BY changed_at DESC, rowid DESC`
      )
      .all(eventId) as PriceHistoryRow[];

    return rows.map((row) => ({
      id: row.id,
      eventId: row.event_id,
      oldPrice: row.old_price,
      newPrice: row.new_price,
      changedAt: row.changed_at,
      changedBy: row.changed_by,
    }));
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
      conditions.push(
        '(LOWER(name) LIKE LOWER(?) OR EXISTS (SELECT 1 FROM event_performers ep WHERE ep.event_id = events.id AND LOWER(ep.name) LIKE LOWER(?)))'
      );
      params.push(`%${filters.name}%`, `%${filters.name}%`);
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

    const nowDate = this.clock();
    const eventIds = rows.map((r) => r.id);
    const performersMap = this.loadPerformersMap(eventIds);
    const statsMap = this.loadBookingStatsMap(eventIds, nowDate);

    return {
      events: rows.map((row) =>
        this.mapRow(row, performersMap.get(row.id) ?? [], statsMap.get(row.id), nowDate)
      ),
      pagination: {
        page: queryOpts.page,
        limit: queryOpts.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / queryOpts.limit),
      },
    };
  }

  private insertPerformers(eventId: string, performers: EventPerformerEntity[]): void {
    if (performers.length === 0) return;
    const stmt = this.db.prepare(
      `INSERT INTO event_performers (id, event_id, name, role, display_order)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const performer of performers) {
      stmt.run(performer.id, eventId, performer.name, performer.role, performer.displayOrder);
    }
  }

  public create(event: EventEntity): EventEntity {
    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO events (
            id, event_code, name, venue, category, date_time,
            ticket_price, original_price, seats_available, description, address, latitude, longitude,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          event.id,
          event.eventCode,
          event.name,
          event.venue,
          event.category,
          event.dateTime,
          event.ticketPrice,
          event.originalPrice ?? null,
          event.seatsAvailable,
          event.description,
          event.address,
          event.latitude,
          event.longitude,
          event.createdAt,
          event.updatedAt
        );
      this.insertPerformers(event.id, event.performers);
      return event;
    });
    return tx.immediate();
  }

  public update(
    event: EventEntity,
    opts: { replacePerformers?: boolean; priceChange?: PriceChangeRecord } = {
      replacePerformers: true,
    }
  ): EventEntity {
    const shouldReplace = opts.replacePerformers ?? true;
    const tx = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE events
           SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?,
               ticket_price = ?, original_price = ?, seats_available = ?, description = ?,
               address = ?, latitude = ?, longitude = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(
          event.eventCode,
          event.name,
          event.venue,
          event.category,
          event.dateTime,
          event.ticketPrice,
          event.originalPrice ?? null,
          event.seatsAvailable,
          event.description,
          event.address,
          event.latitude,
          event.longitude,
          event.updatedAt,
          event.id
        );

      if (shouldReplace) {
        this.db.prepare('DELETE FROM event_performers WHERE event_id = ?').run(event.id);
        this.insertPerformers(event.id, event.performers);
      }

      if (opts.priceChange) {
        this.db
          .prepare(
            `INSERT INTO price_history (id, event_id, old_price, new_price, changed_at, changed_by)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(
            crypto.randomUUID(),
            event.id,
            opts.priceChange.oldPrice,
            opts.priceChange.newPrice,
            opts.priceChange.changedAt,
            opts.priceChange.changedBy
          );
      }

      return event;
    });
    return tx.immediate();
  }

  public delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
