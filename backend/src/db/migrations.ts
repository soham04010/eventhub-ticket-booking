import Database from 'better-sqlite3';
import { Clock } from '../types';
import { generateTicketCode } from '../utils/ticketCode';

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
  {
    id: '003_event_details_performers_and_location',
    up: (db) => {
      const cols = db.prepare('PRAGMA table_info(events)').all() as Array<{ name: string }>;
      const existingCols = new Set(cols.map((c) => c.name));

      if (!existingCols.has('address')) {
        db.exec('ALTER TABLE events ADD COLUMN address TEXT');
      }
      if (!existingCols.has('latitude')) {
        db.exec(
          'ALTER TABLE events ADD COLUMN latitude REAL CHECK(latitude IS NULL OR (latitude >= -90 AND latitude <= 90))'
        );
      }
      if (!existingCols.has('longitude')) {
        db.exec(
          'ALTER TABLE events ADD COLUMN longitude REAL CHECK(longitude IS NULL OR (longitude >= -180 AND longitude <= 180))'
        );
      }

      db.exec(`
        CREATE TABLE IF NOT EXISTS event_performers (
          id TEXT PRIMARY KEY,
          event_id TEXT NOT NULL,
          name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
          role TEXT NOT NULL CHECK(role IN ('speaker', 'band', 'artist', 'performer', 'host', 'guest')),
          display_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_event_performers_event_order
          ON event_performers(event_id, display_order);
        CREATE INDEX IF NOT EXISTS idx_event_performers_name
          ON event_performers(name COLLATE NOCASE);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_event_performers_unique
          ON event_performers(event_id, LOWER(TRIM(name)), role);

        CREATE TRIGGER IF NOT EXISTS trg_events_coords_pair_insert
        BEFORE INSERT ON events
        WHEN (NEW.latitude IS NULL) != (NEW.longitude IS NULL)
        BEGIN
          SELECT RAISE(ABORT, 'CHECK constraint failed: latitude and longitude must be both provided or both null');
        END;

        CREATE TRIGGER IF NOT EXISTS trg_events_coords_pair_update
        BEFORE UPDATE ON events
        WHEN (NEW.latitude IS NULL) != (NEW.longitude IS NULL)
        BEGIN
          SELECT RAISE(ABORT, 'CHECK constraint failed: latitude and longitude must be both provided or both null');
        END;
      `);
    },
  },
  {
    id: '004_pricing_and_price_history',
    up: (db) => {
      const cols = db.prepare('PRAGMA table_info(events)').all() as Array<{ name: string }>;
      const existingCols = new Set(cols.map((c) => c.name));

      if (!existingCols.has('original_price')) {
        db.exec(
          'ALTER TABLE events ADD COLUMN original_price REAL CHECK(original_price IS NULL OR original_price >= 0)'
        );
      }

      db.exec(`
        CREATE TABLE IF NOT EXISTS price_history (
          id TEXT PRIMARY KEY,
          event_id TEXT NOT NULL,
          old_price REAL NOT NULL CHECK(old_price >= 0),
          new_price REAL NOT NULL CHECK(new_price >= 0),
          changed_at TEXT NOT NULL,
          changed_by TEXT,
          FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_price_history_event_changed
          ON price_history(event_id, changed_at DESC);

        CREATE INDEX IF NOT EXISTS idx_bookings_event_status_booked
          ON bookings(event_id, status, booked_at);

        CREATE TRIGGER IF NOT EXISTS trg_events_original_price_insert
        BEFORE INSERT ON events
        WHEN NEW.original_price IS NOT NULL AND NEW.original_price <= NEW.ticket_price
        BEGIN
          SELECT RAISE(ABORT, 'CHECK constraint failed: original_price must be strictly greater than ticket_price');
        END;

        CREATE TRIGGER IF NOT EXISTS trg_events_original_price_update
        BEFORE UPDATE ON events
        WHEN NEW.original_price IS NOT NULL AND NEW.original_price <= NEW.ticket_price
        BEGIN
          SELECT RAISE(ABORT, 'CHECK constraint failed: original_price must be strictly greater than ticket_price');
        END;
      `);
    },
  },
  {
    id: '005_booking_ticket_code_and_check_in',
    up: (db) => {
      const cols = db.prepare('PRAGMA table_info(bookings)').all() as Array<{ name: string }>;
      const existingCols = new Set(cols.map((c) => c.name));

      if (!existingCols.has('ticket_code')) {
        db.exec('ALTER TABLE bookings ADD COLUMN ticket_code TEXT');
      }
      if (!existingCols.has('checked_in_at')) {
        db.exec('ALTER TABLE bookings ADD COLUMN checked_in_at TEXT');
      }

      const existingCodeRows = db
        .prepare('SELECT ticket_code FROM bookings WHERE ticket_code IS NOT NULL')
        .all() as Array<{ ticket_code: string }>;
      const usedCodes = new Set(
        existingCodeRows.map((r) => r.ticket_code.trim().toUpperCase())
      );

      const rowsToBackfill = db
        .prepare(
          "SELECT id FROM bookings WHERE ticket_code IS NULL OR TRIM(ticket_code) = ''"
        )
        .all() as Array<{ id: string }>;

      const updateStmt = db.prepare('UPDATE bookings SET ticket_code = ? WHERE id = ?');
      for (const row of rowsToBackfill) {
        let candidate = generateTicketCode();
        while (usedCodes.has(candidate)) {
          candidate = generateTicketCode();
        }
        usedCodes.add(candidate);
        updateStmt.run(candidate, row.id);
      }

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_ticket_code
          ON bookings(ticket_code COLLATE NOCASE);

        CREATE TRIGGER IF NOT EXISTS trg_bookings_ticket_code_required
        BEFORE INSERT ON bookings
        WHEN NEW.ticket_code IS NULL OR TRIM(NEW.ticket_code) = ''
        BEGIN
          SELECT RAISE(ABORT, 'ticket_code is required for new bookings');
        END;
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
