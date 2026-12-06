#!/usr/bin/env node
// Makes public/preview.png, the picture shown when a link to the site is
// shared: a 1200×630 screenshot of the site's own front page. Run it after
// "npm run build", then build again so the new picture is in dist/.
//   node scripts/preview-image.mjs [--dark]
//
// It writes down what it did in data/preview.json: the picture, its SHA-256,
// and the files of public/ the page had loaded when the picture was taken.
// The data tests read that record: a picture of the page shows what the page
// shows, so when one of those files is shown with permission, the picture's
// own entry in data/sources.json has to carry a permission as well.
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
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
  // What the page loads from the site that is a file of public/: the pictures and fonts it shows.
  const shows = new Set();
  const front = `http://127.0.0.1:${port}${game.site.basePath}`;
  page.on('response', (response) => {
    if (!response.url().startsWith(front) || response.status() !== 200) return;
    const file = `public/${decodeURIComponent(new URL(response.url()).pathname.slice(game.site.basePath.length))}`;
    if (statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile()) shows.add(file);
  });
  await page.goto(front, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const file = `public/${game.site.previewImage ?? 'preview.png'}`;
  await page.screenshot({ path: path.join(root, file) });
  const record = {
    note: 'Written by npm run preview:image: the link-preview picture is a screenshot of the front page. "shows" are the files of public/ the page had loaded when it was taken. Not shipped.',
    file,
    sha256: createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex'),
    shows: [...shows].sort(),
  };
  writeFileSync(path.join(root, 'data/preview.json'), `${JSON.stringify(record, null, 2)}\n`);
  console.log(`wrote ${file} (list it in data/sources.json) and data/preview.json, the record of what it shows`);
} finally {
  await browser.close();
  server.close();
}
