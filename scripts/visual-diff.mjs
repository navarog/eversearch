#!/usr/bin/env node
// Compares two builds of the site view by view and writes an HTML report.
// No baseline pictures are kept in the repository: the "before" is built on
// the spot from a git ref (or taken from a folder that was built earlier).
//
//   npm run visual:diff                    working tree against HEAD
//   npm run visual:diff -- origin/main     working tree against that ref
//   npm run visual:diff -- --base-dir <built folder>   against an existing build
//   options: --out <folder> (default visual-report), --fail-on-diff
//
// The views come from the game's config (the same fixtures the browser tests
// use), at 1280×800 and 390×844, light and dark.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { consentKey, loadCards, loadCore, loadGame, root } from './lib/game.mjs';
import { startServer } from './lib/static-server.mjs';

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const valued = ['--out', '--base-dir'];
const ref = args.find((arg, i) => !arg.startsWith('--') && !valued.includes(args[i - 1])) ?? 'HEAD';
const out = path.resolve(root, option('--out') ?? 'visual-report');
const port = Number(process.env.KIT_PORT) || 4173;

const run = (command, commandArgs, cwd) => {
  const result = spawnSync(command, commandArgs, { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (result.status !== 0) {
    console.error(result.stdout + result.stderr);
    throw new Error(`${command} ${commandArgs.join(' ')} failed in ${cwd}`);
  }
  return result.stdout.trim();
};
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

// ---------------------------------------------------------------- builds

let worktree;
let baseDir = option('--base-dir') ? path.resolve(option('--base-dir')) : undefined;
let baseLabel = baseDir ? path.relative(root, baseDir) || baseDir : ref;
let basePath;

try {
  if (!baseDir) {
    const commit = run('git', ['rev-parse', '--short', ref], root);
    baseLabel = `${ref} (${commit})`;
    worktree = path.join(mkdtempSync(path.join(os.tmpdir(), 'kit-visual-')), 'base');
    console.log(`building ${baseLabel} in a temporary worktree…`);
    run('git', ['worktree', 'add', '--detach', worktree, ref], root);
    // The same lock file means the same node_modules: borrow them.
    const sameLock =
      existsSync(path.join(worktree, 'package-lock.json')) &&
      readFileSync(path.join(worktree, 'package-lock.json'), 'utf8') === readFileSync(path.join(root, 'package-lock.json'), 'utf8');
    if (sameLock) symlinkSync(path.join(root, 'node_modules'), path.join(worktree, 'node_modules'), 'dir');
    else run(npm, ['ci', '--no-audit', '--no-fund'], worktree);
    run(npm, ['run', 'build'], worktree);
    baseDir = path.join(worktree, 'dist');
    basePath = (await import(pathToFileURL(path.join(worktree, 'src/game/config.ts')).href)).game.site.basePath;
  }

  console.log('building the working tree…');
  run(npm, ['run', 'build'], root);
  const game = await loadGame();
  const core = await loadCore();
  basePath ??= game.site.basePath;
  // "No" to visit counting ahead of time, under each name a build may read: this site's, the older build's
  // (its base path may differ), and the one without a base path that the kit used before 0.2.0.
  const consent = [...new Set([await consentKey(game), await consentKey({ site: { basePath } }), 'kit:consent'])];

  // ----------------------------------------------------------------- views

  const { e2e } = game;
  const slug = core.cardSlugs(loadCards()).get(e2e.search.id);
  // The search text under its old name, `q`: every kit reads it, and a build from before 0.5.0 knows no other.
  const views = [
    { name: 'grid', path: '' },
    { name: 'search', path: `?q=${encodeURIComponent(e2e.search.query)}` },
    { name: 'filtered', path: `?${e2e.filter.id}=${e2e.filter.value}` },
    { name: 'empty', path: `?q=${encodeURIComponent(e2e.nonsense)}` },
    { name: 'card', path: `card/${slug}/` },
    { name: 'credits', path: 'credits/' },
  ];
  const sizes = [
    { name: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ];
  const themes = ['light', 'dark'];

  const servers = [
    await startServer({ dir: baseDir, basePath, port }),
    await startServer({ dir: path.join(root, 'dist'), basePath: game.site.basePath, port: port + 1 }),
  ];
  const origins = [`http://127.0.0.1:${port}${basePath}`, `http://127.0.0.1:${port + 1}${game.site.basePath}`];

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const rows = [];
  try {
    const compare = await (await browser.newContext()).newPage();
    for (const size of sizes) {
      for (const theme of themes) {
        const { name: _sizeName, ...device } = size;
        const context = await browser.newContext({ ...device, colorScheme: theme, serviceWorkers: 'block', reducedMotion: 'reduce' });
        // No tool of the kit ever sends an analytics hit.
        await context.route(/google-analytics\.com|googletagmanager\.com|analytics\.google\.com/, (route) => route.abort());
        await context.addInitScript((keys) => keys.forEach((key) => localStorage.setItem(key, 'denied')), consent);
        const page = await context.newPage();
        for (const view of views) {
          const id = `${view.name}-${size.name}-${theme}`;
          const shots = [];
          for (const origin of origins) {
            await page.goto(origin + view.path, { waitUntil: 'networkidle' });
            await page.evaluate(() => document.fonts.ready);
            shots.push(await page.screenshot({ animations: 'disabled' }));
          }
          const result = await compare.evaluate(diffInPage, shots.map((shot) => shot.toString('base64')));
          writeFileSync(path.join(out, `${id}-before.png`), shots[0]);
          writeFileSync(path.join(out, `${id}-after.png`), shots[1]);
          writeFileSync(path.join(out, `${id}-diff.png`), Buffer.from(result.diff, 'base64'));
          rows.push({ id, view: view.name, size: size.name, theme, path: view.path, ...result, diff: undefined });
          console.log(`${result.changed === 0 ? 'same   ' : 'CHANGED'} ${id}${result.changed ? ` (${result.changed} px, ${result.percent}%)` : ''}`);
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
    servers.forEach((server) => server.close());
  }

  // ---------------------------------------------------------------- report

  const changed = rows.filter((row) => row.changed > 0);
  const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const section = (row) => `
<section id="${row.id}" class="${row.changed ? 'changed' : 'same'}">
  <h2>${escape(row.view)} · ${row.size} · ${row.theme} <small>${row.changed ? `${row.changed} px changed (${row.percent}%)` : 'no change'} · <code>${escape(row.path || '/')}</code></small></h2>
  ${row.sizeChanged ? '<p>The two screenshots have different sizes.</p>' : ''}
  <div class="shots">
    <figure><img loading="lazy" src="${row.id}-before.png" alt=""><figcaption>before</figcaption></figure>
    <figure><img loading="lazy" src="${row.id}-after.png" alt=""><figcaption>after</figcaption></figure>
    <figure><img loading="lazy" src="${row.id}-diff.png" alt=""><figcaption>difference</figcaption></figure>
  </div>
</section>`;
  writeFileSync(
    path.join(out, 'index.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual comparison: ${escape(game.site.name)}</title>
<style>
  body { font: 15px/1.4 system-ui, sans-serif; margin: 24px; color: #1c2126; background: #f4f4f1; }
  h1 { font-size: 20px; } h2 { font-size: 16px; margin: 28px 0 8px; } small { font-weight: 400; color: #4d5761; }
  .shots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  figure { margin: 0; } img { width: 100%; border: 1px solid #c4c9cf; background: #fff; }
  figcaption { font-size: 13px; color: #4d5761; }
  .changed h2::before { content: '● '; color: #b3261e; }
  ul { padding-left: 20px; }
</style>
<h1>Visual comparison: ${escape(game.site.name)}</h1>
<p>Before: <code>${escape(baseLabel)}</code>. After: the working tree. ${rows.length} views, <strong>${changed.length} changed</strong>.</p>
${changed.length ? `<ul>${changed.map((row) => `<li><a href="#${row.id}">${row.id}</a>: ${row.changed} px (${row.percent}%)</li>`).join('')}</ul>` : ''}
${[...changed, ...rows.filter((row) => row.changed === 0)].map(section).join('\n')}
</html>
`,
  );
  writeFileSync(path.join(out, 'summary.json'), `${JSON.stringify({ before: baseLabel, views: rows }, null, 2)}\n`);
  console.log(`\n${changed.length} of ${rows.length} views changed. Report: ${path.relative(root, out)}/index.html`);
  if (changed.length > 0 && args.includes('--fail-on-diff')) process.exitCode = 1;
} finally {
  if (worktree) {
    spawnSync('git', ['worktree', 'remove', '--force', worktree], { cwd: root });
    rmSync(path.dirname(worktree), { recursive: true, force: true });
  }
}

/**
 * Runs in a browser page: compares two PNGs pixel by pixel and paints the
 * difference (changed pixels in magenta over a faded copy of the "after").
 */
async function diffInPage([beforeData, afterData]) {
  const load = async (data) => createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const [before, after] = await Promise.all([load(beforeData), load(afterData)]);
  const width = Math.max(before.width, after.width);
  const height = Math.max(before.height, after.height);
  const pixels = (bitmap) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, width, height);
  };
  const a = pixels(before).data;
  const b = pixels(after).data;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    // A small tolerance, so font smoothing noise does not count.
    const differs = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24;
    if (differs) {
      changed++;
      image.data.set([230, 0, 150, 255], i);
    } else {
      const grey = 255 - (255 - (b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11)) * 0.25;
      image.data.set([grey, grey, grey, 255], i);
    }
  }
  context.putImageData(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return {
    changed,
    percent: Number(((changed / (width * height)) * 100).toFixed(2)),
    sizeChanged: before.width !== after.width || before.height !== after.height,
    diff: btoa(binary),
  };
}
