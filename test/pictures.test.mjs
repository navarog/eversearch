// Every picture a visitor is served says who made it: a person, or a model.
//
// A picture that a person made is someone else's work, taken as it is: the
// symbols in card text are icons of an open set, each by a named artist; the
// small pictures are old book illustrations; the site icon and the
// link-preview picture are made from one of them by a script that redraws
// nothing. A picture that a model made is AI-made, and the site may show it
// when its record says so and the page says so (README.md, "The pictures").
// A drawing written as code is such a picture (an SVG, a canvas), and so is an
// ornament: what a style rule draws beyond colouring and rounding a box. The
// site has four such drawings and two such ornaments, written by
// `npm run drawn:make` and by src/game/theme.css. These tests hold that:
//   - every file in public/ is credited to someone who is not this site, with
//     an address it came from and an open licence;
//   - no other picture file is in the repository, but for the icons as they
//     were fetched and the drawings that are on the record;
//   - each icon is the set's file, fetched and logged, with one colour given
//     to it and its shape untouched;
//   - the site icon holds the header picture's own file;
//   - each drawing is the file its script writes, and is on the record as
//     AI-made (data/drawn.json), with one entry for all of them on the
//     credits page (data/sources.json) and the sentence about them in the
//     page's texts;
//   - the style sheet names those drawings and no other picture of its own,
//     and what it draws itself is an ornament of the record, each found and
//     no other. The forms of a drawing that the test knows are listed in
//     `drawnInStyles`; the rule is wider than that list: a shape made in a
//     way the test does not know is a drawing all the same, and goes on the
//     record;
//   - a drawing or an ornament shows where the page says what a model made
//     and nowhere else: the footer's line marks the page while it is in it,
//     and the style sheet names the drawings for a marked page only;
//   - the site's own code draws nothing: no SVG, no canvas.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { cardBody, creditsBody, homeBody } from '../src/kit/core/pages.ts';
import { PREVIEW_IMAGE } from '../src/game/art-site.ts';
import { EMPTY_ICON, PREVIEW, SLOT, WINDOW, pictureIn } from '../src/game/import-art-site.mjs';
import { ICONS, SET, creditOf, fetchedLines, recolour, shapeOf } from '../src/game/import-icons.mjs';
import { AUTHOR, FOLDER, LICENCE, ORNAMENTS, made } from '../src/game/make-drawn.mjs';

const game = await loadGame();
const sources = readJson('data/sources.json').assets;
const art = readJson('src/game/art.json');
const artPack = readJson('data/art-pack.json');
const artSite = readJson('data/art-site.json');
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
 * author. The one file that may be the site's own is a picture with nothing
 * in it (the icon of a site without pictures).
 */
function creditProblems(files, entries, contentOf) {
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
 * The drawings have one entry between them, the one drawn:make writes (`written`): another entry
 * by that author is a picture the record of the drawings does not have, and the sentence on the page
 * does not speak of.
 */
function madeHereProblems(entries, written) {
  const problems = [];
  for (const entry of entries) {
    const who = entry.file ?? entry.title;
    const line = String(entry.credit ?? '');
    if (entry.author !== AUTHOR) {
      if (MADE_HERE.test(line)) problems.push(`${who}: the credit line says it was made for this site and names no model ("${line}"): what a model made is ${AUTHOR}, and says so`);
      continue;
    }
    if (!line.includes(AUTHOR) || !/[Nn]o(t|ne of them is) the game's art/.test(line)) problems.push(`${who}: the credit line of what is ${AUTHOR} says "${AUTHOR}" and that it is not the game's art`);
    if (JSON.stringify(entry) !== JSON.stringify(written)) problems.push(`${who}: ${AUTHOR}, and not the entry of the drawings on the record (data/drawn.json): run "npm run drawn:make", or put the picture on the record first`);
  }
  if (!entries.some((entry) => entry.author === AUTHOR)) problems.push(`the credits have no entry for the drawings: run "npm run drawn:make"`);
  return problems;
}

const publicFiles = filesUnder('public');

test('every file in public/ is someone else\'s work: an author who is not this site, the address it came from, an open licence', () => {
  assert.ok(owner, 'LICENSE names the owner of the site');
  assert.deepEqual(creditProblems(publicFiles, sources, text), []);
  // Each kind of picture is there, so the rule above has looked at one.
  for (const folder of ['public/icons/', 'public/fonts/']) assert.ok(publicFiles.some((file) => file.startsWith(folder)), folder);
});

test('the rule fails for a picture without an entry, and for an entry that says "drawn for this site"', () => {
  const icon = 'public/icons/twig.svg';
  const entry = sources.find((asset) => asset.file === icon);
  const but = (change) => sources.map((asset) => (asset === entry ? { ...entry, ...change } : asset));
  // A picture nobody is credited for.
  assert.match(creditProblems([...publicFiles, 'public/icons/leaf.svg'], sources, text).join('\n'), /^public\/icons\/leaf\.svg: 0 entries in data\/sources\.json \(a picture without its credit\)$/);
  assert.match(creditProblems(publicFiles, sources.filter((asset) => asset !== entry), text).join('\n'), /^public\/icons\/twig\.svg: 0 entries/);
  // A credit line that says so, with the site's name and without it.
  assert.match(creditProblems(publicFiles, but({ credit: `A stick, drawn for ${game.site.name}` }), text).join('\n'), /the credit line says the file was drawn for this site/);
  assert.match(creditProblems(publicFiles, but({ credit: 'A stick, drawn for this site' }), text).join('\n'), /drawn for this site/);
  // The site, or its owner, as the author; "original" as the source; a licence that is not open.
  assert.match(creditProblems(publicFiles, but({ author: owner }), text).join('\n'), /the author is this site/);
  assert.match(creditProblems(publicFiles, but({ author: game.site.name }), text).join('\n'), /the author is this site/);
  assert.match(creditProblems(publicFiles, but({ source: 'original' }), text).join('\n'), /the source is "original"/);
  assert.match(creditProblems(publicFiles, but({ licence: 'CC-BY-SA-4.0' }), text).join('\n'), /not on the list of open licences/);
  assert.match(creditProblems(publicFiles, but({ credit: 'An icon, CC BY 3.0' }), text).join('\n'), /does not name the author/);
  // An empty picture is nobody's work; a picture with something in it is.
  const empty = { file: 'public/favicon.svg', author: game.site.name, source: 'original', licence: 'CC0-1.0', credit: 'An empty file.' };
  assert.deepEqual(creditProblems(['public/favicon.svg'], [empty], () => EMPTY_ICON), []);
  assert.match(creditProblems(['public/favicon.svg'], [empty], () => '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>\n').join('\n'), /the author is this site/);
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
  const { files, record, ornaments, entry } = made(text('src/game/theme.css'));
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
  // The credits page: one entry for all of them, the one the script writes.
  assert.deepEqual(madeHereProblems(sources, entry), []);
  assert.deepEqual(sources.filter((asset) => asset.author === AUTHOR), [entry]);
  // The page says so: the sentence of the round button and of the footer (parts.tsx; e2e/theme.spec.ts reads both).
  assert.equal(game.texts.en['es.info.sentence'], 'The background and the ornaments are AI-made for this site. None of them is the game\'s art.');
  const parts = text('src/game/parts.tsx');
  assert.equal((parts.match(/t\('es\.info\.sentence'\)/g) ?? []).length, 2, 'parts.tsx shows the sentence above the search box and in the footer');
  assert.match(parts, /aboveSearch: Info,\n {2}footer: Foot,/);
  assert.match(parts, /\nfunction Foot\(\) \{\n(?: {2}.*\n)*? {6}<AiMade \/>\n/, 'the footer\'s lines have the sentence among them');
});

test('the rule fails for what is said to be made for this site and is not on the record as AI-made', () => {
  const { entry } = made(text('src/game/theme.css'));
  const but = (change) => sources.map((asset) => (asset === sources.find((one) => one.author === AUTHOR) ? { ...asset, ...change } : asset));
  // A drawing nobody put on the record: a second entry by that author, or the entry gone.
  assert.match(madeHereProblems([...sources, { ...entry, title: 'An owl on a branch' }], entry).join('\n'), /An owl on a branch: AI-made, and not the entry of the drawings on the record/);
  assert.match(madeHereProblems(sources.filter((asset) => asset.author !== AUTHOR), entry).join('\n'), /the credits have no entry for the drawings/);
  // A file in public/ under that author: the record of the drawings does not have it.
  assert.match(madeHereProblems([...sources, { file: 'public/art/owl.webp', kind: 'art', title: 'An owl', author: AUTHOR, source: 'original', licence: 'MIT', credit: `${AUTHOR} for this site. Not the game's art.` }], entry).join('\n'), /public\/art\/owl\.webp: AI-made, and not the entry/);
  // The entry itself, with a line that does not say what it is, or changed by hand.
  assert.match(madeHereProblems(but({ credit: 'The trees behind the top of the page.' }), entry).join('\n'), /says "AI-made" and that it is not the game's art/);
  assert.match(madeHereProblems(but({ credit: `${AUTHOR} for this site.` }), entry).join('\n'), /not the game's art/);
  assert.match(madeHereProblems(but({ licence: 'CC0-1.0' }), entry).join('\n'), /not the entry of the drawings on the record/);
  // Words that say "made for this site" under a person's name, or under the site's.
  const twig = sources.find((asset) => asset.file === 'public/icons/twig.svg');
  for (const credit of ['A stick, drawn for this site', `A stick, made for ${game.site.name}`, 'Written as code for this site']) {
    assert.match(madeHereProblems(sources.map((asset) => (asset === twig ? { ...twig, credit } : asset)), entry).join('\n'), /public\/icons\/twig\.svg: the credit line says it was made for this site and names no model/, credit);
  }
});

test('drawn:make writes what is in the repository, and takes away a drawing it does not know', () => {
  // A scratch site: the script, the style sheet, a credits file with two entries. Nothing is written into this repository.
  const dir = mkdtempSync(path.join(tmpdir(), 'drawn-make-'));
  const at = (file) => path.join(dir, file);
  try {
    for (const folder of ['src/game/drawn', 'data']) mkdirSync(at(folder), { recursive: true });
    for (const file of ['src/game/make-drawn.mjs', 'src/game/theme.css']) cpSync(path.join(root, file), at(file));
    const others = sources.filter((asset) => asset.author !== AUTHOR).slice(0, 2);
    const stale = { kind: 'software', title: 'A drawing of another day', author: AUTHOR, source: 'original', licence: 'MIT', credit: 'Gone.' };
    writeFileSync(at('data/sources.json'), JSON.stringify({ assets: [others[0], stale, others[1]] }));
    writeFileSync(at('src/game/drawn/owl.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const run = spawnSync(process.execPath, [at('src/game/make-drawn.mjs')], { encoding: 'utf8' });
    assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
    const { files, entry } = made(text('src/game/theme.css'));
    assert.deepEqual(readdirSync(at('src/game/drawn')).sort(), [...files.keys()].sort(), 'the folder holds the drawings, and the stray one is gone');
    for (const [name, written] of files) assert.equal(readFileSync(at(`src/game/drawn/${name}`), 'utf8'), written, name);
    assert.equal(readFileSync(at('data/drawn.json'), 'utf8'), text('data/drawn.json'));
    assert.deepEqual(JSON.parse(readFileSync(at('data/sources.json'), 'utf8')).assets, [...others, entry], 'the other entries as they were, and one entry for the drawings');
    // A page without its colour stops the script: a drawing ends in the colour of its page.
    writeFileSync(at('src/game/theme.css'), text('src/game/theme.css').replace(/^ {2}--kit-bg: #[0-9a-f]{6};\n/m, ''));
    const without = spawnSync(process.execPath, [at('src/game/make-drawn.mjs')], { encoding: 'utf8' });
    assert.notEqual(without.status, 0);
    assert.match(without.stderr, /theme\.css sets no --kit-bg as #rrggbb for the light page/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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

test('the site icon and the link-preview picture are the header picture, and nothing is redrawn', () => {
  const header = artPack.slots[SLOT];
  const icon = text('public/favicon.svg');
  const iconEntry = sources.find((asset) => asset.file === 'public/favicon.svg');
  const previewEntries = sources.filter((asset) => (asset.file ?? '').startsWith('public/preview.'));
  assert.equal(game.site.previewImage, PREVIEW_IMAGE, 'config.ts takes the preview picture from art-site.ts');
  if (!header) {
    // A site without pictures (art:pull -- --none, then art:site -- --none): an empty icon and no preview.
    assert.equal(icon, EMPTY_ICON, 'run "npm run art:site -- --none"');
    assert.equal(PREVIEW_IMAGE, undefined);
    assert.deepEqual(previewEntries, []);
    assert.equal(publicFiles.some((file) => file.startsWith('public/preview.')), false);
    assert.deepEqual({ slot: artSite.slot, pack: artSite.pack, icon: artSite.icon, preview: artSite.preview }, { slot: null, pack: null, icon: { file: 'public/favicon.svg', picture: null, written: hash('sha256', icon) }, preview: null });
    return;
  }
  assert.equal(art.slots[SLOT].file, header.file);
  assert.deepEqual(artSite.pack, { repository: artPack.pack.repository, commit: artPack.pack.commit }, 'made from another state of the pack than the pictures: run "npm run art:site" again');
  const picture = read(`public/art/${header.file}`);
  const credited = sources.find((asset) => asset.file === `public/art/${header.file}`);

  // The icon holds the header picture's file, byte for byte, and shows one square part of it.
  const held = pictureIn(icon);
  assert.ok(held, 'public/favicon.svg is not an icon written by art:site');
  assert.ok(held.bytes.equals(picture), `the picture inside the icon is not public/art/${header.file}`);
  assert.deepEqual(held.window, { x: WINDOW.x, y: WINDOW.y, width: WINDOW.size, height: WINDOW.size });
  assert.ok(WINDOW.x >= 0 && WINDOW.y >= 0 && WINDOW.x + WINDOW.size <= 160 && WINDOW.y + WINDOW.size <= 160, 'the window lies inside the picture');
  assert.equal((icon.match(/<(?!\/|svg |image |!--)/g) ?? []).length, 0, 'nothing but the picture is in the icon');
  assert.deepEqual(artSite.icon, { file: 'public/favicon.svg', picture: `public/art/${header.file}`, sha1: header.sha1, window: WINDOW, written: hash('sha256', icon) });

  // The preview: a JPEG of 1200 by 630, the file the script wrote.
  assert.equal(PREVIEW_IMAGE, PREVIEW.file);
  const preview = read(`public/${PREVIEW.file}`);
  assert.deepEqual(jpegSize(preview), { width: PREVIEW.width, height: PREVIEW.height });
  assert.equal(artSite.preview.written, hash('sha256', preview), `public/${PREVIEW.file} is not the file art:site wrote`);
  assert.deepEqual({ ...artSite.preview, written: '', picture: { ...artSite.preview.picture, sha1: '' } }, {
    file: `public/${PREVIEW.file}`, picture: { sha1: '', size: 640, shown: PREVIEW.height }, width: PREVIEW.width, height: PREVIEW.height, field: PREVIEW.field, written: '',
  });
  assert.match(artSite.preview.picture.sha1, /^[0-9a-f]{40}$/);

  // Both are credited as the picture is: the artist, the page of the book, public domain.
  assert.equal(previewEntries.length, 1);
  for (const entry of [iconEntry, previewEntries[0]]) {
    assert.deepEqual(
      { kind: entry.kind, author: entry.author, source: entry.source, licence: entry.licence, licenceUrl: entry.licenceUrl },
      { kind: 'site', author: header.artist, source: credited.source, licence: 'Public-Domain', licenceUrl: credited.licenceUrl },
      entry.file,
    );
    assert.ok(entry.credit.startsWith(`${header.credit}. `), `${entry.file}: the credit line begins with the picture's`);
    assert.match(entry.credit, /Nothing is redrawn\. Decoration only: not the game's art\.$/, entry.file);
  }
  assert.equal(previewEntries[0].file, `public/${PREVIEW.file}`);
});

// The larger file of the header picture is in the picture pack, not here. With the pack at hand
// (EVERDELL_ART names its folder) the record is read against it, at the commit the record names.
const packFolder = process.env.EVERDELL_ART;
test('with the picture pack at hand: the preview shows the pack\'s larger file of the header picture', { skip: packFolder && artPack.slots[SLOT] ? false : 'set EVERDELL_ART to the folder of the picture pack' }, () => {
  const show = (file) => execFileSync('git', ['-C', packFolder, 'show', `${artSite.pack.commit}:${file}`], { maxBuffer: 256 * 1024 * 1024 });
  const picture = JSON.parse(show('manifest.json').toString('utf8')).entries.find((entry) => entry.id === artPack.slots[SLOT].entry).picture;
  assert.equal(picture.sha1.small, artPack.slots[SLOT].sha1, 'the header picture');
  assert.equal(picture.sha1.large, artSite.preview.picture.sha1, 'the larger file of the same picture');
  assert.equal(hash('sha1', show(picture.files.large)), artSite.preview.picture.sha1);
  assert.equal(picture.fetched.sha256, artPack.slots[SLOT].from.sha256, 'cut from the same fetched book file');
});

test('art:site -- --none leaves an empty icon and no preview, and only once the pictures are gone', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'art-site-'));
  const at = (file) => path.join(dir, file);
  const run = () => {
    const done = spawnSync(process.execPath, [at('src/game/import-art-site.mjs'), '--none'], { encoding: 'utf8' });
    return { code: done.status, said: `${done.stdout}${done.stderr}` };
  };
  try {
    for (const folder of ['src/game', 'data', 'public']) mkdirSync(at(folder), { recursive: true });
    cpSync(path.join(root, 'src/game/import-art-site.mjs'), at('src/game/import-art-site.mjs'));
    const title = sources[0].title;
    const assets = [
      { file: 'public/favicon.svg', kind: 'site', title, author: 'An Artist', source: 'https://archive.org/details/book/page/n4', licence: 'Public-Domain', credit: 'An Artist, A Book (1900).' },
      { file: 'public/preview.jpg', kind: 'site', title: 'Link preview picture', author: 'An Artist' },
      { kind: 'software', title: 'React' },
    ];
    writeFileSync(at('data/sources.json'), JSON.stringify({ assets }));
    writeFileSync(at('public/favicon.svg'), text('public/favicon.svg'));
    writeFileSync(at('public/preview.jpg'), 'a picture');
    // While the header picture is in place, the icon is not emptied.
    writeFileSync(at('data/art-pack.json'), JSON.stringify({ pack: {}, slots: { [SLOT]: { file: 'decor-a-picture-160.webp' } } }));
    const early = run();
    assert.equal(early.code, 1, early.said);
    assert.match(early.said, /art:pull -- --none/);
    assert.equal(readFileSync(at('public/favicon.svg'), 'utf8'), text('public/favicon.svg'));
    // Without it: an empty icon under the same title, no preview picture, and the config is told.
    writeFileSync(at('data/art-pack.json'), JSON.stringify({ pack: null, slots: {} }));
    const done = run();
    assert.equal(done.code, 0, done.said);
    assert.equal(readFileSync(at('public/favicon.svg'), 'utf8'), EMPTY_ICON);
    assert.equal(existsSync(at('public/preview.jpg')), false);
    assert.match(readFileSync(at('src/game/art-site.ts'), 'utf8'), /^export const PREVIEW_IMAGE: string \| undefined = undefined;$/m);
    const written = JSON.parse(readFileSync(at('data/sources.json'), 'utf8')).assets;
    assert.deepEqual(written.map((asset) => asset.file ?? asset.title), ['public/favicon.svg', 'React']);
    assert.deepEqual({ title: written[0].title, author: written[0].author, source: written[0].source }, { title, author: game.site.name, source: 'original' });
    assert.deepEqual(creditProblems(['public/favicon.svg'], written, () => EMPTY_ICON), []);
    const record = JSON.parse(readFileSync(at('data/art-site.json'), 'utf8'));
    assert.deepEqual({ slot: record.slot, pack: record.pack, preview: record.preview, picture: record.icon.picture }, { slot: null, pack: null, preview: null, picture: null });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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

  // The pictures the style sheet names: the site icon, a file of public/, and the drawings of the record,
  // every one of them and no other picture.
  const named = picturesNamed(css);
  const recorded = Object.keys(drawnRecord.drawings).map((name) => `./drawn/${name}`);
  assert.deepEqual([...named].sort(), ['/favicon.svg', ...recorded].sort(), 'theme.css names a picture that is not on the record, or leaves a drawing of the record unused');
  assert.ok(hasFile('public/favicon.svg'));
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
