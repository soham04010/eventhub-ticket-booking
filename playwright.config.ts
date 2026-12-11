import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:5179',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx --prefix backend tsx e2e/server-runner.ts',
      url: 'http://localhost:4099/api/health',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'npm --prefix frontend run dev -- --port 5179 --strictPort',
      url: 'http://localhost:5179',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_URL: 'http://localhost:4099',
      },
    },
  ],
});
