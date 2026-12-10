#!/usr/bin/env node
// Runs after `vite build`. From dist/index.html it writes what a static host
// needs: a real page for every card (own title, description and link-preview
// tags), the credits page, 404.html, sitemap.xml, robots.txt and the service
// worker. It refuses to build from data that breaks the contract.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hasFile, kitFiles, loadCards, loadCore, loadGame, readJson, root, textOf } from './lib/game.mjs';

const dist = path.join(root, process.argv[2] ?? 'dist');
const game = await loadGame();
const core = await loadCore();
const cards = loadCards();

const problems = [...core.checkGame(game), ...core.checkCards(game, cards)];
// The list of what the count is told of use names cards too: read once the cards are sound.
if (problems.length === 0) problems.push(...core.checkUses(game, cards));
if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nbuild stopped: ${problems.length} problem${problems.length === 1 ? '' : 's'} in the game's config or data`);
  process.exit(1);
}

// What the site shows with permission and is not open: every page says that there is such a file, so
// a record that does not say who allowed it and where that is written down stops the build. So does a
// picture that a model made, in a site that has no ruling of its owner on record for such pictures.
const record = readJson('data/sources.json');
const sources = record.assets;
const { ruling, problems: unruled } = core.readRuling(record.modelPictures, textOf, kitFiles());
const byModel = core.modelAssets(sources);
const permitted = core.permittedAssets(sources).filter((entry) => !core.madeByModel(entry));
// The files the site shows on a ground of its own: nobody licensed them and nobody permitted it. The
// switch of src/game/build.ts decides whether they are shown, and with it off nothing of them is built.
const onGround = core.groundAssets(sources);
const groundOn = core.groundShown(game);
const listed = groundOn ? sources : sources.filter((entry) => !core.onGround(entry));
// Every entry with a permission, every entry at the door for pictures made by a model and every entry
// with a ground: also one whose field holds no record, or that names an open licence, which is in none
// of the lists above. And what a site with a file on a ground owes besides the entry.
const unsound = [...unruled, ...core.checkSources(core.entriesToCheck(sources), hasFile, ruling), ...core.groundDues(sources, game)];
if (unsound.length > 0) {
  console.error(unsound.join('\n'));
  // A site that names no ruling, no picture made by a model and no ground is told what it always was.
  const what =
    (sources.some(core.atTheDoor) || record.modelPictures !== undefined ? 'files shown with permission or made by a model' : 'files shown with permission') +
    (sources.some((entry) => entry.ground !== undefined) ? ' or on a ground' : '');
  console.error(`\nbuild stopped: ${unsound.length} problem${unsound.length === 1 ? '' : 's'} with ${what} (data/sources.json)`);
  process.exit(1);
}
// Switched off, the files are taken out of what is shipped, before anything is made from the folder.
if (!groundOn) {
  for (const entry of onGround) rmSync(path.join(dist, entry.file.replace(/^public\//, '')), { force: true });
  // A folder that held nothing else goes with them.
  const art = path.join(dist, 'art');
  if (onGround.length > 0 && existsSync(art) && readdirSync(art).length === 0) rmSync(art, { recursive: true });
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
  write(`card/${slug}/index.html`, page(meta, core.cardBody(game, card, permitted.length, byModel.length)));
  paths.push(meta.path);
}

// Credits, the 404 page, the sitemap and robots.txt.
write(
  'credits/index.html',
  page(
    core.creditsMeta(game),
    core.creditsBody(
      game,
      listed.map((entry) => ({ title: entry.title, author: entry.author, licence: entry.licence, permission: entry.permission, madeByModel: entry.madeByModel, ground: entry.ground, credit: entry.credit })),
    ),
  ),
);
write('404.html', page(core.notFoundMeta(game), core.homeBody(game, permitted.length, byModel.length)));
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
  const icon = core.siteIcon(game);
  const precache = core.savedOnFirstVisit(['', ...list('app')], list('icons'), game.site.preloadFonts ?? [], icon ? [icon] : [], ahead);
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
if (byModel.length > 0) {
  console.log(
    `\nmade by a model: ${byModel.length} picture${byModel.length === 1 ? '' : 's'}, shown on ${core.rulingLine(ruling)}. ` +
      'The credits page lists them under their own heading, and the notice of every page says that they are there.\n' +
      byModel.map((entry) => `  ${core.modelLine(entry)}`).join('\n'),
  );
}
if (onGround.length > 0) {
  const files = `${onGround.length} file${onGround.length === 1 ? '' : 's'}`;
  console.log(
    (groundOn
      ? `\non a ground, with neither a licence nor a permission: ${files}. The credits page lists them under their own heading, in the site's words. ` +
        '"ground: { show: false }" in src/game/build.ts takes them off the site.\n'
      : `\non a ground, switched off ("ground: { show: false }" in src/game/build.ts): ${files}. None of them is shipped, no page asks for one and the credits page lists none.\n`) +
      onGround.map((entry) => `  ${core.groundLine(entry)}`).join('\n'),
  );
}
if (core.listsUses(game)) {
  // A site that hands the count a list of what is used: how many names its pages can send.
  const names = core.everyName(core.usesOf(game, cards));
  console.log(
    `\nwhat is used is counted by name (count.uses): ${names.length} names can be sent to the site's own count address, each once for a page load. ` +
      '"npm run count:names" lists them.',
  );
}
const robotsNote = core.robotsNote(game);
if (robotsNote) console.log(`\n${robotsNote}`);
