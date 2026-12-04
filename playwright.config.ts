import { defineConfig } from '@playwright/test';
import { game } from './src/game/config.ts';

// The browser tests run against the production build (npm run build), served
// under the base path the way GitHub Pages serves it.
const port = Number(process.env.KIT_PORT) || 4173;

/**
 * How many browsers run the tests side by side: `KIT_WORKERS`, for a machine that is busy with other
 * work (`KIT_WORKERS=4 npm test`). Left out, Playwright takes half the processors.
 */
function workers(): number | undefined {
  const asked = process.env.KIT_WORKERS;
  if (asked === undefined || asked === '') return undefined;
  if (!/^[1-9]\d*$/.test(asked)) throw new Error(`KIT_WORKERS is "${asked}": a whole number above 0, or leave it out`);
  return Number(asked);
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: workers(),
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // The offline test makes its own context with the service worker on.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `node scripts/serve.mjs dist --port ${port}`,
    url: `http://127.0.0.1:${port}${game.site.basePath}`,
    reuseExistingServer: !process.env.CI,
  },
});
