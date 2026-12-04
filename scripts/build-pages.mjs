#!/usr/bin/env node
// Runs after `vite build`. From dist/index.html it writes what a static host
// needs: a real page for every card (own title, description and link-preview
// tags), the credits page, 404.html, sitemap.xml, robots.txt and the service
// worker. It refuses to build from data that breaks the contract.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hasFile, loadCards, loadCore, loadGame, readJson, root } from './lib/game.mjs';

const dist = path.join(root, process.argv[2] ?? 'dist');
const game = await loadGame();
const core = await loadCore();
const cards = loadCards();

const problems = [...core.checkGame(game), ...core.checkCards(game, cards)];
if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nbuild stopped: ${problems.length} problem${problems.length === 1 ? '' : 's'} in the game's config or data`);
  process.exit(1);
}

// What the site shows with permission and is not open: every page says that there is such a file, so
// a record that does not say who allowed it and where that is written down stops the build.
const sources = readJson('data/sources.json').assets;
const permitted = core.permittedAssets(sources);
const unsound = core.checkSources(permitted, hasFile);
if (unsound.length > 0) {
  console.error(unsound.join('\n'));
  console.error(`\nbuild stopped: ${unsound.length} problem${unsound.length === 1 ? '' : 's'} with files shown with permission (data/sources.json)`);
  process.exit(1);
}

const shell = readFileSync(path.join(dist, 'index.html'), 'utf8');
const page = (meta, body) => {
  const withHead = core.fillBlock(shell, core.HEAD_START, core.HEAD_END, core.headHtml(game, meta));
  return core.fillBlock(withHead, core.BODY_START, core.BODY_END, body);
};
const write = (relative, content) => {
  const file = path.join(dist, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};

// A page per card.
const slugs = core.cardSlugs(cards);
const paths = ['', 'credits/'];
for (const card of cards) {
  const slug = slugs.get(card.id);
  const meta = core.cardMeta(game, card, slug);
  write(`card/${slug}/index.html`, page(meta, core.cardBody(game, card, permitted.length)));
  paths.push(meta.path);
}

// Credits, the 404 page, the sitemap and robots.txt.
write(
  'credits/index.html',
  page(
    core.creditsMeta(game),
    core.creditsBody(
      game,
      sources.map((entry) => ({ title: entry.title, author: entry.author, licence: entry.licence, permission: entry.permission, credit: entry.credit })),
    ),
  ),
);
write('404.html', page(core.notFoundMeta(game), core.homeBody(game, permitted.length)));
write('sitemap.xml', core.sitemapXml(game, paths));
write('robots.txt', core.robotsTxt(game));

// The service worker, or its retirement notice.
const base = game.site.basePath;
let offline = 'offline off';
if (game.offline) {
  const list = (folder) => {
    try {
      return readdirSync(path.join(dist, folder)).map((name) => `${folder}/${name}`);
    } catch {
      return [];
    }
  };
  // Pictures are saved ahead only while they are few (see picturesSavedAhead).
  const pictures = list('art').map((file) => ({ file, bytes: statSync(path.join(dist, file)).size }));
  const ahead = core.picturesSavedAhead(pictures);
  const megabytes = (pictures.reduce((sum, picture) => sum + picture.bytes, 0) / 1e6).toFixed(1);
  if (pictures.length === 0) offline = 'offline on';
  else if (ahead.length > 0) offline = 'offline on, pictures included';
  else offline = `offline on; the ${pictures.length} pictures (${megabytes} MB) are saved as they are shown`;
  const precache = ['', ...list('app'), ...list('icons'), ...(game.site.preloadFonts ?? []), 'favicon.svg', ...ahead];
  // The version changes whenever any shipped file does.
  const hash = createHash('sha256');
  const walk = (folder) => {
    for (const name of readdirSync(folder).sort()) {
      const file = path.join(folder, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (name !== 'sw.js') hash.update(path.relative(dist, file)).update(readFileSync(file));
    }
  };
  walk(dist);
  const template = readFileSync(path.join(root, 'scripts/lib/sw-template.js'), 'utf8');
  write(
    'sw.js',
    template
      .replace("'__BASE__'", JSON.stringify(base))
      .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 16)))
      .replace('__PRECACHE__', JSON.stringify(precache)),
  );
} else {
  write('sw.js', readFileSync(path.join(root, 'scripts/lib/sw-retire.js'), 'utf8').replace('__BASE__', base));
}

console.log(
  `pages: ${cards.length} cards, credits, 404.html, sitemap.xml (${paths.length} addresses), robots.txt, sw.js (${offline})`,
);
if (permitted.length > 0) {
  console.log(
    `\nshown with permission, not open: ${permitted.length} file${permitted.length === 1 ? '' : 's'}. ` +
      'The credits page lists them under their own heading, and the notice of every page says that they are there.\n' +
      permitted.map((entry) => `  ${core.permissionLine(entry)}`).join('\n'),
  );
}
const robotsNote = core.robotsNote(game);
if (robotsNote) console.log(`\n${robotsNote}`);
