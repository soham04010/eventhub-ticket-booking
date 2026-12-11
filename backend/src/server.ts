import { createApp } from './app';
import { getEnvConfig } from './config/env';
import { createDatabase } from './db/database';
import { seedDatabase } from './db/seed';

const config = getEnvConfig();
const db = createDatabase(config.databasePath);
seedDatabase(
  db,
  config.adminEmail && config.adminPassword
    ? {
        name: config.adminName,
        email: config.adminEmail,
        password: config.adminPassword,
      }
    : undefined
);

const app = createApp({
  db,
  jwtSecret: config.jwtSecret,
  corsOrigin: config.corsOrigin,
  authRateLimitWindowMs: config.authRateLimitWindowMs,
  authRateLimitMax: config.authRateLimitMax,
  maxLoginAttempts: config.maxLoginAttempts,
  loginLockoutMs: config.loginLockoutMs,
});

app.listen(config.port, () => {
  console.log(`PassHarbor API listening on http://localhost:${config.port}`);
});
