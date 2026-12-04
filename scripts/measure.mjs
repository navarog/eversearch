#!/usr/bin/env node
// Measures the built site (dist/) the way a phone meets it, in headless
// Chromium at 390×844:
//
//   1. what is sent: bytes of the script and the styles, requests on first load
//   2. time to the first cards on a slow connection and a slow processor
//   3. the grid: how many cards are in the page, how smooth scrolling is, how
//      long a keystroke and a filter take
//
//   npm run build && npm run measure
//   options: --dir <built folder> (default dist), --runs <n> (default 5), --json <file>
//
// "Slow" is the profile Lighthouse applies for a mid-range phone on slow 4G:
// every request waits 562.5 ms, 1,475 kbit/s down, 675 kbit/s up, and the
// processor is held four times slower than the machine that runs this.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { consentKey, loadGame, root } from './lib/game.mjs';
import { BUSY_MACHINE_MS, longestWait, waitSnapshot } from './lib/processor-wait.mjs';
import { startServer } from './lib/static-server.mjs';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const dir = path.resolve(root, option('--dir') ?? 'dist');
const runs = Number(option('--runs')) || 5;
const port = Number(process.env.KIT_PORT) || 4173;

if (!existsSync(path.join(dir, 'index.html'))) {
  console.error(`${dir} has no index.html: run "npm run build" first.`);
  process.exit(1);
}

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SLOW_NETWORK = { offline: false, latency: 562.5, downloadThroughput: (1474.56 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 };
const SLOW_CPU = 4;
const ANALYTICS = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/;

const game = await loadGame();
const consent = await consentKey(game);
const base = game.site.basePath;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const percentile = (list, p) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))];
const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
const ms = (value) => `${Math.round(value)} ms`;

// ------------------------------------------------------------ 1. the files

function fileSizes() {
  const app = path.join(dir, 'app');
  const files = readdirSync(app).map((name) => {
    const body = readFileSync(path.join(app, name));
    return { name, bytes: body.length, gzip: gzipSync(body, { level: 9 }).length };
  });
  const total = (extension) => {
    const chosen = files.filter((file) => file.name.endsWith(extension));
    return { files: chosen.length, bytes: chosen.reduce((sum, file) => sum + file.bytes, 0), gzip: chosen.reduce((sum, file) => sum + file.gzip, 0) };
  };
  const html = readFileSync(path.join(dir, 'index.html'));
  const worker = existsSync(path.join(dir, 'sw.js')) ? readFileSync(path.join(dir, 'sw.js'), 'utf8') : '';
  const saved = /const PRECACHE = (\[.*?\]);/s.exec(worker);
  return {
    js: total('.js'),
    css: total('.css'),
    html: { bytes: html.length, gzip: gzipSync(html, { level: 9 }).length },
    savedForOffline: saved ? JSON.parse(saved[1]).length : 0,
  };
}

// ------------------------------------------------------------ the browser

const server = await startServer({ dir, basePath: base, port });
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch();

async function openPage({ slowNetwork = false, slowCpu = false } = {}) {
  // A new context each time: nothing cached, as on a first visit.
  const context = await browser.newContext({ ...PHONE, serviceWorkers: 'block' });
  // No tool of the kit ever sends an analytics hit.
  await context.route(ANALYTICS, (route) => route.abort());
  await context.addInitScript((key) => localStorage.setItem(key, 'denied'), consent);
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send('Network.enable');
  if (slowNetwork) await client.send('Network.emulateNetworkConditions', SLOW_NETWORK);
  if (slowCpu) await client.send('Emulation.setCPUThrottlingRate', { rate: SLOW_CPU });
  return { context, page, client };
}

/** Runs before the page's own scripts: notes when the first card is in the page and when it was painted. */
function watchFirstCards() {
  const marks = { inPage: null, painted: null, largest: null };
  window.kitMarks = marks;
  const observer = new MutationObserver(() => {
    if (!document.querySelector('.kit-grid__item')) return;
    observer.disconnect();
    marks.inPage = performance.now();
    requestAnimationFrame(() => requestAnimationFrame(() => (marks.painted = performance.now())));
  });
  observer.observe(document, { childList: true, subtree: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) marks.largest = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
}

// ------------------------------------------------------- 2. the first load

async function firstLoad() {
  const { context, page, client } = await openPage();
  const requests = new Map();
  client.on('Network.responseReceived', ({ requestId, response, type }) => requests.set(requestId, { url: response.url, type, status: response.status, bytes: 0 }));
  client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const request = requests.get(requestId);
    if (request) request.bytes = encodedDataLength;
  });
  await page.goto(origin + base, { waitUntil: 'networkidle' });
  await page.locator('.kit-grid__item').first().waitFor();
  await page.waitForTimeout(500);
  const list = [...requests.values()];
  await context.close();
  const byType = {};
  for (const request of list) byType[request.type] = (byType[request.type] ?? 0) + 1;
  return {
    requests: list.length,
    byType,
    bytes: list.reduce((sum, request) => sum + request.bytes, 0),
    otherHosts: list.filter((request) => new URL(request.url).origin !== origin).length,
    failed: list.filter((request) => request.status >= 400).length,
  };
}

async function slowStart() {
  const samples = [];
  for (let run = 0; run < runs; run++) {
    const { context, page } = await openPage({ slowNetwork: true, slowCpu: true });
    await page.addInitScript(watchFirstCards);
    await page.goto(origin + base, { waitUntil: 'load', timeout: 120_000 });
    await page.waitForFunction(() => window.kitMarks.painted !== null, null, { timeout: 120_000 });
    await page.waitForTimeout(1500);
    samples.push(
      await page.evaluate(() => ({
        firstPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        cardsInPage: window.kitMarks.inPage,
        cardsPainted: window.kitMarks.painted,
        largestPaint: window.kitMarks.largest,
      })),
    );
    await context.close();
  }
  const summary = {};
  for (const key of Object.keys(samples[0])) {
    const values = samples.map((sample) => sample[key]).filter((value) => value !== null);
    summary[key] = values.length ? { median: median(values), low: Math.min(...values), high: Math.max(...values) } : null;
  }
  return summary;
}

// ------------------------------------------------------------ 3. the grid

/** Runs in the page: notes every frame while the page scrolls. */
function recordFrames() {
  const frames = [];
  let last = performance.now();
  let recording = true;
  const list = document.querySelector('.kit-grid');
  const tick = (now) => {
    const bottom = list.getBoundingClientRect().bottom;
    // Is there a card in the middle and in the lower part of the screen? (Not asked past the end of the list.)
    const hit = [0.5, 0.62, 0.75].some((part) => document.elementFromPoint(innerWidth / 2, innerHeight * part)?.closest('.kit-grid__item'));
    frames.push({ time: now - last, cards: list.getElementsByClassName('kit-grid__item').length, empty: !hit && bottom > innerHeight });
    last = now;
    if (recording) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.kitFrames = () => {
    recording = false;
    return frames.slice(1);
  };
}

function watchInteractions() {
  window.kitEvents = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.interactionId) window.kitEvents.push({ name: entry.name, duration: entry.duration, id: entry.interactionId });
    }
  }).observe({ type: 'event', durationThreshold: 16, buffered: true });
}

async function grid() {
  const { context, page, client } = await openPage({ slowCpu: true });
  await page.addInitScript(watchInteractions);
  await page.goto(origin + base, { waitUntil: 'networkidle' });
  await page.locator('.kit-grid__item').first().waitFor();

  const counts = await page.evaluate(() => ({
    cards: Number(document.querySelector('[data-result-count]').getAttribute('data-result-count')),
    cardsInPage: document.getElementsByClassName('kit-grid__item').length,
    elements: document.getElementsByTagName('*').length,
    pageHeight: document.documentElement.scrollHeight,
  }));

  const scrolls = {};
  for (const [name, speed, seconds] of [
    ['steady', 3000, 8],
    ['fast', 12000, 5],
  ]) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    const room = (await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)) - 50;
    const distance = Math.min(room, speed * seconds);
    if (distance < 1000) continue; // nothing to scroll through
    await page.evaluate(recordFrames);
    const waitBefore = waitSnapshot();
    // A wheel gesture: headless Chromium does not scroll on a synthetic touch
    // swipe (the page stays where it is), so that would measure nothing.
    await client.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -distance, speed, gestureSourceType: 'mouse' });
    // Was the machine free meanwhile? If the browser had to wait for a processor, a late frame is not the page's.
    const waited = longestWait(waitBefore, waitSnapshot());
    const frames = await page.evaluate(() => window.kitFrames());
    const scrolled = await page.evaluate(() => scrollY);
    if (scrolled < distance / 2) throw new Error(`the page scrolled ${scrolled} px of ${distance}: the scroll numbers would mean nothing`);
    const times = frames.map((frame) => frame.time);
    const elapsed = times.reduce((sum, time) => sum + time, 0) / 1000;
    scrolls[name] = {
      // What really happened, not what was asked for.
      speed: Math.round(scrolled / elapsed),
      distance: Math.round(scrolled),
      frames: frames.length,
      median: median(times),
      p95: percentile(times, 0.95),
      worst: Math.max(...times),
      over50ms: times.filter((time) => time > 50).length,
      emptyFrames: frames.filter((frame) => frame.empty).length,
      mostCardsInPage: Math.max(...frames.map((frame) => frame.cards)),
      // The longest that a thread on the way of a frame waited for a processor, in ms (null where it cannot be read).
      waitedForProcessor: waited === null ? null : Math.round(waited),
    };
  }

  // A search typed letter by letter, then one filter.
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('#kit-search').tap();
  // The tap into the box is no keystroke: let its own timing arrive, then start from nothing.
  await page.waitForTimeout(400);
  await page.evaluate(() => (window.kitEvents.length = 0));
  await page.keyboard.type(game.e2e.search.query, { delay: 150 });
  await page.waitForTimeout(800);
  const typing = await page.evaluate(() => window.kitEvents.splice(0));
  await page.locator('#kit-search').fill('');
  await page.waitForTimeout(500);
  const panel = page.locator('#kit-filters');
  if (!(await panel.isVisible())) await page.locator('[aria-controls="kit-filters"]').tap();
  await page.waitForTimeout(500);
  await page.evaluate(() => (window.kitEvents.length = 0));
  await page.locator(`[data-filter="${game.e2e.filter.id}"] [data-value="${game.e2e.filter.value}"]`).tap();
  await page.waitForTimeout(800);
  const filtering = await page.evaluate(() => window.kitEvents.splice(0));
  await context.close();

  // One interaction is several events (keydown, input, keyup): its time is the longest of them.
  const perInteraction = (events) => {
    const longest = new Map();
    for (const event of events) longest.set(event.id, Math.max(longest.get(event.id) ?? 0, event.duration));
    return [...longest.values()];
  };
  const keys = perInteraction(typing);
  const taps = perInteraction(filtering);
  return {
    ...counts,
    scrolls,
    // Interactions under 16 ms are not reported by the browser at all.
    typing: { keys: game.e2e.search.query.length, slow: keys.length, worst: keys.length ? Math.max(...keys) : 0 },
    filter: { worst: taps.length ? Math.max(...taps) : 0 },
  };
}

// ---------------------------------------------------------------- report

let result;
try {
  result = { site: game.site.name, files: fileSizes(), firstLoad: await firstLoad(), slowStart: await slowStart(), grid: await grid() };
} finally {
  await browser.close();
  server.close();
}

const { files, firstLoad: load, slowStart: slow, grid: gridResult } = result;
const span = (value) => (value ? `${ms(value.median)} (${ms(value.low)} to ${ms(value.high)})` : 'not reported by the browser');
const lines = [
  `${game.site.name}: ${gridResult.cards} cards, headless Chromium ${browser.version()}, 390×844.`,
  '',
  '| What is sent | |',
  '|---|---:|',
  `| script (${files.js.files} file${files.js.files === 1 ? '' : 's'}) | ${kB(files.js.bytes)}, ${kB(files.js.gzip)} gzipped |`,
  `| styles (${files.css.files} file${files.css.files === 1 ? '' : 's'}) | ${kB(files.css.bytes)}, ${kB(files.css.gzip)} gzipped |`,
  `| front page HTML | ${kB(files.html.bytes)}, ${kB(files.html.gzip)} gzipped |`,
  `| requests on first load | ${load.requests} (${Object.entries(load.byType).map(([type, count]) => `${count} ${type.toLowerCase()}`).join(', ')}) |`,
  `| bytes over the wire on first load | ${kB(load.bytes)} |`,
  `| requests to other hosts | ${load.otherHosts} |`,
  `| files saved for offline use afterwards | ${files.savedForOffline} |`,
  '',
  `| Slow phone, slow 4G, first visit (median of ${runs}, lowest to highest) | |`,
  '|---|---:|',
  `| first text on screen | ${span(slow.firstPaint)} |`,
  `| first cards in the page | ${span(slow.cardsInPage)} |`,
  `| first cards painted | ${span(slow.cardsPainted)} |`,
  `| largest paint | ${span(slow.largestPaint)} |`,
  '',
  '| The grid, processor four times slower | |',
  '|---|---:|',
  `| cards in the list | ${gridResult.cards} |`,
  `| cards in the page at the top | ${gridResult.cardsInPage} |`,
  `| elements in the page | ${gridResult.elements} |`,
  `| height of the page | ${gridResult.pageHeight} px |`,
];
for (const [name, scroll] of Object.entries(gridResult.scrolls)) {
  lines.push(
    `| ${name} scroll, ${scroll.distance} px at ${scroll.speed} px/s | ${scroll.frames} frames: median ${scroll.median.toFixed(1)} ms, 95% under ${scroll.p95.toFixed(1)} ms, worst ${scroll.worst.toFixed(1)} ms |`,
    `| … frames over 50 ms / frames with no card on screen / most cards in the page | ${scroll.over50ms} / ${scroll.emptyFrames} / ${scroll.mostCardsInPage} |`,
    `| … the longest the browser's frame threads waited for a processor meanwhile | ${scroll.waitedForProcessor === null ? 'not read on this system' : ms(scroll.waitedForProcessor)} |`,
  );
}
lines.push(
  `| typing "${game.e2e.search.query}" (${gridResult.typing.keys} keys): keys slower than 16 ms / the slowest | ${gridResult.typing.slow} / ${gridResult.typing.worst ? ms(gridResult.typing.worst) : 'under 16 ms'} |`,
  `| one filter tapped | ${gridResult.filter.worst ? ms(gridResult.filter.worst) : 'under 16 ms'} |`,
);
const busy = Object.entries(gridResult.scrolls).filter(([, scroll]) => (scroll.waitedForProcessor ?? 0) > BUSY_MACHINE_MS);
if (busy.length > 0) {
  lines.push(
    '',
    `The machine was busy during the ${busy.map(([name]) => name).join(' and the ')} scroll: a thread that frames pass through waited more than ${BUSY_MACHINE_MS} ms`,
    'for a processor, so a late frame there may be the machine\'s and not the page\'s. Measure again when it is free.',
  );
}
console.log(lines.join('\n'));
if (option('--json')) writeFileSync(path.resolve(option('--json')), `${JSON.stringify(result, null, 2)}\n`);
