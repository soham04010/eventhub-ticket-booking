import Database from 'better-sqlite3';
import { EventEntity } from '../types';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
  nowIso: string;
}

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

export class EventRepository {
  constructor(private readonly db: Database.Database) {}

  public mapRow(row: EventRow): EventEntity {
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

  public findAll(opts: { includePast: boolean; nowIso: string }): EventEntity[] {
    const query = opts.includePast
      ? 'SELECT * FROM events ORDER BY date_time ASC'
      : 'SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC';
    const rows = opts.includePast
      ? (this.db.prepare(query).all() as EventRow[])
      : (this.db.prepare(query).all(opts.nowIso) as EventRow[]);
    return rows.map((row) => this.mapRow(row));
  }

  public search(filters: EventSearchFilters): EventEntity[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(filters.nowIso);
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
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category);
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
    const rows = this.db
      .prepare(`SELECT * FROM events ${whereClause} ORDER BY date_time ASC`)
      .all(...params) as EventRow[];

    return rows.map((row) => this.mapRow(row));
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
