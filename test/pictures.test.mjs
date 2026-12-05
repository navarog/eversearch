// Every picture a visitor is served says who made it: a person, or a model.
//
// A picture that a person made is someone else's work, taken as it is: the
// symbols in card text are icons of an open set, each by a named artist. A
// picture that a model made is AI-made, and the site may show it when its
// record says so and the page says so (README.md, "The pictures"). A drawing
// written as code is such a picture (an SVG, a canvas), and so is an
// ornament: what a style rule draws beyond colouring and rounding a box. The
// site has five such drawings (the trees and the sprig for each page, and the
// sprig on a tile for the browser's tab), two such ornaments and one picture
// set from the drawings, the link preview, all written by
// `npm run drawn:make` and by src/game/theme.css. These tests hold that:
//   - every file in public/ is credited to someone who is not this site, with
//     an address it came from and an open licence, but for the two that the
//     record of what a model made writes: an icon with nothing in it, and
//     the link preview;
//   - no other picture file is in the repository, but for the icons as they
//     were fetched and the drawings that are on the record;
//   - each icon is the set's file, fetched and logged, with one colour given
//     to it and its shape untouched;
//   - each drawing is the file its script writes, and is on the record as
//     AI-made (data/drawn.json), with one entry for all of them on the
//     credits page (data/sources.json) and the sentence about them in the
//     page's texts;
//   - the icon that every page names is empty, and the drawing for the tab
//     is put there by the footer's line and by nothing else;
//   - the link preview is the picture its record describes, set from the
//     drawings, with the sentence about what a model made inside it;
//   - the style sheet names the drawings of the page and no other picture of
//     its own, and what it draws itself is an ornament of the record, each
//     found and no other. The forms of a drawing that the test knows are
//     listed in `drawnInStyles`; the rule is wider than that list: a shape
//     made in a way the test does not know is a drawing all the same, and
//     goes on the record;
//   - a drawing or an ornament shows where the page says what a model made
//     and nowhere else: the footer's line marks the page while it is in it,
//     and the style sheet names the drawings for a marked page only;
//   - the site's own code draws nothing: no SVG, no canvas.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { cardBody, creditsBody, headHtml, homeBody, homeMeta } from '../src/kit/core/pages.ts';
import { ICONS, SET, creditOf, fetchedLines, recolour, shapeOf } from '../src/game/import-icons.mjs';
import { AUTHOR, EMPTY_ICON, FOLDER, LICENCE, ORNAMENTS, PREVIEW, SITE_ICON, made } from '../src/game/make-drawn.mjs';

const game = await loadGame();
const sources = readJson('data/sources.json').assets;
const iconRecord = readJson('data/icons.json');
const drawnRecord = readJson('data/drawn.json');

const read = (file) => readFileSync(path.join(root, file));
const text = (file) => read(file).toString('utf8');
const hash = (kind, bytes) => createHash(kind).update(bytes).digest('hex');

const PICTURE = /\.(svg|png|jpe?g|webp|gif|avif|ico|bmp|tiff?)$/i;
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

/**
 * What a file in public/ may be licensed under: public domain, attribution
 * only, and permissive font and software licences. The same list as the
 * kit's; kept here as well, so that this rule does not change with a
 * newer kit.
 */
const OPEN = new Set(['CC0-1.0', 'CC-BY-4.0', 'CC-BY-3.0', 'CC-BY-2.0', 'Public-Domain', 'OFL-1.1', 'Apache-2.0', 'MIT', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC']);

/** Whose work a file must not be: the site's, under its name or its owner's (the name in LICENSE). */
const owner = /^Copyright \(c\) \d{4} (.+)$/m.exec(text('LICENSE'))?.[1];
const OURS = [game.site.name, owner];

/** A credit line that says the file was made for this site, or by it: true of what a model made for it, and of nothing else. */
const MADE_HERE = new RegExp(`\\b(drawn|made|written|created|generated)\\b[^.]*\\b(for|by) (this site|${game.site.name})\\b`, 'i');

/**
 * What is wrong with the credits of the files in public/. A file is someone
 * else's work: its entry names an author who is not this site, the address
 * the file came from, an open licence, and a credit line that names the
 * author. Two files may be otherwise. One is a picture with nothing in it,
 * the icon that every page names, which is the site's own. The other is what
 * a model made: its author is "AI-made", and it is a file that the record of
 * what a model made names (`recorded`), whose entry `madeHereProblems` holds.
 */
function creditProblems(files, entries, contentOf, recorded = new Set()) {
  const problems = [];
  const licenceTexts = new Set(entries.map((entry) => entry.licenceFile).filter(Boolean));
  for (const file of files) {
    if (licenceTexts.has(file)) continue;
    const found = entries.filter((entry) => entry.file === file);
    if (found.length !== 1) {
      problems.push(`${file}: ${found.length} entries in data/sources.json${PICTURE.test(file) ? ' (a picture without its credit)' : ''}`);
      continue;
    }
    const [entry] = found;
    if (file.endsWith('.svg') && contentOf(file) === EMPTY_ICON) continue;
    if (entry.author === AUTHOR) {
      if (!recorded.has(file)) problems.push(`${file}: ${AUTHOR}, and no file that the record of what a model made names (data/drawn.json): put the picture on the record first`);
      continue;
    }
    if (!OPEN.has(entry.licence)) problems.push(`${file}: "${entry.licence}" is not on the list of open licences`);
    if (typeof entry.author !== 'string' || entry.author.trim() === '') problems.push(`${file}: no author`);
    else if (OURS.some((name) => entry.author.includes(name))) problems.push(`${file}: the author is this site (${entry.author}); a file in public/ is someone else's work`);
    else if (!String(entry.credit).includes(entry.author)) problems.push(`${file}: the credit line does not name the author (${entry.author})`);
    if (!/^https:\/\/\S+$/.test(entry.source ?? '')) problems.push(`${file}: the source is "${entry.source}", not the address the file came from`);
    // A credit line that says the file was drawn for this site: a picture made for this site was made by it.
    if (MADE_HERE.test(entry.credit ?? '')) problems.push(`${file}: the credit line says the file was drawn for this site ("${entry.credit}")`);
  }
  return problems;
}

/**
 * What is wrong with what the credits say was made for this site. Only what a model made was: its
 * entry has "AI-made" as the author, and the line says both that and that it is not the game's art.
 * drawn:make writes those entries (`written`): one for the drawings and the ornaments, one for the
 * link preview. Another entry by that author is a picture the record does not have, and the sentence
 * on the page does not speak of.
 */
function madeHereProblems(entries, written) {
  const problems = [];
  const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);
  for (const entry of entries) {
    const who = entry.file ?? entry.title;
    const line = String(entry.credit ?? '');
    if (entry.author !== AUTHOR) {
      if (MADE_HERE.test(line)) problems.push(`${who}: the credit line says it was made for this site and names no model ("${line}"): what a model made is ${AUTHOR}, and says so`);
      continue;
    }
    if (!line.includes(AUTHOR) || !/[Nn]o(t|ne of them is) the game's art/.test(line)) problems.push(`${who}: the credit line of what is ${AUTHOR} says "${AUTHOR}" and that it is not the game's art`);
    if (!written.some((one) => same(one, entry))) problems.push(`${who}: ${AUTHOR}, and not an entry that the record writes (data/drawn.json): run "npm run drawn:make", or put the picture on the record first`);
  }
  for (const one of written) {
    const found = entries.filter((entry) => same(entry, one)).length;
    if (found !== 1) problems.push(`the credits have ${found} entries for "${one.title}": run "npm run drawn:make"`);
  }
  return problems;
}

/** The files of public/ that the record of what a model made names: the link preview. */
const recordedFiles = (record) => new Set([record.preview?.file].filter(Boolean));

const publicFiles = filesUnder('public');

test('every file in public/ is someone else\'s work (an author who is not this site, the address it came from, an open licence), but for the empty icon and what the record of what a model made names', () => {
  assert.ok(owner, 'LICENSE names the owner of the site');
  assert.deepEqual(creditProblems(publicFiles, sources, text, recordedFiles(drawnRecord)), []);
  // Each kind of file is there, so the rule above has looked at one.
  for (const folder of ['public/icons/', 'public/fonts/']) assert.ok(publicFiles.some((file) => file.startsWith(folder)), folder);
  assert.deepEqual([...recordedFiles(drawnRecord)], [PREVIEW.file]);
  assert.deepEqual(publicFiles.filter((file) => !/^public\/(icons|fonts)\//.test(file)).sort(), [SITE_ICON, PREVIEW.file].sort(), 'public/ holds the symbols, the fonts, the icon every page names and the link preview');
});

test('the rule fails for a picture without an entry, for an entry that says "drawn for this site", and for what a model made that is not on its record', () => {
  const icon = 'public/icons/twig.svg';
  const entry = sources.find((asset) => asset.file === icon);
  const recorded = recordedFiles(drawnRecord);
  const but = (change) => sources.map((asset) => (asset === entry ? { ...entry, ...change } : asset));
  const problems = (files, entries, contentOf = text, record = recorded) => creditProblems(files, entries, contentOf, record).join('\n');
  // A picture nobody is credited for.
  assert.match(problems([...publicFiles, 'public/icons/leaf.svg'], sources), /^public\/icons\/leaf\.svg: 0 entries in data\/sources\.json \(a picture without its credit\)$/);
  assert.match(problems(publicFiles, sources.filter((asset) => asset !== entry)), /^public\/icons\/twig\.svg: 0 entries/);
  // A credit line that says so, with the site's name and without it.
  assert.match(problems(publicFiles, but({ credit: `A stick, drawn for ${game.site.name}` })), /the credit line says the file was drawn for this site/);
  assert.match(problems(publicFiles, but({ credit: 'A stick, drawn for this site' })), /drawn for this site/);
  // The site, or its owner, as the author; "original" as the source; a licence that is not open.
  assert.match(problems(publicFiles, but({ author: owner })), /the author is this site/);
  assert.match(problems(publicFiles, but({ author: game.site.name })), /the author is this site/);
  assert.match(problems(publicFiles, but({ source: 'original' })), /the source is "original"/);
  assert.match(problems(publicFiles, but({ licence: 'CC-BY-SA-4.0' })), /not on the list of open licences/);
  assert.match(problems(publicFiles, but({ credit: 'An icon, CC BY 3.0' })), /does not name the author/);
  // An empty picture is nobody's work; a picture with something in it is.
  const empty = { file: SITE_ICON, author: game.site.name, source: 'original', licence: 'MIT', credit: 'An empty file.' };
  assert.deepEqual(creditProblems([SITE_ICON], [empty], () => EMPTY_ICON), []);
  assert.match(problems([SITE_ICON], [empty], () => '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>\n'), /the author is this site/);
  // What a model made: a file of public/ under that author passes when the record names it, and only then.
  const owl = { file: 'public/art/owl.webp', kind: 'art', title: 'An owl', author: AUTHOR, source: 'original', licence: 'MIT', credit: `${AUTHOR} for this site. Not the game's art.` };
  assert.match(problems([...publicFiles, owl.file], [...sources, owl]), /^public\/art\/owl\.webp: AI-made, and no file that the record of what a model made names/);
  assert.match(problems(publicFiles, sources, text, new Set()), /^public\/preview\.jpg: AI-made, and no file that the record of what a model made names/);
  // An icon that is a drawing, under that author: the record names no such file in public/.
  assert.match(problems([SITE_ICON], [{ ...empty, author: AUTHOR }], () => text(`${FOLDER}/icon.svg`)), /^public\/favicon\.svg: AI-made, and no file/);
});

/** The picture files outside public/ that are neither an icon as it was fetched nor a drawing on the record. */
function strayPictures(files, kept, record) {
  const drawn = new Set(Object.values(record.drawings).map((drawing) => drawing.file));
  return files.filter((file) => PICTURE.test(file) && !file.startsWith('public/') && !kept.has(file) && !drawn.has(file));
}

test('the only pictures in the repository are the files in public/, the icons as they were fetched and the drawings on the record', () => {
  const kept = new Set(Object.values(ICONS).map((icon) => `${SET.folder}/${icon.from}.svg`));
  const all = filesUnder('.');
  assert.deepEqual(strayPictures(all, kept, drawnRecord), [], 'a picture file outside public/: who made it, and under which licence? A drawing of the site\'s own goes on the record (npm run drawn:make)');
  // The rule fails for a drawing beside the ones on the record, and for one whose line is taken off the record.
  assert.deepEqual(strayPictures([...all, `${FOLDER}/owl.svg`], kept, drawnRecord), [`${FOLDER}/owl.svg`]);
  const [first, ...rest] = Object.entries(drawnRecord.drawings);
  assert.deepEqual(strayPictures(all, kept, { drawings: Object.fromEntries(rest) }), [first[1].file]);
  // The folder of fetched icons holds the icons in use, the set's licence file, and nothing else.
  assert.deepEqual(filesUnder(SET.folder).sort(), [...kept, `${SET.folder}/license.txt`].sort());
});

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
      file: `public/icons/${token}.svg`, kind: 'icon', title, author: artist, source: url, licence: 'CC-BY-3.0', licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
      credit: creditOf(from),
    }, `${token}: its entry in data/sources.json`);
    assert.match(creditOf(from), /Recoloured .* the shape is unchanged\. Not the game's own symbol\.$/, 'the licence asks that a change is named');
  }
  assert.equal(sources.filter((asset) => asset.kind === 'icon').length, Object.keys(ICONS).length, 'the credits list the icons in use, and no others');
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

test('the drawings are the files drawn:make writes, each on the record as AI-made, with one entry on the credits page', () => {
  const { files, record, ornaments, entry, siteEntries } = made(text('src/game/theme.css'));
  // The folder holds the drawings and nothing else, and each is the file the script writes today:
  // a shape touched by hand, or a colour of the page changed without the script, fails here.
  assert.deepEqual(filesUnder(FOLDER).sort(), [...files.keys()].map((name) => `${FOLDER}/${name}`).sort());
  assert.ok(files.size > 0);
  for (const [name, written] of files) {
    const file = `${FOLDER}/${name}`;
    assert.equal(text(file), written, `${file} is not the file drawn:make writes: run "npm run drawn:make"`);
    // Its line on the record: the file, what it shows, who made it, with what, its size and its SHA-256.
    assert.deepEqual(drawnRecord.drawings[name], record[name], `${file}: its line in data/drawn.json`);
    assert.deepEqual(
      { file: record[name].file, author: record[name].author, bytes: record[name].bytes, sha256: record[name].sha256 },
      { file, author: AUTHOR, bytes: read(file).length, sha256: hash('sha256', read(file)) },
    );
    assert.ok(record[name].title.length > 0 && ['light', 'dark'].includes(record[name].theme), `${file}: what it shows, and on which page`);
    // Where it is shown: in the page, named by the style sheet, or in the browser's tab, named by the footer's line.
    assert.ok(['page', 'tab'].includes(record[name].where), `${file}: where it is shown`);
    // The file says it of itself, so the words travel with it.
    assert.ok(written.includes(`${AUTHOR} for this site`) && written.includes('Not the game\'s art.'), `${file}: the words inside the file`);
    // A drawing is shapes and colours: nothing that runs, nothing fetched from elsewhere, no picture inside it, no lettering.
    assert.doesNotMatch(written, /<script|<foreignObject|<image|<text|<use|\bon[a-z]+\s*=|href\s*=|@import|data:/i, `${file}: only shapes`);
    for (const [, address] of written.matchAll(/url\(([^)]*)\)/g)) assert.match(address, /^#[a-z]$/, `${file}: url(${address}) leads out of the file`);
  }
  assert.deepEqual(Object.keys(drawnRecord.drawings), [...files.keys()], 'data/drawn.json lists the drawings, and no other: run "npm run drawn:make"');
  // The ornaments of the style sheet are on the same record, each AI-made.
  assert.deepEqual(drawnRecord.ornaments, ornaments, 'data/drawn.json: the ornaments');
  assert.deepEqual(ornaments, ORNAMENTS.map((ornament) => ({ ...ornament, author: AUTHOR })));
  assert.deepEqual({ author: drawnRecord.author, licence: drawnRecord.licence }, { author: AUTHOR, licence: LICENCE.id });
  // They are part of the site's source: the licence of the code, and "original" as where they come from.
  assert.equal(AUTHOR, 'AI-made');
  assert.equal(LICENCE.id, game.site.licence.name, 'the licence of the code (config.ts)');
  assert.match(text('LICENSE'), /^MIT License$/m);
  assert.deepEqual({ kind: entry.kind, author: entry.author, source: entry.source, licence: entry.licence, licenceUrl: entry.licenceUrl }, { kind: 'software', author: AUTHOR, source: 'original', licence: 'MIT', licenceUrl: 'https://spdx.org/licenses/MIT.html' });
  // The credits page: one entry for all of them and one for the link preview, the ones the script writes.
  const written = [siteEntries[1], entry];
  assert.deepEqual(madeHereProblems(sources, written), []);
  assert.deepEqual(sources.filter((asset) => asset.author === AUTHOR), written);
  // The entry names every drawing and every ornament of the record, so the credits leave none out:
  // the trees, the sprig, the icon of the tab, the bar's edges, the ends of the trees.
  for (const words of ['the trees behind the top of the page', 'the sprig beside the name', 'each for the light and for the dark page', 'the icon in the browser\'s tab', 'the edges of the wooden bar', 'the ends of the trees']) {
    assert.ok(entry.credit.includes(words), `the entry of the drawings does not say "${words}"`);
  }
  assert.deepEqual(Object.values(record).map((drawing) => drawing.where), ['page', 'page', 'page', 'page', 'tab'], 'a drawing more or less: the entry\'s words above, and the sentence of the page, are about these');
  assert.equal(ornaments.length, 2, 'an ornament more or less: the entry\'s words above are about these');
  // The page says so: the sentence of the round button and of the footer (parts.tsx; e2e/theme.spec.ts reads both).
  assert.equal(game.texts.en['es.info.sentence'], 'The background and the ornaments are AI-made for this site. None of them is the game\'s art.');
  const parts = text('src/game/parts.tsx');
  assert.equal((parts.match(/t\('es\.info\.sentence'\)/g) ?? []).length, 2, 'parts.tsx shows the sentence above the search box and in the footer');
  assert.match(parts, /aboveSearch: Info,\n {2}footer: Foot,/);
  assert.match(parts, /\nfunction Foot\(\) \{\n(?: {2}.*\n)*? {6}<AiMade \/>\n/, 'the footer\'s lines have the sentence among them');
});

test('the rule fails for what is said to be made for this site and is not on the record as AI-made', () => {
  const { entry, siteEntries } = made(text('src/game/theme.css'));
  const written = [siteEntries[1], entry];
  const problems = (entries) => madeHereProblems(entries, written).join('\n');
  const but = (which, change) => sources.map((asset) => (JSON.stringify(asset) === JSON.stringify(which) ? { ...asset, ...change } : asset));
  // A drawing nobody put on the record: a third entry by that author, or an entry gone.
  assert.match(problems([...sources, { ...entry, title: 'An owl on a branch' }]), /An owl on a branch: AI-made, and not an entry that the record writes/);
  assert.match(problems(sources.filter((asset) => asset.kind !== 'software' || asset.author !== AUTHOR)), /the credits have 0 entries for "The background and the ornaments"/);
  assert.match(problems(sources.filter((asset) => asset.file !== PREVIEW.file)), /the credits have 0 entries for "Link preview picture"/);
  assert.match(problems([...sources, entry]), /the credits have 2 entries for "The background and the ornaments"/);
  // A file in public/ under that author: the record does not have it.
  assert.match(problems([...sources, { file: 'public/art/owl.webp', kind: 'art', title: 'An owl', author: AUTHOR, source: 'original', licence: 'MIT', credit: `${AUTHOR} for this site. Not the game's art.` }]), /public\/art\/owl\.webp: AI-made, and not an entry/);
  // An entry of the two, with a line that does not say what it is, or changed by hand.
  assert.match(problems(but(entry, { credit: 'The trees behind the top of the page.' })), /says "AI-made" and that it is not the game's art/);
  assert.match(problems(but(entry, { credit: `${AUTHOR} for this site.` })), /not the game's art/);
  assert.match(problems(but(entry, { licence: 'CC0-1.0' })), /not an entry that the record writes/);
  assert.match(problems(but(siteEntries[1], { credit: 'The trees and the name of the site.' })), /public\/preview\.jpg: the credit line of what is AI-made says "AI-made" and that it is not the game's art/);
  assert.match(problems(but(siteEntries[1], { title: 'A view of the valley' })), /public\/preview\.jpg: AI-made, and not an entry that the record writes/);
  // Words that say "made for this site" under a person's name, or under the site's.
  const twig = sources.find((asset) => asset.file === 'public/icons/twig.svg');
  for (const credit of ['A stick, drawn for this site', `A stick, made for ${game.site.name}`, 'Written as code for this site']) {
    assert.match(problems(but(twig, { credit })), /public\/icons\/twig\.svg: the credit line says it was made for this site and names no model/, credit);
  }
  // The icon that every page names is the site's own and says nothing of the kind.
  assert.equal(MADE_HERE.test(siteEntries[0].credit), false, siteEntries[0].credit);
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
  const css = text('src/game/theme.css');
  try {
    for (const folder of ['src/game/drawn', 'data', 'public/fonts']) mkdirSync(at(folder), { recursive: true });
    for (const file of ['src/game/make-drawn.mjs', 'src/game/theme.css', 'data/drawn.json', PREVIEW.file, PREVIEW.name.font, PREVIEW.sentence.font]) cpSync(path.join(root, file), at(file));
    const { files, entry, siteEntries } = made(css);
    const others = sources.filter((asset) => asset.author !== AUTHOR && asset.file !== SITE_ICON).slice(0, 2);
    const stale = { kind: 'software', title: 'A drawing of another day', author: AUTHOR, source: 'original', licence: 'MIT', credit: 'Gone.' };
    const icon = { file: SITE_ICON, kind: 'site', title: 'An icon of another day', author: 'Someone', source: 'https://example.org/icon.svg', licence: 'CC0-1.0', credit: 'Someone.' };
    writeFileSync(at('data/sources.json'), JSON.stringify({ assets: [others[0], stale, icon, others[1]] }));
    writeFileSync(at('src/game/drawn/owl.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    writeFileSync(at(SITE_ICON), text(`${FOLDER}/icon.svg`));
    const good = run();
    assert.equal(good.code, 0, good.said);
    assert.deepEqual(readdirSync(at('src/game/drawn')).sort(), [...files.keys()].sort(), 'the folder holds the drawings, and the stray one is gone');
    for (const [name, written] of files) assert.equal(readFileSync(at(`src/game/drawn/${name}`), 'utf8'), written, name);
    assert.equal(readFileSync(at('data/drawn.json'), 'utf8'), text('data/drawn.json'));
    assert.equal(readFileSync(at(SITE_ICON), 'utf8'), EMPTY_ICON, 'the icon that every page names is emptied');
    assert.ok(readFileSync(at(PREVIEW.file)).equals(read(PREVIEW.file)), 'the link preview is left as it is');
    assert.deepEqual(JSON.parse(readFileSync(at('data/sources.json'), 'utf8')).assets, [...siteEntries, ...others, entry], 'the site\'s two files first, the other entries as they were, and one entry for the drawings');

    // Nothing is written when the link preview would be another picture than the record describes.
    const refused = (change, words, why) => {
      const before = readFileSync(at('data/drawn.json'), 'utf8');
      writeFileSync(at(SITE_ICON), 'not written');
      change();
      const done = run();
      assert.notEqual(done.code, 0, `${why}: the script went on`);
      assert.match(done.said, words, why);
      assert.equal(readFileSync(at('data/drawn.json'), 'utf8'), before, `${why}: the record was written all the same`);
      assert.equal(readFileSync(at(SITE_ICON), 'utf8'), 'not written', `${why}: files were written all the same`);
      for (const file of ['src/game/theme.css', PREVIEW.file, PREVIEW.name.font]) cpSync(path.join(root, file), at(file));
    };
    // The words of the picture are in the ink of the light page: another ink is another picture.
    const otherInk = css.replace(/^( {2}--kit-ink: )#[0-9a-f]{6};$/m, '$1#000000;');
    assert.notEqual(otherInk, css);
    refused(() => writeFileSync(at('src/game/theme.css'), otherInk), /public\/preview\.jpg would be another picture than the one on the record/, 'a colour of the page changed');
    refused(() => cpSync(path.join(root, PREVIEW.sentence.font), at(PREVIEW.name.font)), /would be another picture than the one on the record/, 'another font for the name');
    refused(() => writeFileSync(at(PREVIEW.file), Buffer.concat([read(PREVIEW.file), Buffer.from([0])])), /public\/preview\.jpg is not the file data\/drawn\.json describes/, 'a picture that the record does not describe');
    refused(() => rmSync(at(PREVIEW.file)), /is not the file data\/drawn\.json describes/, 'no picture');
    // A page without its colour stops the script: a drawing ends in the colour of its page.
    refused(() => writeFileSync(at('src/game/theme.css'), css.replace(/^ {2}--kit-bg: #[0-9a-f]{6};\n/m, '')), /theme\.css sets no --kit-bg as #rrggbb for the light page/, 'a page without its colour');
    // And with everything as it is in the repository, it runs again.
    const again = run();
    assert.equal(again.code, 0, again.said);
    assert.equal(readFileSync(at(SITE_ICON), 'utf8'), EMPTY_ICON);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** What the site's code says of the drawings, comments left out: each line that names one, with its file. */
function drawingsInCode(files, contentOf) {
  return files.flatMap((file) =>
    contentOf(file)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !/^\s*\/\//.test(line) && /drawn\//.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
}

/**
 * Where the site's code names the icon of the page: the `<link>` of the head, or the file that every
 * page names. A drawing is one thing that may not come into the tab unsaid; any other picture is
 * another, and it has no name this test could look for. So the place is held: one line, in the
 * footer's line about what a model made.
 */
function iconInCode(files, contentOf) {
  return files.flatMap((file) =>
    contentOf(file)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !/^\s*\/\//.test(line) && /\blink\b.*\bicon\b|\bicon\b.*\blink\b|favicon|\.head\b|createElement\(\s*['"`]link/i.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
}

/** The footer's line about what a model made, as parts.tsx writes it. */
const aiMadeLine = (parts) => /\nfunction AiMade\(\) \{\n[\s\S]*?\n\}\n/.exec(parts)?.[0] ?? '';

/** What is wrong with the way the site's code puts the drawing for the tab into the page: it comes with the footer's line, and goes with it. */
function tabIconProblems(parts) {
  const problems = [];
  const code = parts.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  const line = aiMadeLine(code);
  const effect = /\n {2}useLayoutEffect\(\(\) => \{\n {4}const icon = document\.querySelector<HTMLLinkElement>\('link\[rel="icon"\]'\);\n {4}const plain = icon\?\.getAttribute\('href'\);\n {4}if \(!icon \|\| !plain\) return undefined;\n {4}icon\.setAttribute\('href', tabIcon\);\n {4}return \(\) => icon\.setAttribute\('href', plain\);\n {2}\}, \[\]\);\n/;
  if (!effect.test(line)) problems.push('the footer\'s line does not put the icon into the tab before the page is painted and take it out as it goes');
  const elsewhere = code.replace(line, '').split('\n').filter((one) => /\btabIcon\b/.test(one)).map((one) => one.trim());
  if (elsewhere.join('\n') !== "import tabIcon from './drawn/icon.svg';") problems.push(`the drawing for the tab is used outside the footer's line: ${elsewhere.join(' | ') || 'not imported'}`);
  if ((line.match(/\btabIcon\b/g) ?? []).length !== 1) problems.push('the footer\'s line names the drawing for the tab once');
  return problems;
}

test('the icon that every page names is an empty file, and the sprig comes into the browser\'s tab with the footer\'s line and goes with it', () => {
  // The kit writes the address of public/favicon.svg into the head of every page, also of the pages
  // written at build time, which do not say what a model made. So that file shows nothing, and the
  // drawing for the tab (where: "tab" on the record) is named by the footer's line alone.
  const { record, siteEntries } = made(text('src/game/theme.css'));
  assert.equal(SITE_ICON, 'public/favicon.svg');
  assert.match(headHtml(game, homeMeta(game)), new RegExp(`<link rel="icon" href="${game.site.basePath}favicon\\.svg" type="image/svg\\+xml">`), 'the icon the kit names in the head of a page');
  assert.equal(text(SITE_ICON), EMPTY_ICON, `${SITE_ICON} is not the empty file drawn:make writes: a page read without scripts would show a picture in the tab and say nothing of it`);
  assert.doesNotMatch(EMPTY_ICON, /<(?!svg )/, 'the empty icon holds no shape');
  // Its entry is the site's own, the first of the credits, and says what the file is.
  assert.deepEqual(sources[0], siteEntries[0], `the entry of ${SITE_ICON}: run "npm run drawn:make"`);
  assert.deepEqual({ kind: siteEntries[0].kind, author: siteEntries[0].author, source: siteEntries[0].source, licence: siteEntries[0].licence }, { kind: 'site', author: game.site.name, source: 'original', licence: LICENCE.id });
  assert.match(siteEntries[0].credit, /^An empty file\./);
  // No other file of public/ is the site's own work.
  assert.deepEqual(sources.filter((asset) => asset.file && OURS.some((name) => asset.author.includes(name))), [siteEntries[0]]);

  // One drawing is for the tab, and it is the one parts.tsx imports.
  const forTab = Object.entries(record).filter(([, drawing]) => drawing.where === 'tab').map(([name]) => name);
  assert.deepEqual(forTab, ['icon.svg']);
  const code = filesUnder('src/game').filter((name) => /\.tsx?$/.test(name));
  assert.deepEqual(drawingsInCode(code, text), [`src/game/parts.tsx: import tabIcon from './${FOLDER.slice('src/game/'.length)}/${forTab[0]}';`], 'the site\'s code names a drawing in one place: the import of the icon for the tab');
  const parts = text('src/game/parts.tsx');
  assert.deepEqual(tabIconProblems(parts), []);
  // And it is the one place where the site's code touches the icon of the page: whatever else set it
  // (a file of public/, a picture made in the page) would be in the tab without the sentence.
  const NAMED = "src/game/parts.tsx: const icon = document.querySelector<HTMLLinkElement>('link[rel=\"icon\"]');";
  assert.deepEqual(iconInCode(code, text), [NAMED], 'the site\'s code names the icon of the page in one place: the footer\'s line');
  assert.ok(aiMadeLine(parts).includes(NAMED.slice('src/game/parts.tsx: '.length)), 'that place is the footer\'s line about what a model made');
  // The line that sets it is the line that says so.
  assert.match(aiMadeLine(parts), /\{t\('es\.info\.sentence'\)\}/);

  // The rule fails for an icon that is set for every page, set and never taken back, or used a second time.
  const line = aiMadeLine(parts);
  const withLine = (changed) => parts.replace(line, changed);
  assert.notEqual(withLine(line.replace("    return () => icon.setAttribute('href', plain);\n", '')), parts);
  assert.match(tabIconProblems(withLine(line.replace("    return () => icon.setAttribute('href', plain);\n", ''))).join('\n'), /does not put the icon into the tab before the page is painted and take it out as it goes/);
  assert.match(tabIconProblems(withLine(line.replace('useLayoutEffect(() => {\n    const icon', 'useEffect(() => {\n    const icon'))).join('\n'), /does not put the icon into the tab before the page is painted/);
  assert.match(tabIconProblems(`${parts}\ndocument.querySelector('link[rel="icon"]')?.setAttribute('href', tabIcon);\n`).join('\n'), /used outside the footer's line/);
  // And for an icon that other code sets, whatever it is set to and however the link is found.
  const elsewhere = (added) => iconInCode(['src/game/mount.ts'], () => `${text('src/game/mount.ts')}\n${added}\n`);
  assert.deepEqual(elsewhere(''), []);
  for (const added of [
    "document.querySelector('link[rel=\"icon\"]')?.setAttribute('href', `${import.meta.env.BASE_URL}preview.jpg`);",
    "document.querySelector<HTMLLinkElement>('link[rel~=icon]')!.href = canvas.toDataURL();",
    "for (const link of document.head.querySelectorAll('link')) if (link.rel === 'icon') link.href = picture;",
    "document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: picture }));",
    "const tab = `${base}favicon.svg`;",
  ]) {
    assert.deepEqual(elsewhere(added), [`src/game/mount.ts: ${added}`], added);
  }
  assert.match(tabIconProblems(parts.replace("import tabIcon from './drawn/icon.svg';", "import tabIcon from './drawn/sprig-light.svg';")).join('\n'), /used outside the footer's line/);
  assert.match(tabIconProblems(parts.replace(line, '\n')).join('\n'), /does not put the icon into the tab/);
  assert.deepEqual(drawingsInCode(['a.tsx'], () => "// import a from './drawn/a.svg';\n/* './drawn/b.svg' */\nconst owl = new URL('./drawn/owl.svg', import.meta.url);\n"), ["a.tsx: const owl = new URL('./drawn/owl.svg', import.meta.url);"]);
});

/** The width and height of a JPEG, from its frame header. */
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
  const css = text('src/game/theme.css');
  const { files, record, siteEntries, preview, page } = made(css);
  const picture = read(PREVIEW.file);
  assert.equal(`public/${game.site.previewImage}`, PREVIEW.file, 'site.previewImage of config.ts is the picture drawn:make writes');
  assert.equal(picture.subarray(0, 3).toString('hex'), 'ffd8ff', 'a JPEG');
  assert.deepEqual(jpegSize(picture), { width: 1200, height: 630 });
  assert.deepEqual({ width: PREVIEW.width, height: PREVIEW.height }, { width: 1200, height: 630 });

  // The record: what the picture is set from, each with its SHA-256, the words, the page a browser was
  // shown and the file it saved. A drawing, a colour, a font or a word changed without the script fails here.
  assert.deepEqual(drawnRecord.preview, { ...preview, bytes: picture.length, sha256: hash('sha256', picture) }, `${PREVIEW.file} is not the picture data/drawn.json describes, or would be another today: run "npm run drawn:make"`);
  assert.equal(preview.author, AUTHOR);
  assert.equal(preview.page, hash('sha256', Buffer.from(page)));
  assert.deepEqual(preview.drawings, Object.fromEntries([PREVIEW.backdrop, PREVIEW.sprig].map((name) => [record[name].file, record[name].sha256])));
  for (const name of [PREVIEW.backdrop, PREVIEW.sprig]) assert.deepEqual({ theme: record[name].theme, where: record[name].where }, { theme: 'light', where: 'page' }, `${name}: a drawing of the light page`);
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
    ...[PREVIEW.backdrop, PREVIEW.sprig].map((name) => `image/svg+xml ${record[name].sha256}`),
  ].sort());
  assert.equal(files.get(PREVIEW.backdrop), text(`${FOLDER}/${PREVIEW.backdrop}`));
  const bare = page.replace(/data:[a-z0-9/+-]+;base64,[A-Za-z0-9+/=]+/g, 'data:');
  assert.doesNotMatch(bare, /<script|\bon[a-z]+\s*=|https?:|\/\/|@import|<link|<iframe/i, 'the page of the link preview runs nothing and asks for nothing');
  for (const [, address] of bare.matchAll(/(?:url\(|src=")([^)"]*)/g)) assert.equal(address, 'data:', `the page of the link preview names ${address}`);
  // The words are in the ink of the light page on its colour; test/theme.test.mjs holds that ink on every colour of the trees.
  assert.ok(bare.includes(`background: ${record[PREVIEW.backdrop].colours.page} url(data:)`) && bare.includes(`color: ${record[PREVIEW.sprig].colours.stalk};`), 'the colours of the light page');

  // Another colour of the page is another page for the browser, so another picture: the record fails then.
  for (const name of ['--kit-bg', '--kit-ink']) {
    const other = css.replace(new RegExp(`^( {2}${name}: )#[0-9a-f]{6};$`, 'm'), '$1#123456;');
    assert.notEqual(made(other).preview.page, preview.page, `${name} changed, and the page of the link preview is the same`);
  }

  // The credits: its entry is the second, AI-made, and says what it is made of.
  assert.deepEqual(sources[1], siteEntries[1], `the entry of ${PREVIEW.file}: run "npm run drawn:make"`);
  assert.deepEqual({ file: siteEntries[1].file, kind: siteEntries[1].kind, author: siteEntries[1].author, source: siteEntries[1].source, licence: siteEntries[1].licence }, { file: PREVIEW.file, kind: 'site', author: AUTHOR, source: 'original', licence: LICENCE.id });
  assert.match(siteEntries[1].credit, /^AI-made for this site: .* Not the game's art\.$/);
});

/** A value's parts between the commas that stand outside brackets. */
function layers(value) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < value.length; at += 1) {
    if (value[at] === '(') depth += 1;
    else if (value[at] === ')') depth -= 1;
    else if (value[at] === ',' && depth === 0) {
      parts.push(value.slice(from, at).trim());
      from = at + 1;
    }
  }
  return [...parts, value.slice(from).trim()];
}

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

/**
 * The declarations of a style sheet that make a shape instead of colouring
 * and rounding a box, each with its rule and the reason. These are the forms
 * this test knows; the rule (a drawing is on the record) is wider than the list.
 */
function drawnInStyles(css) {
  const found = [];
  for (const { selector, body } of rulesOf(css)) {
    for (const [, property, raw] of body.matchAll(/(?<=^|;)\s*([\w-]+)\s*:\s*([^;]+?)\s*(?=;|$)/g)) {
      const value = raw.replace(/\s+/g, ' ');
      const say = (why) => found.push({ selector, property, value, why });
      // A colour mixed with "transparent" is one colour; a border that is transparent is a missing side.
      const colours = value.replace(/color-mix\([^()]*(\([^()]*\)[^()]*)*\)/g, 'a-colour');
      if (/^(-webkit-)?(clip-path|mask(-[a-z-]+)?|shape-outside|offset-path|border-image(-[a-z]+)?)$/.test(property)) say('a cut-out, a mask or a picture for a border');
      if (/^(transform|rotate|scale)$/.test(property)) say('a turned, slanted or stretched box');
      if (/polygon\(|path\(|rotate\(|skew[XY]?\(|matrix\(|data:image/.test(value)) say('a shape or a picture written into the value');
      if (/(radial|conic)-gradient\(|repeating-[a-z]+-gradient\(/.test(value)) say('a round gradient or a pattern');
      if (/gradient\(/.test(value)) say('a gradient');
      if (/^border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?$/.test(property) && /\btransparent\b/.test(colours)) say('a side that is not there: the way a triangle is made');
      if (/^border-(top|right|bottom|left|block-start|block-end|inline-start|inline-end)-color$/.test(property)) say('one side in a colour of its own');
      if (/^border-(color|style)$/.test(property) && colours.split(' ').length > 1) say('sides that differ');
      // A line above and below a box, or on one side of it, is a box with lines. Sides of two widths are the way a wedge is made.
      if (property === 'border-width' && new Set(value.split(' ').filter((width) => !/^0([a-z%]*)$/.test(width))).size > 1) say('sides that differ');
      if (/^(width|height|inline-size|block-size)$/.test(property) && /^0([a-z%]*)$/.test(value)) say('a box without a size, which only its borders or shadows can fill');
      if (/^(box-shadow|text-shadow)$/.test(property) && layers(value).length > 1) say('more than one shadow');
      if (/drop-shadow\(.*drop-shadow\(/.test(value)) say('more than one shadow');
      if (/^background(-image)?$/.test(property) && layers(value).length > 1) say('several backgrounds laid over each other');
      if (/^border(-(top|bottom)-(left|right))?-radius$/.test(property) && (value.includes('/') || (value.split(' ').length > 1 && value.includes('%')))) say('corners rounded unevenly, by parts of the box');
      if (property === 'content' && /url\(|gradient\(/.test(value)) say('a picture in place of text');
    }
  }
  return found;
}

/** The ornaments a style sheet draws, as the record names one: its rule and its property. */
const ornamentsIn = (css) => [...new Set(drawnInStyles(css).map(({ selector, property }) => `${selector} { ${property} }`))].sort();
const onRecord = (ornaments) => ornaments.map(({ selector, property }) => `${selector} { ${property} }`).sort();

/** The pictures a style sheet names, fonts aside: the address as it is written, without its quotes. */
const picturesNamed = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*['"]?([^'")]*)['"]?\s*\)/g)].map((match) => match[1]).filter((address) => !address.startsWith('/fonts/'));

test('the site\'s own code draws nothing, and its style sheet what is on the record as AI-made and nothing else', () => {
  // What the browser gets from src/game/: the components, the mount, the style sheet, the drawings. A
  // drawing in the code (an inline SVG, a canvas, a picture as a data address) would be a picture that no
  // record has: the drawings are files, written by drawn:make. A word, a letter or a box that is only
  // coloured and rounded is no drawing. The import scripts (*.mjs) are not shipped.
  // An element is its name with an attribute or its end after it: "<path to the folder>" in a comment is none.
  const drawn = /<(svg|path|circle|ellipse|rect|line|polyline|polygon|canvas)(\s+[\w:-]+=|\s*\/?>)|getContext\(|createElementNS|data:image/;
  for (const [line, is] of [['<path d="M0 0h1v1z"/>', true], ['<svg viewBox="0 0 1 1">', true], ['<canvas ref={place} />', true], [' * npm run data:pull -- <path to everdell-data>', false]]) {
    assert.equal(drawn.test(line), is, line);
  }
  const code = filesUnder('src/game').filter((name) => /\.tsx?$/.test(name));
  assert.ok(code.includes('src/game/parts.tsx') && code.includes('src/game/Site.tsx'));
  for (const file of code) {
    const lines = text(file).split('\n').filter((line) => drawn.test(line));
    assert.deepEqual(lines, [], `${file}: a drawing in the code`);
  }
  const css = text('src/game/theme.css');
  // The forms of a drawing the test knows, each tried on a rule of its own; then plain styling, which is none.
  const cases = [
    ['a turned box with two borders (an arrowhead)', '.a::before { width: 6px; height: 6px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(-45deg); }'],
    ['a triangle from one coloured border', '.a { width: 0; height: 0; border: 6px solid transparent; border-top-color: currentColor; }'],
    ['a triangle, the sides written out', '.a { border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 9px solid currentColor; }'],
    ['one side of another colour', '.a { border: 4px solid; border-top-color: red; }'],
    ['four colours on four sides', '.a { border-color: red blue red blue; }'],
    ['sides of two widths', '.a { border-style: solid; border-width: 1px 6px; }'],
    ['a wedge from four widths', '.a { border-style: solid; border-width: 0 6px 9px 6px; }'],
    ['a box without a size', '.a { height: 0; }'],
    ['a shape from several shadows', '.a { box-shadow: 4px 0 currentColor, 8px 0 currentColor, 0 4px currentColor, 0 8px currentColor; }'],
    ['a shape from the shadows of a character', '.a { text-shadow: 4px 0 currentColor, 8px 0 currentColor; }'],
    ['a cut-out', '.a { clip-path: polygon(50% 0, 100% 100%, 0 100%); }'],
    ['a mask', '.a { -webkit-mask: url(a.svg); }'],
    ['a turn', '.a { rotate: 45deg; }'],
    ['a slant', '.a { transform: skewX(20deg); }'],
    ['a round gradient', '.a { background: radial-gradient(circle, red 40%, transparent 41%); }'],
    ['a pattern of stripes', '.a { background-image: repeating-linear-gradient(45deg, red 0 2px, transparent 2px 6px); }'],
    ['a gradient cut hard into two fields', '.a { background: linear-gradient(90deg, red 50%, blue 50%); }'],
    ['a gradient that fades', ':root { --kit-bg-image: linear-gradient(180deg, #ead9b4 0, rgb(234 217 180 / 0) 220px); }'],
    ['several backgrounds laid over each other', '.a { background: url(a.png), url(b.png); }'],
    ['a leaf from uneven corners', '.a { border-radius: 0 100% 0 100%; }'],
    ['a picture as a data address', ".a { background-image: url('data:image/svg+xml,<svg/>'); }"],
    ['a picture in place of the text', '.a::before { content: url(a.svg); }'],
    ['a border made of a picture', '.a { border-image: url(a.png) 30 round; }'],
    ['the edges of a bar, inside a rule for wide screens', '@media (min-width: 600px) { .a::before { box-shadow: inset 0 1px 0 white, inset 0 -3px 0 black, 0 3px 10px gray; } }'],
  ];
  for (const [what, rule] of cases) assert.notDeepEqual(drawnInStyles(rule), [], `not seen as a drawing: ${what}`);
  const plain = [
    '.es-swatch { display: inline-block; width: 0.85em; height: 0.85em; border: 1.5px solid color-mix(in srgb, currentColor 45%, transparent); border-radius: 50%; background: var(--es-swatch, transparent); }',
    '.a { min-width: 0; min-height: 40px; border-bottom: 1px solid var(--kit-line); border-radius: 8px 8px 0 0; box-shadow: 0 0 0 1.5px var(--kit-accent); }',
    ".a::before { content: '+' / ''; width: 0.6em; line-height: 1; }",
    // A round button with a letter, the sheet it opens, a bar of one colour with a line around it: boxes that are coloured and rounded.
    '.a { width: 44px; height: 44px; border: 2px solid var(--kit-line); border-radius: 50%; background: var(--kit-raised); font-style: italic; }',
    '.a { position: absolute; top: calc(100% + 8px); right: 0; border-radius: 14px; box-shadow: 0 12px 32px rgb(0 0 0 / 0.35); }',
    ".a::before { content: ''; position: absolute; inset: 0 16px; border: 1px solid var(--es-wood-dark); border-radius: 14px; background: var(--es-wood); }",
    '.a { border-top: 1px solid color-mix(in srgb, var(--es-on-wood) 30%, transparent); border-radius: 14px 14px 0 0; }',
    // A line above a box and under it, the sides left out: the widths are one width and none.
    '.a { border-style: solid; border-width: 1px 0; border-color: var(--kit-line); }',
    '.a { border-style: solid; border-width: 0 0 2px; }',
    // A drawing that is a file is named, not written: the test of the names below looks at it.
    ":root[data-es-ai-said] { --kit-bg-image: url('./drawn/backdrop-light.svg'); } .a::after { background: var(--es-sprig) center / contain no-repeat; }",
    '@media (min-width: 720px) { .a:hover { border-color: var(--kit-accent); } }',
    '/* transform: rotate(45deg); clip-path: none */ .a { color: red; }',
  ];
  for (const rule of plain) assert.deepEqual(drawnInStyles(rule), [], `plain styling taken for a drawing: ${rule}`);
  assert.deepEqual(rulesOf('@media (min-width: 1px) { .a,\n.b { color: red; } } .c { width: 0 }').map((rule) => rule.selector), ['.a, .b', '.c']);

  // What the style sheet draws itself is on the record, each ornament by its rule and its property, and
  // the record has no ornament the style sheet does not draw.
  assert.ok(drawnRecord.ornaments.length > 0 && drawnRecord.ornaments.every((ornament) => ornament.author === AUTHOR && ornament.title), 'each ornament of the record says what it is, and that it is AI-made');
  assert.deepEqual(ornamentsIn(css), onRecord(drawnRecord.ornaments), 'src/game/theme.css draws what data/drawn.json does not have, or the record has what the style sheet does not draw: name the rule in ORNAMENTS of make-drawn.mjs and run "npm run drawn:make" (CLAUDE.md, "What may be shown")');
  // The rule fails for an ornament that is added without its line on the record, in every form above.
  for (const [what, rule] of cases) assert.notDeepEqual(ornamentsIn(`${css}\n${rule}`), onRecord(drawnRecord.ornaments), `drawn and not missed on the record: ${what}`);
  assert.notDeepEqual(ornamentsIn(css), onRecord(drawnRecord.ornaments.slice(1)), 'an ornament taken off the record');
  assert.notDeepEqual(ornamentsIn(css), onRecord([...drawnRecord.ornaments, { selector: '.kit-footer', property: 'box-shadow' }]), 'an ornament on the record that the style sheet does not draw');

  // The pictures the style sheet names: the drawings of the record that are shown in the page, every one
  // of them and no other picture. The icon for the tab is named by the footer's line (parts.tsx), and
  // the icon that every page names is not a picture of the style sheet's.
  const named = picturesNamed(css);
  const recorded = Object.entries(drawnRecord.drawings).filter(([, drawing]) => drawing.where === 'page').map(([name]) => `./drawn/${name}`);
  assert.deepEqual([...named].sort(), [...recorded].sort(), 'theme.css names a picture that is not on the record as a drawing of the page, or leaves such a drawing unused');
  assert.equal(recorded.length, 4);
  for (const address of recorded) assert.ok(hasFile(`src/game/${address.slice(2)}`), address);
  assert.deepEqual(picturesNamed(".a { background: url( \"./drawn/owl.svg\" ) } /* url('x.png') */ @font-face { src: url('/fonts/a.woff2') }"), ['./drawn/owl.svg']);
});

/** The mark on the page's root while the footer's line about what a model made is in the page (parts.tsx). */
const SAID = 'data-es-ai-said';
const said = (selector) => selector.split(',').every((one) => one.trim().startsWith(`:root[${SAID}]`));

/** The rules of a style sheet that name a drawing and are not kept to a page that the footer's line has marked. */
const namedUnsaid = (css) => rulesOf(css).filter(({ body }) => /url\(\s*['"]?\.\/drawn\//.test(body)).map(({ selector }) => selector).filter((selector) => !said(selector));

/** The classes a selector names. */
const classesIn = (selector) => [...selector.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);

test('a drawing shows where the page says what a model made and nowhere else: the footer\'s line marks the page, and the style sheet names the drawings for a marked page only', () => {
  // The sentence is a part of the kit's footer, which the kit's script draws. A page as the build wrote
  // it (what a visitor without scripts reads) has no place for it, so it must show no drawing either:
  // a drawing that a rule names for every page would stand there unsaid.
  const css = text('src/game/theme.css');
  assert.deepEqual(namedUnsaid(css), [], `src/game/theme.css names a drawing in a rule that does not begin with :root[${SAID}]: it would show on a page without the sentence (CLAUDE.md, "What may be shown")`);
  assert.ok(rulesOf(css).some(({ selector, body }) => said(selector) && body.includes('./drawn/')), 'the rules that name the drawings');
  // The rule fails for a drawing named for every page, for one of two selectors unmarked, and inside a rule for wide screens.
  assert.deepEqual(namedUnsaid(":root { --kit-bg-image: url('./drawn/backdrop-light.svg'); }"), [':root']);
  assert.deepEqual(namedUnsaid(`:root[${SAID}], :root[data-theme='dark'] { --es-sprig: url(./drawn/sprig-dark.svg); }`), [`:root[${SAID}], :root[data-theme='dark']`]);
  assert.deepEqual(namedUnsaid('@media (min-width: 600px) { body { background-image: url("./drawn/backdrop-dark.svg"); } }'), ['body']);
  assert.deepEqual(namedUnsaid(`:root[${SAID}][data-theme='dark'] { --kit-bg-image: url('./drawn/backdrop-dark.svg'); } @font-face { src: url('/fonts/a.woff2'); }`), []);

  // The mark is the line's own: it is put on before the page is painted and taken off with the line,
  // and nothing else in the site's code sets it.
  const parts = text('src/game/parts.tsx');
  const line = /\nfunction AiMade\(\) \{\n[\s\S]*?\n\}\n/.exec(parts)?.[0] ?? '';
  assert.match(line, /useLayoutEffect\(\(\) => \{\n {4}const root = document\.documentElement;\n {4}root\.dataset\.esAiSaid = '';\n {4}return \(\) => \{\n {6}delete root\.dataset\.esAiSaid;\n {4}\};\n {2}\}, \[\]\);/, 'the line marks the root while it is in the page');
  assert.match(line, /\{t\('es\.info\.sentence'\)\}/, 'the line that marks the page is the sentence');
  assert.equal('esAiSaid'.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), SAID.slice('data-'.length), 'the name of the mark in the code and in the style sheet');
  // What the browser gets from src/game/ (the record's script names the mark in an ornament's rule, and is not shipped).
  for (const file of filesUnder('src/game').filter((name) => /\.tsx?$/.test(name))) {
    const code = file === 'src/game/parts.tsx' ? text(file).replace(line, '') : text(file);
    assert.doesNotMatch(code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /esAiSaid|data-es-ai-said/, `${file} sets the mark of the footer's line`);
  }

  // The pages written at build time: none has the sentence, so none may show an ornament either. An
  // ornament is kept to a marked page, or it stands on a part that only the kit's script draws.
  const credits = creditsBody(game, sources.map(({ title, author, licence, credit }) => ({ title, author, licence, credit })));
  const written = [['the front page and 404.html', homeBody(game)], ['the credits', credits], ...loadCards().map((card) => [`the page of ${card.id}`, cardBody(game, card)])];
  const sentence = game.texts.en['es.info.sentence'];
  for (const [page, html] of written) assert.ok(!html.includes(sentence), `${page} says what a model made: then it may show the drawings, and this test and the mark change together`);
  const unsaid = (ornaments, pages) => ornaments.filter(({ selector }) => !said(selector) && (classesIn(selector).length === 0 || pages.some(([, html]) => classesIn(selector).every((name) => new RegExp(`class="[^"]*\\b${name}\\b`).test(html))))).map(({ selector }) => selector);
  assert.deepEqual(unsaid(drawnRecord.ornaments, written), [], 'an ornament on a page written at build time, which does not say what a model made');
  assert.ok(drawnRecord.ornaments.some(({ selector }) => said(selector)) && drawnRecord.ornaments.some(({ selector }) => !said(selector)), 'both kinds are on the record');
  assert.deepEqual(unsaid([{ selector: '.kit-static h1::after' }, { selector: 'body' }, { selector: `:root[${SAID}] body` }, { selector: '.kit-searchbar::before' }], [['a page', '<main class="kit-page kit-static"><h1>Farm</h1></main>']]), ['.kit-static h1::after', 'body']);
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
