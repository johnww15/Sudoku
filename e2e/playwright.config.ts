import { defineConfig, devices } from '@playwright/test';
import { PORT } from './support/site';

const phone = { ...devices['Pixel 7'] };

export default defineConfig({
  forbidOnly: !!process.env.CI,
  // A test that only passes on a second try is broken, so there are no second tries.
  retries: 0,
  // Set aside with a ticket number in the title, never deleted or retried. See the README.
  grepInvert: /@quarantine/,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile', testDir: './journeys', use: phone },
    {
      name: 'desktop',
      testDir: './journeys',
      testMatch: 'guest-play.spec.ts',
      use: devices['Desktop Chrome'],
    },
    { name: 'budgets', testDir: './budgets', use: phone },
  ],
  webServer: {
    command: 'node --import tsx support/server.ts',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
