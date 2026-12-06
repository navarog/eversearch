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
//     kit's notice;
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
import { AUTHOR, DAY, FOLDER, MODEL, ORNAMENTS, PREVIEW, RULING, STYLE_SHEET, isDrawn, made } from '../src/game/make-drawn.mjs';
import { AFTER_PRINT, CREDIT, FRAME_SIGNS, IN_FILE, OPEN_RIM, OWN_FIGURE, TOKENS, TYPES, creditOf, isSign, DAY as SIGNS_DAY, FOLDER as SIGNS_FOLDER, made as madeSigns } from '../src/game/make-signs.mjs';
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

test('the signs are the files icons:make writes: every icon of the config is one, and each is on the record as written by a model', () => {
  const { files, entries } = madeSigns();
  // The folder holds the signs and nothing else, and each is the file the script writes today from
  // signs.mjs: a shape touched by hand fails here.
  assert.deepEqual(filesUnder(SIGNS_FOLDER).sort(), files.map(({ name }) => `${SIGNS_FOLDER}/${name}`).sort());
  assert.ok(files.length > 0);
  for (const { name, text: written } of files) assert.equal(text(`${SIGNS_FOLDER}/${name}`), written, `${SIGNS_FOLDER}/${name} is not the file icons:make writes: run "npm run icons:make"`);

  // The icons of the config are those files, each under its file's name and in the script's order:
  // first the tokens of a text, then the signs of a card's frame and of a forest board.
  const names = files.map(({ name }) => name.replace(/\.svg$/, ''));
  assert.deepEqual(Object.keys(game.icons), names, '`icons` of config.ts and the files of make-signs.mjs');
  assert.deepEqual(names, [...Object.keys(TOKENS), ...FRAME_SIGNS], 'a sign is a token of a text or a sign of the frame');
  assert.deepEqual(FRAME_SIGNS.filter((name) => name in TOKENS), [], 'a sign of the frame that is a token of a text as well');
  // An icon is shown as its file has it: no other file, no word in its place, and not as a shape filled with the text's colour.
  for (const [token, icon] of Object.entries(game.icons)) assert.deepEqual(Object.keys(icon), ['alt'], `icons.${token} of config.ts`);
  // What a text of an entry names is a token of a text, never a sign of the frame.
  const inTexts = new Set(loadCards().flatMap((card) => ['text', 'foil', 'note'].flatMap((field) => (card[field] === undefined ? [] : textTokens(card[field])))));
  assert.ok(inTexts.size > 3);
  assert.deepEqual([...inTexts].filter((token) => !(token in TOKENS)), [], 'a text names a sign that is no token of a text');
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
  // The entries are the ones the script writes, in its order and side by side, and no other entry is an icon.
  assert.deepEqual(sources.filter(isSign), entries, 'data/sources.json: run "npm run icons:make"');
  const first = sources.findIndex(isSign);
  assert.deepEqual(sources.slice(first, first + entries.length), entries, 'the signs stand together in data/sources.json');
  assert.deepEqual(sources.filter((asset) => asset.kind === 'icon'), entries, 'the credits list the signs, and no other icon');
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
  const { files, entries } = madeSigns();
  const others = sources.filter((asset) => !isSign(asset));
  const before = sources.findIndex(isSign);
  try {
    mkdirSync(at('src/game'), { recursive: true });
    for (const script of ['make-signs.mjs', 'signs.mjs', 'make-drawn.mjs']) cpSync(path.join(root, 'src/game', script), at(`src/game/${script}`));
    mkdirSync(at('data'), { recursive: true });
    mkdirSync(at(SIGNS_FOLDER), { recursive: true });
    // A credits file without the signs, and a folder that holds a file the script does not write.
    writeFileSync(at('data/sources.json'), JSON.stringify({ modelPictures: record.modelPictures, assets: others }));
    writeFileSync(at(`${SIGNS_FOLDER}/stray.svg`), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const good = make();
    assert.equal(good.code, 0, good.said);
    assert.deepEqual(readdirSync(at(SIGNS_FOLDER)).sort(), files.map(({ name }) => name).sort(), 'the folder holds the signs, and the file the script does not know is gone');
    for (const { name } of files) assert.equal(readFileSync(at(`${SIGNS_FOLDER}/${name}`), 'utf8'), text(`${SIGNS_FOLDER}/${name}`), name);
    // The signs come after the last picture of the site, the other entries keep their order, and the file is the repository's.
    const written = JSON.parse(readFileSync(at('data/sources.json'), 'utf8'));
    assert.deepEqual(written.assets.filter((asset) => !isSign(asset)), others);
    assert.deepEqual(written.assets.filter(isSign), entries);
    assert.equal(written.assets.findIndex(isSign), before, 'where the signs stand among the entries');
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
  // No entry beside these, the signs (icons:make) and the frame of a card (frame:make; test/cards.test.mjs
  // holds it) says that a model made it: a new one is written by a script of the site, with its record.
  assert.deepEqual(sources.filter((asset) => asset.madeByModel !== undefined && !isDrawn(asset) && !isSign(asset) && !isFrame(asset)), []);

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
  assert.deepEqual(counts, { permitted: 0, model: entries.length + ornaments.length + sources.filter(isSign).length + sources.filter(isFrame).length });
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
