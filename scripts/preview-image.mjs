#!/usr/bin/env node
// Makes public/preview.png, the picture shown when a link to the site is
// shared: a 1200×630 screenshot of the site's own front page. Run it after
// "npm run build", then build again so the new picture is in dist/.
//   node scripts/preview-image.mjs [--dark]
import path from 'node:path';
import { chromium } from '@playwright/test';
import { consentKey, hasFile, loadGame, root } from './lib/game.mjs';
import { startServer } from './lib/static-server.mjs';

if (!hasFile('dist/index.html')) {
  console.error('dist/ is missing: run "npm run build" first');
  process.exit(1);
}
const game = await loadGame();
const port = Number(process.env.KIT_PORT) || 4173;
const server = await startServer({ dir: path.join(root, 'dist'), basePath: game.site.basePath, port });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    colorScheme: process.argv.includes('--dark') ? 'dark' : 'light',
    serviceWorkers: 'block',
  });
  // No test or tool of the kit ever sends an analytics hit.
  await context.route(/google-analytics\.com|googletagmanager\.com|analytics\.google\.com/, (route) => route.abort());
  await context.addInitScript((key) => localStorage.setItem(key, 'denied'), await consentKey(game));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}${game.site.basePath}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'public', game.site.previewImage ?? 'preview.png') });
  console.log(`wrote public/${game.site.previewImage ?? 'preview.png'} (list it in data/sources.json)`);
} finally {
  await browser.close();
  server.close();
}
