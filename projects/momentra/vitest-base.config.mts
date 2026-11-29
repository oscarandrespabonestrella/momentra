import { defineConfig } from 'vitest/config';

// Loaded by the Angular unit-test builder (`runnerConfig` in angular.json) on top of its own settings.
export default defineConfig({
  test: {
    // The axe tests and the first test of each heavy spec file (which pays the file's start-up) take
    // 1–4 s on their own and can pass Vitest's default 5 s limit when all files run in parallel, e.g.
    // in the nine back-to-back runs of `npm run test:tz`.
    testTimeout: 15_000,
  },
});
