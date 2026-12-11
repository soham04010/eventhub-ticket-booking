import Database from 'better-sqlite3';
import { Clock } from '../types';

export interface Migration {
  id: string;
  up: (db: Database.Database) => void;
}

const MIGRATIONS: Migration[] = [
  {
    id: '001_initial_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('USER', 'ADMIN')) DEFAULT 'USER',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY,
          event_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
          name TEXT NOT NULL,
          venue TEXT NOT NULL,
          category TEXT NOT NULL,
          date_time TEXT NOT NULL,
          ticket_price REAL NOT NULL CHECK(ticket_price >= 0),
          seats_available INTEGER NOT NULL CHECK(seats_available >= 0),
          description TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          event_id TEXT NOT NULL,
          tickets INTEGER NOT NULL CHECK(tickets >= 1),
          total_price REAL NOT NULL CHECK(total_price >= 0),
          booked_at TEXT NOT NULL,
          status TEXT NOT NULL CHECK(status IN ('confirmed', 'cancelled')) DEFAULT 'confirmed',
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
        );
      `);
    },
  },
  {
    id: '002_search_indexes_and_event_code_normalization',
    up: (db) => {
      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_events_event_code_normalized
          ON events(LOWER(TRIM(event_code)));
        CREATE INDEX IF NOT EXISTS idx_events_name
          ON events(name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_events_venue
          ON events(venue COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_events_category
          ON events(category COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_events_date_time
          ON events(date_time);
        CREATE INDEX IF NOT EXISTS idx_events_ticket_price
          ON events(ticket_price);
        CREATE INDEX IF NOT EXISTS idx_bookings_user_id
          ON bookings(user_id);
        CREATE INDEX IF NOT EXISTS idx_bookings_event_id
          ON bookings(event_id);
      `);
    },
  },
];

/**
 * Runs all pending SQLite schema migrations idempotently inside a transaction.
 */
export function runMigrations(
  db: Database.Database,
  clock: Clock = () => new Date()
): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT id FROM schema_migrations')
    .all() as Array<{ id: string }>;
  const appliedIds = new Set(appliedRows.map((r) => r.id));

  const applyAll = db.transaction(() => {
    const recordMigration = db.prepare(
      'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)'
    );

    for (const migration of MIGRATIONS) {
      if (appliedIds.has(migration.id)) continue;
      migration.up(db);
      recordMigration.run(migration.id, clock().toISOString());
    }
  });

  applyAll.immediate();
}
