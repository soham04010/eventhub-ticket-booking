import Database from 'better-sqlite3';
import { Express } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createApp } from '../../src/app';
import { createDatabase } from '../../src/db/database';

export interface TestContext {
  app: Express;
  db: Database.Database;
  dbPath: string;
  jwtSecret: string;
  cleanup: () => void;
}

/**
 * Creates an isolated file-backed SQLite database and Express app for integration tests.
 */
export function createTestContext(): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const db = createDatabase(dbPath);
  const jwtSecret = 'test-jwt-secret-key';
  const app = createApp({ db, jwtSecret });

  return {
    app,
    db,
    dbPath,
    jwtSecret,
    cleanup: () => {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}
