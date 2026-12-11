import crypto from 'crypto';
import fs from 'fs';
import { createRequire } from 'module';
import os from 'os';
import path from 'path';
import { createApp } from '../backend/src/app';
import { createDatabase } from '../backend/src/db/database';

const backendRequire = createRequire(
  path.resolve(__dirname, '..', 'backend', 'package.json')
);
const bcrypt = backendRequire('bcryptjs') as typeof import('bcryptjs');

const PORT = Number(process.env.E2E_BACKEND_PORT) || 4099;
const FRONTEND_URL = process.env.E2E_FRONTEND_URL || 'http://localhost:5179';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventpulse-e2e-'));
const dbPath = path.join(tmpDir, 'e2e.db');
const db = createDatabase(dbPath);

// Seed a single Admin account so the E2E suite can test admin event creation against an otherwise empty DB
db.prepare(
  `INSERT INTO users (id, name, email, password_hash, role, created_at)
   VALUES (?, ?, ?, ?, ?, ?)`
).run(
  crypto.randomUUID(),
  'E2E Admin',
  'admin@e2e.local',
  bcrypt.hashSync('Admin123!', 6),
  'ADMIN',
  new Date().toISOString()
);

const app = createApp({
  db,
  jwtSecret: 'e2e-test-jwt-secret',
  corsOrigin: FRONTEND_URL,
  authRateLimitMax: 500,
});

const server = app.listen(PORT, () => {
  console.log(`E2E backend listening on http://localhost:${PORT} (DB: ${dbPath})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
