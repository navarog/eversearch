// The pictures of the site, and what the site's own scripts write of them.
//
// Who made each picture, that no picture is kept outside public/ but for the files an entry names,
// and that the code and the style sheets draw nothing but the ornaments on record are the kit's rules,
// held by the kit's tests (test/assets.test.mjs; docs/KIT.md, "say who made each picture" and "show
// pictures made by a model"). This site shows pictures that a model made on its owner's ruling, and
// these tests hold what is the site's own beside that:
//   - each sign (a symbol in a text, a part of a card's frame) is the file `npm run icons:make`
//     writes from the drawings of signs.mjs, an icon of the config, and on the record as written by
//     a model, with the credit line that says after what it was drawn;
//   - each drawing is the file `npm run drawn:make` writes, on the record with its seed, its colours
//     and its checksum (data/drawn.json), and its entry on the credits page is the one that script
//     writes: the model and the day as the repository's history has them, and the ruling;
//   - the link preview is the picture its record describes, set from the drawings, with the sentence
//     about what a model made inside it;
//   - the trees and the sprig stand on the page the kit's script draws and on no other: the site's
//     part in the footer marks the page's body, and the style sheet names the two for a marked body;
//   - the sentence about what a model made is one sentence in two places, the round button and the
//     kit's notice, and names the pictures for cards while the site holds one (test/ai.test.mjs
//     holds those pictures themselves, which `npm run ai:take` writes);
//   - the colour marks stand out from their ground.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { cardBody, creditsBody, homeBody } from '../src/kit/core/pages.ts';
import { noticeCounts } from '../src/kit/core/sources.ts';
import { AI_ANY } from '../src/game/config.ts';
import { AUTHOR, DAY, FOLDER, MODEL, ORNAMENTS, PREVIEW, RULING, SENTENCES, STYLE_SHEET, isDrawn, made } from '../src/game/make-drawn.mjs';
import { isAi } from '../src/game/take-ai.mjs';
import {
  AFTER_PRINT,
  CREDIT,
  FRAME_SIGNS,
  IN_FILE,
  MARKS,
  MARK_COLOUR,
  OPEN_RIM,
  OWN_FIGURE,
  SET,
  TOKENS,
  TYPES,
  creditOf,
  isIcon,
  isMark,
  isSign,
  markCredit,
  shapeOf,
  DAY as SIGNS_DAY,
  FOLDER as SIGNS_FOLDER,
  made as madeIcons,
} from '../src/game/make-signs.mjs';
import { isFrame } from '../src/game/make-frame.mjs';
import { SIGNS } from '../src/game/signs.mjs';
import { textTokens } from '../src/game/transform.ts';

const game = await loadGame();
const record = readJson('data/sources.json');
const sources = record.assets;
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

/** The heading of the credits page over what is someone's work under an open licence: the kit's text. */
const OPEN_LICENCE = (await import('../src/kit/i18n/en.ts')).en['credits.open'];

/** The files and the entries that icons:make writes, apart: the signs, which a model drew, and the two marks, which are icons of a set. */
function madeSigns() {
  const all = madeIcons();
  const mark = (name) => name.replace(/\.svg$/, '') in MARKS;
  return { all, files: all.files.filter(({ name }) => !mark(name)), entries: all.entries.filter(isSign), marks: all.files.filter(({ name }) => mark(name)), markEntries: all.entries.filter(isMark) };
}

test('the signs are the files icons:make writes: every icon of the config is a sign or one of the two marks, and each sign is on the record as written by a model', () => {
  const { all, files, entries, marks } = madeSigns();
  // The folder holds the signs and the two marks and nothing else, and each is the file the script
  // writes today: a sign from signs.mjs, a mark from the file as it was fetched. A shape touched by
  // hand fails here.
  assert.deepEqual(filesUnder(SIGNS_FOLDER).sort(), all.files.map(({ name }) => `${SIGNS_FOLDER}/${name}`).sort());
  assert.ok(files.length > 0);
  for (const { name, text: written } of all.files) assert.equal(text(`${SIGNS_FOLDER}/${name}`), written, `${SIGNS_FOLDER}/${name} is not the file icons:make writes: run "npm run icons:make"`);

  // The icons of the config are those files, each under its file's name and in the script's order:
  // first the tokens of a text, then the signs of a card's frame and of a forest board, then the marks.
  const names = files.map(({ name }) => name.replace(/\.svg$/, ''));
  assert.deepEqual(Object.keys(game.icons), [...names, ...marks.map(({ name }) => name.replace(/\.svg$/, ''))], '`icons` of config.ts and the files of make-signs.mjs');
  assert.deepEqual(names, [...Object.keys(TOKENS), ...FRAME_SIGNS], 'a sign is a token of a text or a sign of the frame');
  assert.deepEqual(FRAME_SIGNS.filter((name) => name in TOKENS), [], 'a sign of the frame that is a token of a text as well');
  // A sign is shown as its file has it: no other file, no word in its place, and not as a shape filled with the text's colour.
  for (const token of names) assert.deepEqual(Object.keys(game.icons[token]), ['alt'], `icons.${token} of config.ts`);
  // What a text of an entry names is a token of a text, never a sign of the frame and never one of
  // the two marks. (The schema of the card data lists every icon of the config for a text, signs of
  // the frame and marks among them: the kit writes that list. This is the site's rule.)
  const inTexts = new Set(loadCards().flatMap((card) => ['text', 'foil', 'note'].flatMap((field) => (card[field] === undefined ? [] : textTokens(card[field])))));
  assert.ok(inTexts.size > 3);
  assert.deepEqual([...inTexts].filter((token) => !(token in TOKENS)), [], 'a text names an icon that is no token of a text: a sign of the frame, or a mark of a control');
  // Each file is a drawing of signs.mjs: its own, or one taken apart or given a colour (the head of make-signs.mjs).
  const drawn = new Set(SIGNS.map((sign) => sign.id));
  for (const name of names) assert.ok(drawn.has(name.replace(/^symbol-/, 'type-').replace(/^open-(board|rim)$/, 'open')), `${name}: signs.mjs has no drawing for it`);
  assert.deepEqual(FRAME_SIGNS.filter((name) => name.startsWith('symbol-')), Object.keys(TYPES).map((colour) => `symbol-${colour}`), 'a symbol for each card type');

  for (const { name, title, text: written } of files) {
    const file = `${SIGNS_FOLDER}/${name}`;
    // The file says of itself what it is, so the words travel with it: made by a model, and after what.
    const own = OWN_FIGURE[name.replace(/\.svg$/, '')];
    assert.ok(written.includes(`: ${IN_FILE} ${own ? own.inFile : AFTER_PRINT}`), `${file}: the words inside the file`);
    assert.equal((written.match(/<!--/g) ?? []).length, 1, `${file}: one comment`);
    // A sign is shapes and colours: nothing that runs, nothing fetched from elsewhere, no picture inside it, no lettering set in a font.
    assert.doesNotMatch(written, /<script|<style|<foreignObject|<image|<text|<tspan|<use|<a[\s>]|\bon[a-z]+\s*=|href\s*=|@import|data:|base64/i, `${file}: only shapes`);
    const ids = new Set([...written.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id));
    for (const [, address] of written.matchAll(/url\(([^)]*)\)/g)) assert.ok(address.startsWith('#') && ids.has(address.slice(1)), `${file}: url(${address}) leads out of the file`);
    assert.deepEqual(written.match(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>]+/gi), ['http://www.w3.org/2000/svg'], `${file}: an address beside the name of the SVG format`);

    // Its entry on the credits page: the kit's form for a picture that a model made. The model in an
    // author's place, how it was made, the ruling as its permission; no licence, and no address it was taken from.
    assert.deepEqual(
      sources.find((asset) => asset.file === file),
      { file, kind: 'icon', title, author: MODEL, source: 'original', madeByModel: { model: MODEL, day: SIGNS_DAY, code: true }, permission: RULING, credit: creditOf(name) },
      `${file}: its entry in data/sources.json: run "npm run icons:make"`,
    );
    assert.ok(title.length > 0);
  }
  // The entries are the ones the script writes, in its order and side by side, the marks after the
  // signs, and no other entry is an icon.
  assert.deepEqual(sources.filter(isSign), entries, 'data/sources.json: run "npm run icons:make"');
  const first = sources.findIndex(isIcon);
  assert.deepEqual(sources.slice(first, first + all.entries.length), all.entries, 'the icons stand together in data/sources.json, the signs first');
  assert.deepEqual(sources.filter((asset) => asset.kind === 'icon'), all.entries, 'the credits list the signs and the two marks, and no other icon');
  // Nothing of a mark is said to be a model's, and nothing of a sign to be someone else's.
  assert.deepEqual(sources.filter((asset) => isIcon(asset) && (asset.madeByModel !== undefined) === isMark(asset)).map((asset) => asset.file), []);
  assert.match(SIGNS_DAY, /^20\d\d-\d\d-\d\d$/);

  // The credit line says what a sign is and what it is not: made by a model, after the look of the
  // game's own symbol, which is the publisher's, and no file of the game in it. A sign that follows no
  // printed symbol says that in the place of the second.
  assert.match(CREDIT, /^AI-made for this site: drawn as code by an AI model after the look of the game's own symbol, which is the publisher's design\. No file of the game is in it\.$/);
  assert.deepEqual(Object.keys(OWN_FIGURE), ['nightweave']);
  for (const [name, { credit }] of Object.entries(OWN_FIGURE)) {
    assert.ok(name in TOKENS || FRAME_SIGNS.includes(name), `${name} is no sign`);
    assert.match(credit, /^AI-made for this site: drawn as code by an AI model\. A figure of this site's own, not drawn after the game's figure\. No file of the game is in it\.$/);
    assert.equal(creditOf(`${name}.svg`), credit);
  }
  assert.equal(creditOf('twig.svg'), CREDIT);

  // The symbol of a card type stands in the gem that the card's style sheet draws: white alone.
  for (const colour of Object.keys(TYPES)) {
    const written = text(`${SIGNS_FOLDER}/symbol-${colour}.svg`);
    assert.match(written, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 48 48" fill="#fff"><!--/, `symbol-${colour}.svg: white, set once on the drawing`);
    const shapes = written.replace(/<!--[\s\S]*?-->/, '');
    assert.deepEqual(shapes.match(/\b(?:fill|stroke|stop-color|color|style|opacity|fill-opacity)="[^"]*"|#[0-9a-f]{3,8}\b|url\(|currentColor|rgb|hsl/gi), ['fill="#fff"'], `symbol-${colour}.svg: a colour beside the white`);
  }

  // The sign OPEN of a card's frame is the drawing of open.svg in two layers: the board without the
  // light rim, and the rim's outlines by themselves, thinner and in the frame's tone.
  const light = new RegExp(`${OPEN_RIM.was.colour}"[^>]*stroke-width="${OPEN_RIM.was.width}"`);
  assert.match(text(`${SIGNS_FOLDER}/open.svg`), light, 'open.svg: the drawing as it is, with its light rim');
  assert.doesNotMatch(text(`${SIGNS_FOLDER}/open-board.svg`), light, 'open-board.svg: the board without the rim');
  assert.ok(!text(`${SIGNS_FOLDER}/open-board.svg`).includes(OPEN_RIM.colour), 'open-board.svg: the rim is a file of its own');
  const rim = text(`${SIGNS_FOLDER}/open-rim.svg`).replace(/<!--[\s\S]*?-->/, '');
  assert.deepEqual([...new Set(rim.match(/#[0-9a-f]{3,8}\b/gi))], [OPEN_RIM.colour], 'open-rim.svg: one tone');
  assert.ok(rim.includes(`stroke-width="${OPEN_RIM.width}"`) && OPEN_RIM.width < OPEN_RIM.was.width, 'open-rim.svg: thinner than the drawing\'s rim');
  const outlines = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
  for (const d of outlines(rim)) assert.ok(outlines(text(`${SIGNS_FOLDER}/open.svg`)).includes(d), 'open-rim.svg: an outline that open.svg does not have');
});

test('icons:make writes what is in the repository, takes away a file it does not know, and leaves the other entries of the credits as they are', () => {
  // A scratch site: the script with what it reads, and a credits file. Nothing is written into this repository.
  const dir = mkdtempSync(path.join(tmpdir(), 'icons-make-'));
  const at = (file) => path.join(dir, file);
  const make = () => {
    const run = spawnSync(process.execPath, [at('src/game/make-signs.mjs')], { encoding: 'utf8' });
    return { code: run.status, said: `${run.stdout}${run.stderr}` };
  };
  const { files, entries } = madeIcons();
  const others = sources.filter((asset) => !isIcon(asset));
  const before = sources.findIndex(isIcon);
  try {
    mkdirSync(at('src/game'), { recursive: true });
    for (const script of ['make-signs.mjs', 'signs.mjs', 'make-drawn.mjs']) cpSync(path.join(root, 'src/game', script), at(`src/game/${script}`));
    mkdirSync(at('data'), { recursive: true });
    // The files of the two marks as they were fetched, with the log of their fetch.
    cpSync(path.join(root, 'data/icons'), at('data/icons'), { recursive: true });
    mkdirSync(at(SIGNS_FOLDER), { recursive: true });
    // A credits file without the icons, and a folder that holds a file the script does not write.
    writeFileSync(at('data/sources.json'), JSON.stringify({ modelPictures: record.modelPictures, assets: others }));
    writeFileSync(at(`${SIGNS_FOLDER}/stray.svg`), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const good = make();
    assert.equal(good.code, 0, good.said);
    assert.deepEqual(readdirSync(at(SIGNS_FOLDER)).sort(), files.map(({ name }) => name).sort(), 'the folder holds the signs and the marks, and the file the script does not know is gone');
    for (const { name } of files) assert.equal(readFileSync(at(`${SIGNS_FOLDER}/${name}`), 'utf8'), text(`${SIGNS_FOLDER}/${name}`), name);
    // The icons come after the last picture of the site, the other entries keep their order, and the file is the repository's.
    const written = JSON.parse(readFileSync(at('data/sources.json'), 'utf8'));
    assert.deepEqual(written.assets.filter((asset) => !isIcon(asset)), others);
    assert.deepEqual(written.assets.filter(isIcon), entries);
    assert.equal(written.assets.findIndex(isIcon), before, 'where the icons stand among the entries');
    assert.equal(readFileSync(at('data/sources.json'), 'utf8'), text('data/sources.json'), 'data/sources.json is the file icons:make writes');
    // Run again over its own files, it changes nothing: the signs stay where they stand.
    const again = make();
    assert.equal(again.code, 0, again.said);
    assert.equal(readFileSync(at('data/sources.json'), 'utf8'), text('data/sources.json'));

    // A drawing of signs.mjs that is not built as the script takes it apart stops the script: the sign
    // OPEN without its one light rim would be written as a board with the rim still on it.
    const signs = readFileSync(at('src/game/signs.mjs'), 'utf8');
    assert.ok(signs.includes(`stroke-width=\\"${OPEN_RIM.was.width}\\"`) || signs.includes(`stroke-width="${OPEN_RIM.was.width}"`), 'the drawing "open" has its rim');
    writeFileSync(at('src/game/signs.mjs'), signs.replaceAll(`stroke-width=\\"${OPEN_RIM.was.width}\\"`, 'stroke-width=\\"8\\"').replaceAll(`stroke-width="${OPEN_RIM.was.width}"`, 'stroke-width="8"'));
    const refused = make();
    assert.equal(refused.code, 1, 'a drawing "open" with another rim was taken apart all the same');
    assert.match(refused.said, /the drawing "open" is not built as it was/);
    writeFileSync(at('src/game/signs.mjs'), signs);

    // A mark is the file that was fetched, or the script stops: a file with one character of its shape
    // changed, a file whose fetch has no line in the log, and a file that is not there.
    const world = at(`${SET.folder}/lorc/world.svg`);
    const fetched = readFileSync(world, 'utf8');
    const log = readFileSync(at(SET.log), 'utf8');
    writeFileSync(world, fetched.replace(/(\d)(\D)/, (whole, digit, after) => `${(Number(digit) + 1) % 10}${after}`));
    assert.notEqual(readFileSync(world, 'utf8'), fetched);
    const touched = make();
    assert.equal(touched.code, 1, 'a mark was written from a file that is not the fetched one');
    assert.match(touched.said, /lorc\/world\.svg is not the file that was fetched/);
    writeFileSync(world, fetched);
    writeFileSync(at(SET.log), log.split('\n').filter((line) => !line.endsWith('/lorc/world.svg')).join('\n'));
    const unlogged = make();
    assert.equal(unlogged.code, 1, 'a mark was written from a file with no line of its fetch');
    assert.match(unlogged.said, /fetched\.tsv has no line for https:\/\/raw\.githubusercontent\.com\/game-icons\/icons\/master\/lorc\/world\.svg/);
    writeFileSync(at(SET.log), log);
    rmSync(world);
    const missing = make();
    assert.equal(missing.code, 1, 'a mark was written without its file');
    assert.match(missing.said, /lorc\/world\.svg is not there/);
    writeFileSync(world, fetched);
    const whole = make();
    assert.equal(whole.code, 0, whole.said);
    assert.equal(readFileSync(at('data/sources.json'), 'utf8'), text('data/sources.json'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the two marks are icons of the game-icons.net set as they were fetched: the shape untouched, and the artist, the address, the licence and the fetched file on the record and on the credits page', () => {
  const { marks, markEntries } = madeSigns();
  // The globe of the choice of languages and the i of the note under a card: the config names them for
  // those two controls and draws each in the colour of the words around it.
  assert.deepEqual(Object.keys(MARKS), ['globe', 'info']);
  assert.deepEqual(game.marks, { language: 'globe', note: 'info' });
  assert.deepEqual(marks.map(({ name }) => name), ['globe.svg', 'info.svg']);
  for (const id of Object.keys(MARKS)) assert.deepEqual(Object.keys(game.icons[id]), ['alt', 'ink'], `icons.${id} of config.ts`);
  for (const id of Object.keys(MARKS)) assert.equal(game.icons[id].ink, true, `icons.${id} is drawn in the colour of the text`);

  // The set, as its own licence file names it: Creative Commons Attribution 3.0, a folder for each artist.
  assert.deepEqual({ site: SET.site, licence: SET.licence, licenceUrl: SET.licenceUrl }, { site: 'https://game-icons.net', licence: 'CC-BY-3.0', licenceUrl: 'https://creativecommons.org/licenses/by/3.0/' });
  const licence = text(`${SET.folder}/license.txt`);
  assert.match(licence, /^Icons provided under the Creative Commons 3\.0 BY or CC0 if mentioned below\./);
  // The log of the fetches: a line for each file of the folder, and each file is the one of its line.
  const lines = text(SET.log).trim().split('\n').filter((line) => !line.startsWith('#')).map((line) => line.split('\t'));
  const kept = filesUnder('data/icons').sort();
  assert.deepEqual(kept, [SET.log, ...lines.map(([, , , , , , asked]) => `${SET.folder}/${asked.slice(SET.repository.length)}`)].sort(), 'data/icons/ holds the log and the files of its lines, and nothing else');
  for (const [when, host, where, status, bytes, sha256, asked] of lines) {
    assert.match(when, /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/, asked);
    assert.equal(`https://${host}${where}`, asked);
    assert.ok(asked.startsWith(SET.repository), `${asked} is no file of the set's repository`);
    assert.equal(status, '200', asked);
    const file = read(`${SET.folder}/${asked.slice(SET.repository.length)}`);
    assert.deepEqual({ bytes: file.length, sha256: hash('sha256', file) }, { bytes: Number(bytes), sha256 }, `${asked}: the file is not the one that was fetched`);
  }

  for (const [at, { name, title, text: written }] of marks.entries()) {
    const id = name.replace(/\.svg$/, '');
    const { from } = MARKS[id];
    const [folder] = from.split('/');
    const artist = SET.artists[folder];
    const original = `${SET.folder}/${from}.svg`;
    const source = `${SET.repository}${from}.svg`;
    assert.ok(lines.some(([, , , , , , asked]) => asked === source), `${SET.log} has no line for ${source}`);
    // The artist is the one whose folder the file is in, by the name the set's licence file has for the folder.
    assert.match(licence, new RegExp(`^- ${artist}(,|$)`, 'm'), `${from}: the licence file of the set names no ${artist}`);
    assert.equal(folder, artist.toLowerCase());
    // The shape is the fetched file's, character for character: the script takes the square away and
    // gives the shape one colour, which the set's licence allows and its site describes.
    const given = text(original);
    const shape = shapeOf(given);
    assert.ok(shape && shape.length > 100, `${original} is not in the set's form`);
    assert.equal(given, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"/><path fill="#fff" d="${shape}"/></svg>`);
    const credit = markCredit(from);
    assert.equal(written, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><!-- ${credit} --><path fill="${MARK_COLOUR}" d="${shape}"/></svg>\n`, `${SIGNS_FOLDER}/${name}`);
    // The credit names the icon, the artist, the set and the licence, and says what was changed.
    assert.match(credit, new RegExp(`^Icon "[A-Z][a-z]+" made by ${artist}, available on https://game-icons\\.net, CC BY 3\\.0\\. Recoloured by a script of this repository; the shape is unchanged\\.$`));
    // Its entry: the kit's form for someone else's file under a licence. No model, no permission, no ground.
    assert.deepEqual(markEntries[at], { file: `${SIGNS_FOLDER}/${name}`, kind: 'icon', title, author: artist, source, original, licence: 'CC-BY-3.0', licenceUrl: SET.licenceUrl, credit }, `${name}: its entry`);
    assert.deepEqual(sources.find((asset) => asset.file === `${SIGNS_FOLDER}/${name}`), markEntries[at], `${name}: its entry in data/sources.json: run "npm run icons:make"`);
  }
  assert.deepEqual(sources.filter(isMark), markEntries);

  // The credits page names each with its artist and its licence, beside the other icons and not among
  // what a model made; the count of the notice does not take them for a model's.
  const credits = creditsBody(game, sources);
  for (const { title, author, credit } of markEntries) {
    for (const words of [title, author, credit]) assert.ok(credits.includes(words.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')), `the credits page does not say "${words}"`);
  }
  // Under the heading for what is under an open licence, where the fonts stand: after what the cards show and what a model made.
  const open = credits.indexOf(`<h2>${OPEN_LICENCE}</h2>`);
  assert.ok(open > 0, 'the credits page has no heading for what is under an open licence');
  assert.equal(credits.split('<h2>').findIndex((part) => part.includes(markEntries[0].title)), credits.split('<h2>').findIndex((part) => part.startsWith(`${OPEN_LICENCE}</h2>`)), 'the marks stand under another heading');
  assert.equal(noticeCounts(sources).model, noticeCounts(sources.filter((asset) => !isMark(asset))).model, 'a mark is counted as a model\'s');

  // In the file a mark has one colour, which shows on the credits page alone (the page draws a mark in
  // the colour of its words): it stands out 3:1 from the sheet of the credits on the light page and on the dark.
  const css = text('src/game/theme.css');
  assert.match(css, /^\.kit-credits \{\n(?: {2}[^\n]*\n)*? {2}background: var\(--kit-surface\);\n/m, 'the sheet of the credits page has another ground');
  const sheet = { light: /^:root \{\n([\s\S]*?)\n\}/m.exec(css)?.[1], dark: /^:root\[data-theme='dark'\] \{\n([\s\S]*?)\n\}/m.exec(css)?.[1] };
  for (const [theme, block] of Object.entries(sheet)) {
    const ground = /^ {2}--kit-surface: (#[0-9a-f]{6});$/m.exec(block ?? '');
    assert.ok(ground, `theme.css names no --kit-surface for the ${theme} page`);
    const ratio = contrast(channels(MARK_COLOUR), channels(ground[1]));
    assert.ok(ratio >= 3, `a mark on the credits sheet of the ${theme} page: ${ratio.toFixed(2)}:1`);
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
  // No entry beside these, the signs (icons:make), the frame of a card (frame:make; test/cards.test.mjs
  // holds it) and the pictures for cards beyond the base game (ai:take; test/ai.test.mjs holds each)
  // says that a model made it: a new one is written by a script of the site, with its record.
  assert.deepEqual(sources.filter((asset) => asset.madeByModel !== undefined && !isDrawn(asset) && !isSign(asset) && !isFrame(asset) && !isAi(asset)), []);
  // And none of those pictures passes for a drawing, a sign or the frame: each kind has its own script and its own record.
  assert.deepEqual(sources.filter((asset) => isAi(asset) && (isDrawn(asset) || isSign(asset) || isFrame(asset))), []);

  // The site's icon is the drawing made for the tab, a file of public/ that every page names.
  const tab = Object.values(lines).filter((drawing) => drawing.where === 'tab').map((drawing) => drawing.file);
  assert.deepEqual(tab, [`public/${game.site.icon}`], 'site.icon of config.ts is the drawing for the tab');
  assert.deepEqual(Object.values(lines).map((drawing) => drawing.where), ['page', 'page', 'page', 'page', 'tab'], 'a drawing more or less: the sentence of the page is about these');
  assert.equal(ornaments.length, 2, 'an ornament more or less: the sentence of the page is about these');

  // The page says so, in one sentence in two places: the round button (parts.tsx) and the kit's notice,
  // in the footer and at the end of every page written at build time (e2e/theme.spec.ts reads both).
  // It is one of two, by what the site holds: with a picture that a model made for a card it names those
  // pictures too, and without one it says nothing of them.
  assert.equal(
    game.texts.en['es.info.sentence'],
    AI_ANY
      ? "The background, the ornaments and the pictures for cards beyond Everdell's base game are AI-made for this site. None of them is the game's art."
      : "The background and the ornaments are AI-made for this site. None of them is the game's art.",
  );
  assert.equal(AI_ANY, sources.some(isAi), 'the sentence names the pictures for cards exactly while an entry of one is on the record');
  assert.equal(game.texts.en['footer.model'], game.texts.en['es.info.sentence'], 'the notice says the sentence of the button, word for word');
  const parts = text('src/game/parts.tsx');
  assert.equal((parts.match(/t\('es\.info\.sentence'\)/g) ?? []).length, 1, 'parts.tsx shows the sentence above the search box');
  assert.match(parts, /aboveSearch: Info,\n {2}footer: Foot,/);
  const counts = noticeCounts(sources);
  assert.deepEqual(counts, { permitted: 0, model: entries.length + ornaments.length + sources.filter(isSign).length + sources.filter(isFrame).length + sources.filter(isAi).length });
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
    // The list of the pictures for cards goes with them: the sentence in the link preview is the one for a site with such pictures or without, by that list.
    for (const file of ['src/game/make-drawn.mjs', STYLE_SHEET, 'data/drawn.json', 'data/ai.json', PREVIEW.file, PREVIEW.name.font, PREVIEW.sentence.font]) cpSync(path.join(root, file), at(file));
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
  // The script has both sentences written out, and takes the one config.ts takes: by the list of the pictures for cards.
  assert.deepEqual(SENTENCES, {
    plain: "The background and the ornaments are AI-made for this site. None of them is the game's art.",
    cards: "The background, the ornaments and the pictures for cards beyond Everdell's base game are AI-made for this site. None of them is the game's art.",
  });
  assert.equal(PREVIEW.sentence.text, AI_ANY ? SENTENCES.cards : SENTENCES.plain);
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

test('the colour marks stand out from the ground they are on, in both themes, and a sign is drawn as its file has it', () => {
  // A picture that carries meaning wants 3:1 against what is behind it (WCAG 1.4.11). Each colour mark
  // also has its words beside it or behind it, so nothing is told by the mark alone.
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

  // A sign is a drawing of several colours with an outline of its own, one file for a light ground and
  // for a dark one: no one colour of it can be held against a ground here. The style sheet paints
  // nothing over it and changes none of its colours, in a card or on the credits page, on either page.
  assert.doesNotMatch(css, /\.kit-(icon|credits__thumb)[\w-]*\b[^{}]*\{[^}]*\b(filter|mix-blend-mode|opacity|mask(-image)?)\s*:/, 'a rule that changes how a sign is painted');
  const faint = [];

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
