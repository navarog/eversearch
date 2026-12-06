// The pictures of the site, and what the site's own scripts write of them.
//
// Who made each picture, that no picture is kept outside public/ but for the files an entry names,
// and that the code and the style sheets draw nothing but the ornaments on record are the kit's rules,
// held by the kit's tests (test/assets.test.mjs; docs/KIT.md, "say who made each picture" and "show
// pictures made by a model"). This site shows pictures that a model made on its owner's ruling, and
// these tests hold what is the site's own beside that:
//   - each symbol in a text is an icon of an open set, fetched and logged, with one colour given to
//     it and its shape untouched (`npm run icons:make`);
//   - each drawing is the file `npm run drawn:make` writes, on the record with its seed, its colours
//     and its checksum (data/drawn.json), and its entry on the credits page is the one that script
//     writes: the model and the day as the repository's history has them, and the ruling;
//   - the link preview is the picture its record describes, set from the drawings, with the sentence
//     about what a model made inside it;
//   - the trees and the sprig stand on the page the kit's script draws and on no other: the site's
//     part in the footer marks the page's body, and the style sheet names the two for a marked body;
//   - the sentence about what a model made is one sentence in two places, the round button and the
//     kit's notice;
//   - the symbols and the colour marks stand out from their ground.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { cardBody, creditsBody, homeBody } from '../src/kit/core/pages.ts';
import { noticeCounts } from '../src/kit/core/sources.ts';
import { ICONS, SET, creditOf, fetchedLines, recolour, shapeOf } from '../src/game/import-icons.mjs';
import { AUTHOR, DAY, FOLDER, MODEL, ORNAMENTS, PREVIEW, RULING, STYLE_SHEET, isDrawn, made } from '../src/game/make-drawn.mjs';

const game = await loadGame();
const record = readJson('data/sources.json');
const sources = record.assets;
const iconRecord = readJson('data/icons.json');
const drawnRecord = readJson('data/drawn.json');

const read = (file) => readFileSync(path.join(root, file));
const text = (file) => read(file).toString('utf8');
const hash = (kind, bytes) => createHash(kind).update(bytes).digest('hex');

/** Folders that are made, not kept. */
const NOT_KEPT = new Set(['node_modules', 'dist', 'test-results', 'playwright-report', 'visual-report', '.git']);

function filesUnder(folder) {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(path.join(root, dir)).sort()) {
      if (NOT_KEPT.has(name)) continue;
      const relative = dir === '.' ? name : `${dir}/${name}`;
      if (statSync(path.join(root, relative)).isDirectory()) walk(relative);
      else found.push(relative);
    }
  };
  walk(folder);
  return found;
}

test('the symbols are the icons of the config, each an icon of the set by the artist the credits name', () => {
  assert.deepEqual(Object.keys(game.icons).sort(), Object.keys(ICONS).sort(), '`icons` of config.ts and ICONS of import-icons.mjs');
  assert.deepEqual(Object.keys(iconRecord.icons), Object.keys(ICONS), 'data/icons.json: run "npm run icons:make"');
  assert.deepEqual(readdirSync(path.join(root, 'public/icons')).sort(), Object.keys(ICONS).map((token) => `${token}.svg`).sort());
  const fetched = fetchedLines(text('data/icons/fetched.tsv'));
  for (const [token, { from, colour, title }] of Object.entries(ICONS)) {
    const artist = SET.artists[from.split('/')[0]];
    const url = `${SET.repository}${from}.svg`;
    const original = read(`${SET.folder}/${from}.svg`);
    // The file is the one that was fetched: the log's line has its size and its SHA-256.
    const line = fetched.get(url);
    assert.ok(line, `${token}: data/icons/fetched.tsv has no fetch of ${url}`);
    assert.match(line.time, /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/, `${token}: the time of the fetch`);
    assert.deepEqual({ bytes: original.length, sha256: hash('sha256', original) }, { bytes: line.bytes, sha256: line.sha256 }, `${token}: ${from}.svg is not the fetched file`);
    // What the page gets is that file with one colour: the shape is the set's, character for character.
    const written = text(`public/icons/${token}.svg`);
    assert.equal(written, recolour(original.toString('utf8'), colour, creditOf(from)), `${token}: public/icons/${token}.svg was not written by icons:make`);
    assert.ok(written.includes(` d="${shapeOf(original.toString('utf8'))}"`), `${token}: the shape`);
    assert.equal((written.match(/<path /g) ?? []).length, 1, `${token}: one shape, and no square behind it`);
    assert.ok(written.includes(`made by ${artist}, available on ${SET.site}, ${SET.licenceName}`), `${token}: the credit inside the file`);
    assert.deepEqual(iconRecord.icons[token], {
      file: `public/icons/${token}.svg`, from: `${SET.folder}/${from}.svg`, url, artist, fetched: line.time, bytes: line.bytes, sha256: line.sha256, colour,
      written: hash('sha256', written),
    }, `${token}: data/icons.json`);
    // The credits page: the artist as the author, the licence, the address of the file, the set.
    assert.deepEqual(sources.find((asset) => asset.file === `public/icons/${token}.svg`), {
      file: `public/icons/${token}.svg`, kind: 'icon', title, author: artist, source: url, original: `${SET.folder}/${from}.svg`, licence: 'CC-BY-3.0', licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
      credit: creditOf(from),
    }, `${token}: its entry in data/sources.json`);
    assert.match(creditOf(from), /Recoloured .* the shape is unchanged\. Not the game's own symbol\.$/, 'the licence asks that a change is named');
  }
  assert.equal(sources.filter((asset) => asset.kind === 'icon').length, Object.keys(ICONS).length, 'the credits list the icons in use, and no others');
  // The folder of fetched icons holds the icons in use, the set's licence file, and nothing else.
  assert.deepEqual(filesUnder(SET.folder).sort(), [...Object.values(ICONS).map((icon) => `${SET.folder}/${icon.from}.svg`), `${SET.folder}/license.txt`].sort());
  // The set's own licence file came with the icons, and names the licence and the two artists.
  const licence = read(`${SET.folder}/license.txt`);
  const licenceLine = fetched.get(`${SET.repository}license.txt`);
  assert.deepEqual({ bytes: licence.length, sha256: hash('sha256', licence) }, { bytes: licenceLine?.bytes, sha256: licenceLine?.sha256 }, 'license.txt is not the fetched file');
  assert.match(licence.toString('utf8'), /Icons provided under the Creative Commons 3\.0 BY/);
  for (const artist of new Set(Object.values(ICONS).map((icon) => SET.artists[icon.from.split('/')[0]]))) {
    assert.match(licence.toString('utf8'), new RegExp(`^- ${artist},`, 'm'), `${artist} is a contributor the set names`);
  }
  assert.match(game.texts.en['credits.intro'], /icons by Lorc and Delapouite from game-icons\.net \(CC BY 3\.0\)/);
});

test('icons:make takes an icon only as it was fetched, and writes what is in the repository', () => {
  // A scratch site: the script, the fetched icons, an empty credits file. Nothing is written into this repository.
  const dir = mkdtempSync(path.join(tmpdir(), 'icons-make-'));
  const at = (file) => path.join(dir, file);
  const fresh = () => {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(at('src/game'), { recursive: true });
    cpSync(path.join(root, 'src/game/import-icons.mjs'), at('src/game/import-icons.mjs'));
    cpSync(path.join(root, 'data/icons'), at('data/icons'), { recursive: true });
    writeFileSync(at('data/sources.json'), JSON.stringify({ assets: [] }));
  };
  const make = () => {
    const run = spawnSync(process.execPath, [at('src/game/import-icons.mjs')], { encoding: 'utf8' });
    return { code: run.status, said: `${run.stdout}${run.stderr}` };
  };
  try {
    fresh();
    const good = make();
    assert.equal(good.code, 0, good.said);
    for (const token of Object.keys(ICONS)) assert.equal(readFileSync(at(`public/icons/${token}.svg`), 'utf8'), text(`public/icons/${token}.svg`), token);
    assert.equal(readFileSync(at('data/icons.json'), 'utf8'), text('data/icons.json'));
    assert.deepEqual(JSON.parse(readFileSync(at('data/sources.json'), 'utf8')).assets, sources.filter((asset) => asset.kind === 'icon'));
    const refused = (change, words, why) => {
      fresh();
      change();
      const run = make();
      assert.equal(run.code, 1, `${why}: the icon was taken`);
      assert.match(run.said, words, why);
      assert.equal(existsSync(at('public/icons')), false, `${why}: icons were written all the same`);
    };
    const first = Object.values(ICONS)[0].from;
    const original = at(`data/icons/game-icons/${first}.svg`);
    refused(() => writeFileSync(original, readFileSync(original, 'utf8').replace(/(\d)(?=z"\/><\/svg>)/, (digit) => String((Number(digit) + 1) % 10))), /is not the file that was fetched/, 'a shape that was touched up');
    refused(() => writeFileSync(at('data/icons/fetched.tsv'), text('data/icons/fetched.tsv').split('\n').filter((line) => !line.endsWith(`${first}.svg`)).join('\n')), /no line of a fetch/, 'an icon that was not fetched');
    refused(() => rmSync(original), /is missing/, 'an icon that is not there');
    // A drawing of one's own under an icon's name, with a log line made to fit it, is still not the set's form.
    refused(() => {
      const own = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>';
      writeFileSync(original, own);
      writeFileSync(at('data/icons/fetched.tsv'), `2026-01-01T00:00:00Z\thost\t/path\t200\t${own.length}\t${hash('sha256', own)}\t${SET.repository}${first}.svg\n${text('data/icons/fetched.tsv')}`);
    }, /is not the file that was fetched|not the form in which the set gives its icons/, 'a file of another form');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the drawings are the files drawn:make writes, each on the record as written by a model, with its entry on the credits page', () => {
  const { files, record: lines, entries, ornaments } = made(text(STYLE_SHEET));
  // The folder holds the drawings and nothing else, and each is the file the script writes today:
  // a shape touched by hand, or a colour of the page changed without the script, fails here.
  assert.deepEqual(filesUnder(FOLDER).sort(), [...files.keys()].map((name) => `${FOLDER}/${name}`).sort());
  assert.ok(files.size > 0);
  for (const [name, written] of files) {
    const file = `${FOLDER}/${name}`;
    assert.equal(text(file), written, `${file} is not the file drawn:make writes: run "npm run drawn:make"`);
    // Its line on the record: the file, what it shows, with what it was drawn, its size and its SHA-256.
    assert.deepEqual(drawnRecord.drawings[name], lines[name], `${file}: its line in data/drawn.json`);
    assert.deepEqual({ file: lines[name].file, bytes: lines[name].bytes, sha256: lines[name].sha256 }, { file, bytes: read(file).length, sha256: hash('sha256', read(file)) });
    assert.ok(lines[name].title.length > 0 && ['light', 'dark'].includes(lines[name].theme), `${file}: what it shows, and on which page`);
    // Where it is shown: in the page, named by the style sheet, or as the site's icon, named by the config.
    assert.ok(['page', 'tab'].includes(lines[name].where), `${file}: where it is shown`);
    // The file says it of itself, so the words travel with it.
    assert.ok(written.includes(`${AUTHOR} for this site`) && written.includes('Not the game\'s art.') && written.includes('Not offered for reuse.'), `${file}: the words inside the file`);
    // A drawing is shapes and colours: nothing that runs, nothing fetched from elsewhere, no picture inside it, no lettering.
    assert.doesNotMatch(written, /<script|<foreignObject|<image|<text|<use|\bon[a-z]+\s*=|href\s*=|@import|data:/i, `${file}: only shapes`);
    for (const [, address] of written.matchAll(/url\(([^)]*)\)/g)) assert.match(address, /^#[a-z]$/, `${file}: url(${address}) leads out of the file`);
  }
  assert.deepEqual(Object.keys(drawnRecord.drawings), [...files.keys()], 'data/drawn.json lists the drawings, and no other: run "npm run drawn:make"');
  assert.deepEqual(drawnRecord.ornaments, ORNAMENTS, 'data/drawn.json: the ornaments');
  assert.deepEqual({ model: drawnRecord.model, day: drawnRecord.day, ruling: drawnRecord.ruling }, { model: MODEL, day: DAY, ruling: RULING.record });

  // The ruling the site shows them on: the head of data/sources.json names the file, who ruled and the day.
  assert.deepEqual(record.modelPictures, { ruling: RULING.record, by: RULING.by, day: '2026-12-04' });
  const ruling = text(RULING.record);
  for (const words of [RULING.by, '2026-12-04', '2026-12-05', 'not offered for reuse', 'Any other site']) assert.ok(ruling.includes(words), `${RULING.record} does not say "${words}"`);

  // The credits page: an entry for each drawing and one for the link preview first, an entry for each
  // ornament last, and each is the one the script writes.
  assert.deepEqual(sources.filter(isDrawn), [...entries, ...ornaments], 'data/sources.json: run "npm run drawn:make"');
  assert.deepEqual(sources.slice(0, entries.length), entries);
  assert.deepEqual(sources.slice(-ornaments.length), ornaments);
  assert.deepEqual(entries.map((entry) => entry.file), [...[...files.keys()].map((name) => `${FOLDER}/${name}`), PREVIEW.file]);
  for (const entry of [...entries, ...ornaments]) {
    const name = entry.file ?? entry.title;
    assert.deepEqual(
      { kind: entry.kind, author: entry.author, source: entry.source, madeByModel: entry.madeByModel, permission: entry.permission, licence: entry.licence },
      { kind: 'site', author: MODEL, source: 'original', madeByModel: { model: MODEL, day: DAY, code: true }, permission: RULING, licence: undefined },
      `${name}: the model in an author's place, how it was made, and the ruling as its permission`,
    );
    assert.match(entry.credit, /AI-made for this site.* Not the game's art\.$/, `${name}: the credit line says what it is and what it is not`);
  }
  assert.deepEqual(ornaments.map((entry) => entry.ornament), ORNAMENTS.map(({ selector }) => ({ styleSheet: STYLE_SHEET, selectors: [selector] })));
  assert.match(RULING.terms, /^Made for this site\. Shown here by the owner's ruling; not offered for reuse\.$/);
  // No entry beside these says that a model made it: a new one is written by a script of the site, with its record.
  assert.deepEqual(sources.filter((asset) => asset.madeByModel !== undefined && !isDrawn(asset)), []);

  // The site's icon is the drawing made for the tab, a file of public/ that every page names.
  const tab = Object.values(lines).filter((drawing) => drawing.where === 'tab').map((drawing) => drawing.file);
  assert.deepEqual(tab, [`public/${game.site.icon}`], 'site.icon of config.ts is the drawing for the tab');
  assert.deepEqual(Object.values(lines).map((drawing) => drawing.where), ['page', 'page', 'page', 'page', 'tab'], 'a drawing more or less: the sentence of the page is about these');
  assert.equal(ornaments.length, 2, 'an ornament more or less: the sentence of the page is about these');

  // The page says so, in one sentence in two places: the round button (parts.tsx) and the kit's notice,
  // in the footer and at the end of every page written at build time (e2e/theme.spec.ts reads both).
  assert.equal(game.texts.en['es.info.sentence'], 'The background and the ornaments are AI-made for this site. None of them is the game\'s art.');
  assert.equal(game.texts.en['footer.model'], game.texts.en['es.info.sentence'], 'the notice says the sentence of the button, word for word');
  const parts = text('src/game/parts.tsx');
  assert.equal((parts.match(/t\('es\.info\.sentence'\)/g) ?? []).length, 1, 'parts.tsx shows the sentence above the search box');
  assert.match(parts, /aboveSearch: Info,\n {2}footer: Foot,/);
  const counts = noticeCounts(sources);
  assert.deepEqual(counts, { permitted: 0, model: entries.length + ornaments.length });
  const credits = creditsBody(game, sources);
  const written = [['the front page and 404.html', homeBody(game, counts.permitted, counts.model)], ['the credits', credits], ...loadCards().map((card) => [`the page of ${card.id}`, cardBody(game, card, counts.permitted, counts.model)])];
  const said = game.texts.en['footer.model'].replace(/'/g, '&#39;');
  for (const [page, html] of written) assert.equal(html.split(said).length - 1, 1, `${page} says once what a model made`);
});

test('drawn:make writes what is in the repository, takes away a drawing it does not know, and without a browser leaves the link preview only when it is the picture of the record', () => {
  // A scratch site: the script, the style sheet, the two fonts, the link preview with its record, a
  // credits file with entries of several kinds. Nothing is written into this repository, and no
  // browser is started: `--no-browser` writes everything but the link preview.
  const dir = mkdtempSync(path.join(tmpdir(), 'drawn-make-'));
  const at = (file) => path.join(dir, file);
  const run = () => {
    const done = spawnSync(process.execPath, [at('src/game/make-drawn.mjs'), '--no-browser'], { encoding: 'utf8' });
    return { code: done.status, said: `${done.stdout}${done.stderr}` };
  };
  const css = text(STYLE_SHEET);
  const sentinel = `${FOLDER}/icon.svg`;
  try {
    for (const folder of ['src/game', FOLDER, 'data', 'public/fonts']) mkdirSync(at(folder), { recursive: true });
    for (const file of ['src/game/make-drawn.mjs', STYLE_SHEET, 'data/drawn.json', PREVIEW.file, PREVIEW.name.font, PREVIEW.sentence.font]) cpSync(path.join(root, file), at(file));
    const { files, entries, ornaments } = made(css);
    const others = sources.filter((asset) => !isDrawn(asset)).slice(0, 2);
    const stale = { file: `${FOLDER}/owl.svg`, kind: 'site', title: 'A drawing of another day', author: MODEL, source: 'original', credit: 'Gone.' };
    const gone = { kind: 'site', title: 'An ornament of another day', author: MODEL, source: 'original', ornament: { styleSheet: STYLE_SHEET, selectors: ['.gone'] }, credit: 'Gone.' };
    writeFileSync(at('data/sources.json'), JSON.stringify({ modelPictures: record.modelPictures, assets: [others[0], stale, gone, others[1]] }));
    writeFileSync(at(`${FOLDER}/owl.svg`), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const good = run();
    assert.equal(good.code, 0, good.said);
    assert.deepEqual(readdirSync(at(FOLDER)).sort(), [...files.keys()].sort(), 'the folder holds the drawings, and the stray one is gone');
    for (const [name, written] of files) assert.equal(readFileSync(at(`${FOLDER}/${name}`), 'utf8'), written, name);
    assert.equal(readFileSync(at('data/drawn.json'), 'utf8'), text('data/drawn.json'));
    assert.ok(readFileSync(at(PREVIEW.file)).equals(read(PREVIEW.file)), 'the link preview is left as it is');
    assert.deepEqual(JSON.parse(readFileSync(at('data/sources.json'), 'utf8')), { modelPictures: record.modelPictures, assets: [...entries, ...others, ...ornaments] }, 'the head as it was, the drawings and the link preview first, the other entries as they were, the ornaments last');

    // Nothing is written when the link preview would be another picture than the record describes.
    const refused = (change, words, why) => {
      const before = readFileSync(at('data/drawn.json'), 'utf8');
      writeFileSync(at(sentinel), 'not written');
      change();
      const done = run();
      assert.notEqual(done.code, 0, `${why}: the script went on`);
      assert.match(done.said, words, why);
      assert.equal(readFileSync(at('data/drawn.json'), 'utf8'), before, `${why}: the record was written all the same`);
      assert.equal(readFileSync(at(sentinel), 'utf8'), 'not written', `${why}: files were written all the same`);
      for (const file of [STYLE_SHEET, PREVIEW.file, PREVIEW.name.font]) cpSync(path.join(root, file), at(file));
    };
    // The words of the picture are in the ink of the light page: another ink is another picture.
    const otherInk = css.replace(/^( {2}--kit-ink: )#[0-9a-f]{6};$/m, '$1#000000;');
    assert.notEqual(otherInk, css);
    refused(() => writeFileSync(at(STYLE_SHEET), otherInk), /public\/preview\.jpg would be another picture than the one on the record/, 'a colour of the page changed');
    refused(() => cpSync(path.join(root, PREVIEW.sentence.font), at(PREVIEW.name.font)), /would be another picture than the one on the record/, 'another font for the name');
    refused(() => writeFileSync(at(PREVIEW.file), Buffer.concat([read(PREVIEW.file), Buffer.from([0])])), /public\/preview\.jpg is not the file data\/drawn\.json describes/, 'a picture that the record does not describe');
    refused(() => rmSync(at(PREVIEW.file)), /is not the file data\/drawn\.json describes/, 'no picture');
    // A page without its colour stops the script: a drawing ends in the colour of its page.
    refused(() => writeFileSync(at(STYLE_SHEET), css.replace(/^ {2}--kit-bg: #[0-9a-f]{6};\n/m, '')), /theme\.css sets no --kit-bg as #rrggbb for the light page/, 'a page without its colour');
    // And with everything as it is in the repository, it runs again.
    const again = run();
    assert.equal(again.code, 0, again.said);
    assert.equal(readFileSync(at(sentinel), 'utf8'), files.get('icon.svg'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function jpegSize(bytes) {
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1];
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    at += 2 + length;
  }
  return undefined;
}

test('the link preview is the picture its record describes: set from the drawings of the light page, with the name of the site and the sentence about what a model made inside it', () => {
  // A link preview is shown where no page of the site is, so no line of a page can say what a model
  // made beside it. The picture carries the sentence itself, word for word.
  const css = text(STYLE_SHEET);
  const { files, record: lines, entries, preview, page } = made(css);
  const picture = read(PREVIEW.file);
  assert.equal(`public/${game.site.previewImage}`, PREVIEW.file, 'site.previewImage of config.ts is the picture drawn:make writes');
  assert.equal(picture.subarray(0, 3).toString('hex'), 'ffd8ff', 'a JPEG');
  assert.deepEqual(jpegSize(picture), { width: 1200, height: 630 });
  assert.deepEqual({ width: PREVIEW.width, height: PREVIEW.height }, { width: 1200, height: 630 });

  // The record: what the picture is set from, each with its SHA-256, the words, the page a browser was
  // shown and the file it saved. A drawing, a colour, a font or a word changed without the script fails here.
  assert.deepEqual(drawnRecord.preview, { ...preview, bytes: picture.length, sha256: hash('sha256', picture) }, `${PREVIEW.file} is not the picture data/drawn.json describes, or would be another today: run "npm run drawn:make"`);
  assert.equal(preview.page, hash('sha256', Buffer.from(page)));
  assert.deepEqual(preview.drawings, Object.fromEntries([PREVIEW.backdrop, PREVIEW.sprig].map((name) => [lines[name].file, lines[name].sha256])));
  for (const name of [PREVIEW.backdrop, PREVIEW.sprig]) assert.deepEqual({ theme: lines[name].theme, where: lines[name].where }, { theme: 'light', where: 'page' }, `${name}: a drawing of the light page`);
  assert.deepEqual(preview.fonts, Object.fromEntries([PREVIEW.name.font, PREVIEW.sentence.font].map((file) => [file, hash('sha256', read(file))])));
  // The fonts are files of the site, each with its entry on the credits page.
  for (const file of Object.keys(preview.fonts)) {
    assert.ok(game.site.preloadFonts.includes(file.slice('public/'.length)), `${file}: a font the pages use`);
    assert.equal(sources.filter((asset) => asset.file === file && asset.kind === 'font').length, 1, `${file}: its entry in data/sources.json`);
  }

  // The words in the picture: the name of the site, and the sentence of the round button and the footer.
  assert.equal(PREVIEW.name.text, game.site.name);
  assert.equal(PREVIEW.sentence.text, game.texts.en['es.info.sentence']);
  assert.deepEqual({ name: preview.name, sentence: preview.sentence }, { name: game.site.name, sentence: game.texts.en['es.info.sentence'] });
  const words = page.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<title>[^<]*<\/title>/, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.equal(words, `${game.site.name} ${game.texts.en['es.info.sentence']}`, 'the picture holds the name and the sentence, and no other word');

  // The page a browser is shown holds all it shows: the two drawings and the two fonts as they are on
  // the record, nothing that runs, and no address to ask.
  const held = [...page.matchAll(/data:([a-z0-9/+-]+);base64,([A-Za-z0-9+/=]+)/g)].map(([, type, bytes]) => `${type} ${hash('sha256', Buffer.from(bytes, 'base64'))}`);
  assert.deepEqual(held.sort(), [
    ...[PREVIEW.name.font, PREVIEW.sentence.font].map((file) => `font/woff2 ${preview.fonts[file]}`),
    ...[PREVIEW.backdrop, PREVIEW.sprig].map((name) => `image/svg+xml ${lines[name].sha256}`),
  ].sort());
  assert.equal(files.get(PREVIEW.backdrop), text(`${FOLDER}/${PREVIEW.backdrop}`));
  const bare = page.replace(/data:[a-z0-9/+-]+;base64,[A-Za-z0-9+/=]+/g, 'data:');
  assert.doesNotMatch(bare, /<script|\bon[a-z]+\s*=|https?:|\/\/|@import|<link|<iframe/i, 'the page of the link preview runs nothing and asks for nothing');
  for (const [, address] of bare.matchAll(/(?:url\(|src=")([^)"]*)/g)) assert.equal(address, 'data:', `the page of the link preview names ${address}`);
  // The words are in the ink of the light page on its colour; test/theme.test.mjs holds that ink on every colour of the trees.
  assert.ok(bare.includes(`background: ${lines[PREVIEW.backdrop].colours.page} url(data:)`) && bare.includes(`color: ${lines[PREVIEW.sprig].colours.stalk};`), 'the colours of the light page');

  // Another colour of the page is another page for the browser, so another picture: the record fails then.
  for (const name of ['--kit-bg', '--kit-ink']) {
    const other = css.replace(new RegExp(`^( {2}${name}: )#[0-9a-f]{6};$`, 'm'), '$1#123456;');
    assert.notEqual(made(other).preview.page, preview.page, `${name} changed, and the page of the link preview is the same`);
  }

  // The credits: its entry is the one the script writes, and says what the picture is made of.
  const entry = entries.find((one) => one.file === PREVIEW.file);
  assert.deepEqual(sources.find((asset) => asset.file === PREVIEW.file), entry, `the entry of ${PREVIEW.file}: run "npm run drawn:make"`);
  assert.match(entry.credit, /^AI-made for this site: .* Not the game's art\.$/);
});

/** The rules of a style sheet, innermost first: the selector as it is written (on one line) and what the rule declares. */
function rulesOf(css) {
  const rules = [];
  const walk = (sheet) => {
    let from = 0;
    for (let at = 0; at < sheet.length; at += 1) {
      if (sheet[at] === ';') from = at + 1;
      if (sheet[at] !== '{') continue;
      let depth = 1;
      let end = at + 1;
      for (; end < sheet.length && depth > 0; end += 1) {
        if (sheet[end] === '{') depth += 1;
        else if (sheet[end] === '}') depth -= 1;
      }
      const selector = sheet.slice(from, at).trim().replace(/\s+/g, ' ');
      const body = sheet.slice(at + 1, end - 1);
      // A rule inside a rule (`@media`, `@supports`) is looked at as itself.
      if (body.includes('{')) walk(body);
      else rules.push({ selector, body });
      at = end - 1;
      from = end;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return rules;
}


/** The mark on the page's body while the kit's footer, with the site's part in it, is in the page (parts.tsx). */
const SAID = 'data-es-ai-said';
const said = (selector) => selector.split(',').every((one) => one.includes(`body[${SAID}]`));

/** The rules of a style sheet that name a drawing and are not kept to a page whose body is marked. */
const namedUnsaid = (css) => rulesOf(css).filter(({ body }) => /url\(\s*['"]?\/drawn\//.test(body)).map(({ selector }) => selector).filter((selector) => !said(selector));

/** The classes a selector names. */
const classesIn = (selector) => [...selector.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);

test('the trees and the sprig stand on the page the script draws and on no other: the part in the footer marks the body, and the style sheet names the two for a marked body only', () => {
  // A page as the build wrote it (what a visitor without scripts reads) has other things at its top
  // than the page the script draws, a link in the link's colour for one, which does not read on the
  // trees. It has no place for a part, so it has no mark, and a rule that names a drawing for every
  // page would show it there.
  const css = text(STYLE_SHEET);
  assert.deepEqual(namedUnsaid(css), [], `${STYLE_SHEET} names a drawing in a rule that is not about body[${SAID}]: it would show on a page written at build time (CLAUDE.md, "What may be shown")`);
  assert.ok(rulesOf(css).some(({ selector, body }) => said(selector) && body.includes('/drawn/')), 'the rules that name the drawings');
  // The rule fails for a drawing named for every page, for one of two selectors unmarked, and inside a rule for wide screens.
  assert.deepEqual(namedUnsaid(":root { --kit-bg-image: url('/drawn/backdrop-light.svg'); }"), [':root']);
  assert.deepEqual(namedUnsaid(`body[${SAID}], :root[data-theme='dark'] { --es-sprig: url(/drawn/sprig-dark.svg); }`), [`body[${SAID}], :root[data-theme='dark']`]);
  assert.deepEqual(namedUnsaid('@media (min-width: 600px) { body { background-image: url("/drawn/backdrop-dark.svg"); } }'), ['body']);
  assert.deepEqual(namedUnsaid(`:root[data-theme='dark'] body[${SAID}] { --kit-bg-image: url('/drawn/backdrop-dark.svg'); } @font-face { src: url('/fonts/a.woff2'); }`), []);
  // Every picture the style sheet names is a drawing of the record or a font.
  const named = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*['"]?([^'")]*)['"]?\s*\)/g)].map((match) => match[1]).filter((address) => !address.startsWith('/fonts/'));
  assert.deepEqual([...new Set(named)].sort(), Object.values(drawnRecord.drawings).filter((drawing) => drawing.where === 'page').map((drawing) => drawing.file.replace(/^public/, '')).sort());

  // The mark is the footer part's own: it is put on before the page is painted and taken off with
  // the part, and nothing else in the site's code sets it.
  const parts = text('src/game/parts.tsx');
  const foot = /\nfunction Foot\(\) \{\n[\s\S]*?\n\}\n/.exec(parts)?.[0] ?? '';
  assert.match(foot, /useLayoutEffect\(\(\) => \{\n {4}const body = document\.body;\n {4}body\.dataset\.esAiSaid = '';\n {4}return \(\) => \{\n {6}delete body\.dataset\.esAiSaid;\n {4}\};\n {2}\}, \[\]\);/, 'the part marks the body while it is in the page');
  assert.equal('esAiSaid'.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), SAID.slice('data-'.length), 'the name of the mark in the code and in the style sheet');
  // What the browser gets from src/game/ (the record's script names the mark in an ornament's rule, and is not shipped).
  for (const file of filesUnder('src/game').filter((name) => /\.tsx?$/.test(name))) {
    const code = file === 'src/game/parts.tsx' ? text(file).replace(foot, '') : text(file);
    assert.doesNotMatch(code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /esAiSaid|data-es-ai-said/, `${file} sets the mark of the footer's part`);
  }

  // The pages written at build time have no mark. An ornament is kept to a marked body, or it stands
  // on a part that only the kit's script draws.
  const credits = creditsBody(game, sources);
  const written = [['the front page and 404.html', homeBody(game)], ['the credits', credits], ...loadCards().map((card) => [`the page of ${card.id}`, cardBody(game, card)])];
  const unsaid = (ornaments, pages) => ornaments.filter(({ selector }) => !said(selector) && (classesIn(selector).length === 0 || pages.some(([, html]) => classesIn(selector).every((name) => new RegExp(`class="[^"]*\\b${name}\\b`).test(html))))).map(({ selector }) => selector);
  assert.deepEqual(unsaid(drawnRecord.ornaments, written), [], 'an ornament on a page written at build time');
  assert.ok(drawnRecord.ornaments.some(({ selector }) => said(selector)) && drawnRecord.ornaments.some(({ selector }) => !said(selector)), 'both kinds are on the record');
  assert.deepEqual(unsaid([{ selector: '.kit-static h1::after' }, { selector: 'body' }, { selector: `body[${SAID}]` }, { selector: '.kit-searchbar::before' }], [['a page', '<main class="kit-page kit-static"><h1>Farm</h1></main>']]), ['.kit-static h1::after', 'body']);
});

/** A colour as its three channels, 0 to 255. */
const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** How far two colours are apart in lightness, as WCAG counts it: 1 (the same) to 21 (black on white). */
function contrast(one, other) {
  const light = (colour) => {
    const [red, green, blue] = colour.map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [more, less] = [light(one), light(other)].sort((a, b) => b - a);
  return (more + 0.05) / (less + 0.05);
}

test('the symbols and the colour marks stand out from the ground they are on, in both themes', () => {
  // A picture that carries meaning wants 3:1 against what is behind it (WCAG 1.4.11). Each symbol and each
  // colour mark also has its words beside it or behind it, so nothing is told by the picture alone.
  const css = text('src/game/theme.css');
  const themes = {
    light: /^:root \{\n([\s\S]*?)\n\}/m.exec(css)?.[1],
    dark: /^:root\[data-theme='dark'\] \{\n([\s\S]*?)\n\}/m.exec(css)?.[1],
  };
  const ground = (theme, name) => {
    const found = new RegExp(`^ {2}${name}: (#[0-9a-f]{6});$`, 'm').exec(themes[theme] ?? '');
    assert.ok(found, `theme.css names no ${name} for the ${theme} page`);
    return channels(found[1]);
  };
  assert.equal(contrast([255, 255, 255], [0, 0, 0]), 21);
  assert.equal(contrast([118, 118, 118], [118, 118, 118]), 1);

  // The symbols stand in the text of a card, in a note on a card and in the details: on a card, which is
  // parchment on both pages, as they are. On the credits page they stand on the page's sheet, and on the
  // dark page one rule makes every icon lighter there by the same measure, channel by channel.
  const lighter = Number(/^:root\[data-theme='dark'\] \.kit-credits__thumb--icon \{\n {2}filter: brightness\(([\d.]+)\);\n\}/m.exec(css)?.[1]);
  assert.ok(lighter > 1, 'the rule that makes the icons lighter on the credits of the dark page');
  assert.doesNotMatch(css, /\.kit-icon\b[^{]*\{[^}]*filter/, 'an icon in a card is drawn as it is, on both pages');
  const faint = [];
  for (const [token, { colour }] of Object.entries(ICONS)) {
    for (const theme of ['light', 'dark']) {
      for (const name of ['--es-card', '--es-card-2']) {
        const ratio = contrast(channels(colour), ground(theme, name));
        if (ratio < 3) faint.push(`[${token}] on ${name}, ${theme}: ${ratio.toFixed(2)}:1`);
      }
      const painted = channels(colour).map((value) => (theme === 'dark' ? Math.min(255, Math.round(value * lighter)) : value));
      const ratio = contrast(painted, ground(theme, '--kit-surface'));
      if (ratio < 3) faint.push(`[${token}] on the credits page (--kit-surface), ${theme}: ${ratio.toFixed(2)}:1`);
    }
  }
  assert.deepEqual(faint, [], 'a symbol is too faint; give it another colour in ICONS of import-icons.mjs');

  // The colour marks stand on a card and on a chip of the colour filter: one colour each for the parchment of
  // a card on both pages, the light chip and the dark chip. Every colour of the field has one.
  const marks = new Map([...css.matchAll(/^\.es-swatch\[data-colour='([a-z]+)'\],\n\.kit-filter\[data-filter='colour'\] \[data-value='\1'\] \{\n {2}--es-swatch: (#[0-9a-f]{6});\n\}/gm)].map(([, name, colour]) => [name, colour]));
  assert.deepEqual([...marks.keys()], game.fields.colour.values.filter((value) => value !== 'unknown'));
  assert.equal(new Set(marks.values()).size, marks.size, 'two card colours with the same mark');
  for (const [name, colour] of marks) {
    for (const theme of ['light', 'dark']) {
      for (const on of ['--es-card', '--kit-raised']) {
        const ratio = contrast(channels(colour), ground(theme, on));
        if (ratio < 3) faint.push(`the mark of ${name} on ${on}, ${theme}: ${ratio.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual(faint, [], 'a colour mark is too faint on a card or on a chip');
});
