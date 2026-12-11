import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { runMigrations } from './migrations';

/**
 * Opens a file-backed SQLite database connection and applies schema migrations.
 * Rejects ':memory:' to enforce persistent database usage.
 */
export function createDatabase(databasePath: string): Database.Database {
  if (!databasePath || databasePath === ':memory:') {
    throw new Error('A persistent file-backed SQLite database path is required.');
  }

  const dir = path.dirname(databasePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');

  initializeSchema(db);
  return db;
}

export function initializeSchema(db: Database.Database): void {
  runMigrations(db);
}
