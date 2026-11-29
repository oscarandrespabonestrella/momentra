import { defineConfig, devices } from '@playwright/test';

/**
 * Real-browser smoke tests (`npm run e2e`) against the docs app: real key and pointer events, focus,
 * popups, the bottom sheet on emulated phones, and axe with colour contrast. The unit tests run in
 * jsdom, which has no layout, no real focus rules and no colours.
 */
const PORT = 4310;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    locale: 'en-US',
    timezoneId: 'Europe/Madrid',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /touch\.spec/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /touch\.spec/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /touch\.spec/ },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] }, testMatch: /touch\.spec/ },
    { name: 'phone-webkit', use: { ...devices['iPhone 14'] }, testMatch: /touch\.spec/ },
  ],
  webServer: {
    command: `npx ng serve docs --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
  },
});
