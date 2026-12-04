// Every asset has a paper trail. Each file in public/ has one entry in
// data/sources.json (source, author, credit line, and its open licence or the
// permission the site shows it with), each entry has its file, every icon
// token and every card picture resolves. The rules for an entry and the list
// of open licences are in src/kit/core/sources.ts.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadCards, loadCore, loadGame, readJson, root } from '../scripts/lib/game.mjs';

const game = await loadGame();
const core = await loadCore();
const cards = loadCards();
const sources = readJson('data/sources.json').assets;

function filesUnder(folder) {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(path.join(root, dir)).sort()) {
      const relative = `${dir}/${name}`;
      if (statSync(path.join(root, relative)).isDirectory()) walk(relative);
      else found.push(relative);
    }
  };
  walk(folder);
  return found;
}

const publicFiles = filesUnder('public');

test('every entry of data/sources.json is complete and names an open licence, or the permission the file is shown with', () => {
  const problems = core.checkSources(sources, hasFile);
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('the list of licences holds no share-alike, non-commercial or no-derivatives licence', () => {
  const conditional = core.OPEN_LICENCES.filter((licence) => /-(SA|NC|ND)\b/i.test(licence) || /GPL/i.test(licence));
  assert.deepEqual(conditional, [], 'these put conditions on the whole site; see the comment at OPEN_LICENCES in src/kit/core/sources.ts');
});

test("with a file shown with permission in the repository, NOTICE says that it is not under the code's licence", () => {
  // The licence of the site's code speaks for the code, and NOTICE says what it does not cover. A file
  // that is not open is such a thing: whoever copies the repository has to read it there.
  const permitted = core.permittedAssets(sources);
  if (permitted.length === 0) return;
  const notice = hasFile('NOTICE') ? readFileSync(path.join(root, 'NOTICE'), 'utf8') : '';
  assert.ok(
    /permission/i.test(notice) && /data\/sources\.json/.test(notice),
    `\n${permitted.map((entry) => core.permissionLine(entry)).join('\n')}\n\n` +
      'NOTICE must say that files of this repository are shown with permission, are not under the licence of the code ' +
      'and are named in data/sources.json (a sentence with the words "permission" and "data/sources.json")',
  );
});

test('every entry has its file, and its licence text when it names one', () => {
  const missing = [];
  for (const entry of sources) {
    if (entry.file && !hasFile(entry.file)) missing.push(`${entry.file} (entry without a file)`);
    if (entry.licenceFile && !hasFile(entry.licenceFile)) missing.push(`${entry.licenceFile} (licence text of ${entry.file})`);
  }
  assert.equal(missing.length, 0, `\nmissing:\n${missing.join('\n')}`);
});

test('every file in public/ has exactly one entry', () => {
  const listed = new Map();
  for (const entry of sources) if (entry.file) listed.set(entry.file, (listed.get(entry.file) ?? 0) + 1);
  const licenceTexts = new Set(sources.map((entry) => entry.licenceFile).filter(Boolean));
  const problems = [];
  for (const file of publicFiles) {
    if (licenceTexts.has(file)) continue;
    const count = listed.get(file) ?? 0;
    if (count === 0) problems.push(`${file} has no entry in data/sources.json`);
    if (count > 1) problems.push(`${file} has ${count} entries in data/sources.json`);
  }
  for (const file of listed.keys()) {
    if (!file.startsWith('public/')) problems.push(`${file}: assets live in public/`);
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('every icon token has its picture, and every icon picture its token', () => {
  // A token's picture is public/icons/<token>.svg, or the file the config names for it.
  const problems = [];
  const fileOf = new Map(Object.keys(game.icons).map((token) => [`public/${core.iconFile(game.icons, token)}`, token]));
  for (const [file, token] of fileOf) {
    if (!hasFile(file)) problems.push(`icon [${token}]: ${file} is missing`);
  }
  if (fileOf.size !== Object.keys(game.icons).length) problems.push('two icons of the config name the same file');
  for (const file of publicFiles.filter((f) => f.startsWith('public/icons/'))) {
    if (!fileOf.has(file)) problems.push(`${file}: no icon of the config has this file`);
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('every card picture exists in public/art/', () => {
  const pictureFields = Object.entries(game.fields).filter(([, def]) => def.kind === 'picture');
  const missing = [];
  for (const card of cards) {
    for (const [key] of pictureFields) {
      if (card[key] !== undefined && !hasFile(`public/art/${card[key]}`)) {
        missing.push(`card "${card.id}" (${card.name}): public/art/${card[key]} is missing`);
      }
    }
  }
  assert.equal(missing.length, 0, `\n${missing.join('\n')}`);
});

test('the files the config names exist', () => {
  const named = [...(game.site.preloadFonts ?? []), ...(game.site.previewImage ? [game.site.previewImage] : []), 'favicon.svg'];
  const missing = named.filter((file) => !hasFile(`public/${file}`));
  assert.equal(missing.length, 0, `\nmissing in public/: ${missing.join(', ')}`);
});

test('SVG files carry no scripts and load nothing from elsewhere', () => {
  const problems = [];
  for (const file of publicFiles.filter((f) => f.endsWith('.svg'))) {
    const svg = readFileSync(path.join(root, file), 'utf8');
    if (/<script|\son\w+\s*=|javascript:/i.test(svg)) problems.push(`${file}: script content`);
    if (/(href|src)\s*=\s*["']\s*(https?:)?\/\//i.test(svg) || /url\(\s*["']?\s*(https?:)?\/\//i.test(svg)) {
      problems.push(`${file}: loads something from another address`);
    }
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});
