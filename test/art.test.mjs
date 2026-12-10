// What holds for the cards' own art: the pictures of the 48 critters and constructions of Everdell's
// base game in public/art/, and the face of its critter at the foot of a construction.
//
// No licence was given for these pictures and nobody was asked. They are shown on a fan site by the
// decision of its owner, and the publisher can have them removed the same day. So this file holds four
// things: that every file is the one the record names and the folder holds no other; that every entry
// says what is the case (the ground, never a licence, never a permission, never "made by a model") and
// no sentence reads as if someone had allowed it; that one switch takes the art off, with the notice
// following it; and that the steps for that day are written down with what they do not gain.
//
// It reads no picture's pixels: a file is held by its size, its SHA-256 and the size its header names.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadBuild, loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { groundShown } from '../src/kit/core/define.ts';
import { ART_SAID, FRAME_SAID, PICTURES } from '../src/game/config.ts';
import { BANNER_EDGED } from '../src/game/frame/edge.ts';
import { AUTHOR, CREDIT, EDGE_FILE, FACE_CREDIT, FOLDER, GROUND, OWNER, RECORD, WORDS, isArt, made } from '../src/game/make-art.mjs';
import { isFramed } from '../src/game/place.ts';
import { ART_SHOWN } from '../src/game/shown.ts';

const game = await loadGame();
const cards = loadCards();
const sources = readJson('data/sources.json').assets;
const record = readJson(RECORD);
const printed = new Map(readJson('data/printed.json').cards.map((card) => [card.id, card]));
const text = (file) => readFileSync(path.join(root, file), 'utf8');
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/** The 48: the critters and the constructions of Everdell's base game. */
const framed = cards.filter((card) => isFramed(card) && card.kind !== 'forest');
const lines = Object.entries(record.cards);

/** The width and the height a WebP file's header names. */
function sizeOf(bytes) {
  assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP', 'a WebP file');
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  assert.equal(kind, 'VP8X', 'a WebP file of a known form');
  return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
}

test('every file of public/art/ is the one the record names, at the size it names, and the folder holds no other', () => {
  const [whole, high] = record.size;
  const named = new Map();
  for (const [id, card] of lines) {
    // Three widths of one picture: the list of a phone, the list of a wide screen, the opened card.
    assert.deepEqual(Object.values(card.files).map((file) => file.width).sort((a, b) => a - b), record.widths, `${id}: a file for each width`);
    for (const [name, file] of Object.entries(card.files)) named.set(name, { ...file, size: [file.width, Math.round((high * file.width) / whole)] });
    if (card.face) named.set(card.face.file, { ...card.face, size: card.face.size });
  }
  assert.deepEqual(readdirSync(path.join(root, FOLDER)).sort(), [...named.keys()].sort(), `${FOLDER}/ holds the files of ${RECORD} and no other`);
  for (const [name, { bytes, sha256, size }] of named) {
    const file = readFileSync(path.join(root, FOLDER, name));
    assert.equal(file.length, bytes, `${name}: its size`);
    assert.equal(createHash('sha256').update(file).digest('hex'), sha256, `${name} is not the file ${RECORD} names`);
    assert.deepEqual(sizeOf(file), size, `${name}: the size of the picture`);
    // A file is named after the site's own id of its card, and nothing else: no name of a file of the
    // rules site comes into the repository.
    assert.match(name, /^[a-z]+(-[a-z]+)*-(\d+|face)\.webp$/, name);
  }
  // The sums the record states are the files'.
  for (const width of record.widths) {
    assert.equal(record.bytes[width], sum(lines.flatMap(([, card]) => Object.values(card.files)).filter((file) => file.width === width).map((file) => file.bytes)), `the bytes at ${width} px`);
  }
  assert.equal(record.bytes.faces, sum(lines.filter(([, card]) => card.face).map(([, card]) => card.face.bytes)));
  assert.equal(record.bytes.all, sum([...named.values()].map((file) => file.bytes)));
});

test('the record has the 48 cards, each with what was done to its picture, and counts them as they are', () => {
  assert.deepEqual(lines.map(([id]) => id).sort(), framed.map((card) => card.id).sort(), 'a line for each of the 48, and for no other entry');
  const counted = { model: 0, 'model-part': 0, mirror: 0 };
  for (const [id, card] of lines) {
    assert.ok(card.edges in counted, `${id}: how its edges were extended`);
    counted[card.edges] += 1;
    // The middle is the printed picture; the rest of the card's height and width is extension.
    assert.ok(card.extended > 0.5 && card.extended < 0.7, `${id}: the share of the picture that is extension`);
    // "All round" is 0.99 or more of the extension: where the model's picture stops a few pixels short, a program fills them, and the entry says so.
    if (card.edges === 'model') assert.ok(card.byModel >= 0.99 && card.byModel <= 1, `${id}: all of the extension is the model's`);
    else if (card.edges === 'mirror') assert.deepEqual([card.byModel, card.resampled], [0, false], `${id}: none of the extension is a model's`);
    else assert.ok(card.byModel > 0 && card.byModel < 1, `${id}: a part of the extension is the model's`);
    assert.equal(typeof card.resampled, 'boolean', id);
    // A critter's face stands at the foot of the construction it is paired with, and nowhere else.
    const print = printed.get(id);
    if (card.face) {
      assert.equal(print.type, 'construction', `${id} has a face and is no construction`);
      assert.equal(printed.get(card.face.of).name, print.pairing, `${id}: the face is its paired critter's`);
      assert.equal(typeof card.face.mirrored, 'boolean', id);
    }
    assert.equal(typeof card.banner === 'number', print.type === 'construction', `${id}: the banner's measure is a construction's`);
  }
  assert.deepEqual(record.counts, counted, 'the three counts');
  assert.equal(sum(Object.values(counted)), framed.length);
  // The model is named with the licence it came under, and as what it did: the edges, not the picture.
  assert.deepEqual([typeof record.model.name, record.model.licence], ['string', 'Apache-2.0']);
  assert.match(record.model.use, /the panel itself is not its work/);
  // The record holds no address at all: not a page, and never a picture of the publisher's.
  assert.doesNotMatch(text(RECORD), /https?:|\.(jpe?g|png|gif)\b/i, `${RECORD} names an address or a file that is no file of ${FOLDER}/`);
});

test('a card names its widest file as its picture, and the banner gets its light edge by the record\'s measure', () => {
  for (const card of cards) {
    const line = record.cards[card.id];
    if (!line) {
      assert.equal(card.picture, undefined, `${card.id} has a picture and no line in ${RECORD}`);
      continue;
    }
    const [widest] = Object.entries(line.files).sort((a, b) => b[1].width - a[1].width);
    assert.equal(card.picture, widest[0], `${card.id}: run "npm run data:pull" after the record changed`);
  }
  // The edge: where the banner's brown stands on nearly its own tone. The list is worked out from the
  // measure, by the limit the record states, and the frame reads it from the file art:make writes.
  const edged = lines.filter(([, card]) => card.banner > record.banner.limit).map(([id]) => id);
  assert.deepEqual(record.banner.edged, edged);
  assert.deepEqual([...BANNER_EDGED], edged, `${EDGE_FILE}: run "npm run art:make"`);
  assert.equal(text(EDGE_FILE), made().edge, `${EDGE_FILE} is not the file art:make writes`);
  assert.ok(edged.includes('base:crane'), 'the Crane has the edge');
  for (const id of edged) assert.equal(printed.get(id).type, 'construction', `${id}: only a construction has a banner`);
});

test('every picture is on the record on its ground: no licence, no permission, not made by a model, and no word that reads as if it were allowed', () => {
  const art = sources.filter(isArt);
  assert.deepEqual(art, made().entries, 'data/sources.json: run "npm run art:make"');
  assert.deepEqual(art.map((entry) => path.basename(entry.file)).sort(), readdirSync(path.join(root, FOLDER)).sort(), 'an entry for each file, and a file for each entry');
  for (const entry of art) {
    assert.deepEqual(
      { kind: entry.kind, author: entry.author, owner: entry.ground.owner, words: entry.ground.words },
      { kind: 'art', author: AUTHOR, owner: OWNER, words: WORDS },
      entry.file,
    );
    // The form: a ground in the place of a licence and of a permission. A permission would say that
    // someone said yes, and nobody did; "made by a model" would say that the picture is a model's.
    for (const field of ['licence', 'licenceUrl', 'licenceFile', 'permission', 'madeByModel', 'copies', 'original', 'ornament']) {
      assert.equal(entry[field], undefined, `${entry.file} has "${field}"`);
    }
    assert.match(entry.ground.licence, /^None\. No licence was given for this picture, and nobody was asked\.$/);
    assert.match(entry.ground.decided, /by the decision of the site's owner of 5 December 2026\. Removed the same day if the publisher asks\.$/);
    // Where the card's picture was shown: the card's own page, never the address of a picture.
    assert.match(entry.source, /^https:\/\/rules\.dized\.com\/game\/[\w-]+\/[\w-]+\/[a-z-]+$/, `${entry.file}: its source is the card's page`);
    // What was done, in words that fit the card's line of the record.
    const face = entry.credit === FACE_CREDIT;
    assert.ok(face || entry.credit === CREDIT, `${entry.file}: its credit line`);
    assert.equal(face, entry.file.endsWith('-face.webp'));
    assert.match(entry.ground.done, face ? /^A round piece of the picture panel of the printed .+, cut out by a program.* Nothing in it is extended or redrawn\./ : /^The picture panel of the printed card, cut out by a program and unchanged in its middle\. Around it the picture is extended /);
    // No sentence of an entry reads as if the publisher or the rules site had allowed the picture, and
    // none calls the card's art AI-made: a model extended its edges, and the entry says so in those words.
    const said = JSON.stringify(entry);
    assert.doesNotMatch(said, /permi(t|ssion)|allowed|licensed|courtesy|consent|authori[sz]ed|approved|agree|with thanks|used by/i, `${entry.file}: a word that reads as if someone had allowed it`);
    assert.doesNotMatch(said, /AI-made|made by a(n AI)? model|generated/i, `${entry.file}: the card's art is not a model's picture`);
  }
  // What each card's entries say was done is what its line of the record says.
  for (const [id, card] of lines) {
    const done = art.filter((entry) => entry.file in Object.fromEntries(Object.keys(card.files).map((name) => [`${FOLDER}/${name}`, 1]))).map((entry) => entry.ground.done);
    assert.equal(done.length, record.widths.length, id);
    for (const sentence of done) {
      if (card.edges === 'mirror') assert.match(sentence, /by mirroring and blurring the card's own art; no model painted any of it\./, id);
      else assert.ok(sentence.includes(`${record.model.name}, ${record.model.licence}`), `${id}: the model and its licence`);
      assert.equal(/mirroring and blurring/.test(sentence), card.byModel < 1, `${id}: what is not the model's is said, and only then`);
      assert.equal(/scaled and shifted by a program/.test(sentence), card.resampled, id);
    }
  }
  // The lines a visitor reads under a card, as the owner worded them.
  assert.equal(CREDIT, 'Art: Andrew Bosley / Tabletop Tycoon; edges extended for this site.');
  assert.equal(WORDS, 'Shown on a fan site; the publisher can have it removed the same day.');
  assert.deepEqual(Object.keys(GROUND), ['words', 'owner', 'licence', 'decided']);
});

test('one switch takes the art off: the build reads it, the notice follows it, and the page\'s script holds no line of an entry', async () => {
  // The build's setting is the switch itself, not a second value beside it.
  assert.equal(groundShown(await loadBuild()), ART_SHOWN);
  assert.match(text('src/game/build.ts'), /ground: \{ show: ART_SHOWN \}/);
  assert.match(text('src/game/shown.ts'), /^export const ART_SHOWN = (true|false);$/m);
  // The file holds the two settings for the pictures on the cards and nothing else: this switch, and
  // the setting for the pictures a model made, which is another thing (test/ai.test.mjs). Neither
  // is read where the other decides.
  assert.deepEqual(text('src/game/shown.ts').match(/^export const \w+/gm), ['export const ART_SHOWN', 'export const AI_SHOWN'], 'shown.ts holds the switch for the art and the setting for the pictures a model made, and nothing else');
  assert.doesNotMatch(text('src/game/build.ts'), /AI_SHOWN/, 'the build takes off what stands on a ground by the switch for the art alone');
  // The notice says the art while it is shown, and nothing of it once it is off: every page has it.
  assert.equal(ART_SAID, "The site shows the art of each card's picture panel, by Andrew Bosley, © Tabletop Tycoon, Inc., on the site owner's decision and without the publisher's permission; the publisher can have it removed the same day. The middle of each picture is the printed picture; its edges are extended for this site.");
  assert.equal(FRAME_SAID, "The frame and the symbols are drawn in code by an AI model after the look of the games' own symbols, which are the publisher's design.");
  const NOTICE = game.texts.en['footer.notice'];
  assert.equal(NOTICE.split('\n\n').at(-1), PICTURES, 'the last paragraph of the notice is the one about the pictures');
  assert.equal(PICTURES.includes(ART_SAID), ART_SHOWN);
  assert.equal(/Bosley|picture panel/.test(NOTICE), ART_SHOWN, 'the notice speaks of the art while it is shown, and not after');
  assert.ok(PICTURES.includes(FRAME_SAID) && PICTURES.endsWith('no whole card face and no logo.'));
  if (!ART_SHOWN) assert.match(PICTURES, /shows no card's art/);
  // With the switch off the kit builds the page without the entries, and a test of the built script
  // looks for their lines. So no file the page loads repeats them: they stand in make-art.mjs, which
  // the page does not import, and reach the page through the entries alone.
  for (const file of ['config.ts', 'parts.tsx', 'Site.tsx', 'PrintedCard.tsx', 'CardFace.tsx', 'printed.ts', 'shown.ts', 'here.ts', 'shows.ts', 'ai-list.ts']) {
    const code = text(`src/game/${file}`);
    for (const line of [CREDIT, WORDS, FACE_CREDIT]) assert.ok(!code.includes(line), `src/game/${file} repeats a line of the entries: "${line}"`);
    assert.doesNotMatch(code, /make-art/, `src/game/${file} imports the script of the record`);
  }
  // What the site says of the art in its own texts: that no licence was given, in plain words, and
  // nothing that reads as a yes.
  const texts = game.texts.en;
  assert.match(texts['credits.ground.title'], /without a licence/);
  assert.match(texts['credits.ground.intro'], /No licence was given for them and nobody was asked\..*its owner's decision of 5 December 2026.*removed the same day if the publisher asks\./);
  for (const key of ['credits.ground.title', 'credits.ground.intro', 'es.info.art', 'es.missing.art']) {
    assert.doesNotMatch(texts[key], /with (the )?permission|allowed|licensed|courtesy|consent|authori[sz]ed|approved|AI-made/i, key);
  }
  assert.match(texts['es.info.art'], /shown without a licence/);
  assert.match(texts['es.missing.art'], /shown without a licence/);
  // The note sends a visitor where the thing is. The credits page has the ways the edges are extended,
  // in its sentence over the pictures, and no line for a card: the page's script gets the credit and
  // the ground of an entry and nothing else of it. Which way it is for each card is in the record.
  assert.match(texts['es.missing.art'], /The credits page says in what ways; which of them it is for each card is written down in the site's repository, in data\/art\.json\.$/);
  assert.match(texts['credits.ground.intro'], /extended for this site, by an image-editing model from the printed picture or by mirroring and blurring the card's own art\./);
  assert.doesNotMatch(texts['es.missing.art'], /credits page (says|lists|names|shows) (what|how)[^.;]* (each|every card)\b/i, 'es.missing.art: the credits page has no line for a card');
  for (const [id, card] of lines) assert.ok(['model', 'model-part', 'mirror'].includes(card.edges), `${RECORD}, ${id}: how its edges are extended`);
});

test('NOTICE and the README say that the pictures have no licence, and the README has the steps that take the art off, with what they do not gain', () => {
  const notice = text('NOTICE').replace(/\s+/g, ' ');
  assert.match(notice, /The pictures in public\/art\/ are the art of the printed cards of Everdell's base game, by Andrew Bosley, and belong to Tabletop Tycoon, Inc\. No licence was given for them and nobody was asked: these pictures are in the repository without a licence\./);
  assert.match(notice, /src\/game\/shown\.ts is the one switch/);
  assert.ok(notice.includes(`${record.model.name}, ${record.model.licence}`), 'NOTICE names the model that extended the edges, and its licence');
  assert.match(notice, /The MIT License does not cover them, and nobody may take them from here as free to use\./);

  const readme = text('README.md');
  const from = readme.indexOf("\n## How to take the cards' art off\n");
  assert.ok(from > 0, 'README.md has the section "How to take the cards\' art off"');
  assert.ok(from < readme.indexOf('\n## How to take this site down\n'), 'it stands before the steps for the whole site');
  const section = readme.slice(from, readme.indexOf('\n## ', from + 4)).replace(/\s+/g, ' ');
  // The steps, in their order: the switch, the test, the push, the look.
  const steps = ['`src/game/shown.ts`', '`export const ART_SHOWN = false;`', '`npm test`', 'to `main`', 'no address under `art/`'];
  let at = -1;
  for (const step of steps) {
    const next = section.indexOf(step, at + 1);
    assert.ok(next > at, `README.md, "How to take the cards' art off": "${step}" is missing or out of its order`);
    at = next;
  }
  assert.match(section, /one commit/);
  // What the step gains is said with what it does not: an earlier commit still has the files.
  assert.match(section, /A file of an earlier commit stays reachable/);
  assert.match(section, /browser/);
  assert.match(section, /archive/i);
  // And the whole README says of the art what is the case, wherever it speaks of it.
  const whole = readme.replace(/\s+/g, ' ');
  // Its numbers are the record's: how the edges of how many cards were extended, the faces, the files and their bytes.
  const faces = lines.filter(([, card]) => card.face).length;
  for (const sentence of [
    `for ${record.counts.model} cards by an image-editing model from the printed picture (${record.model.name}, ${record.model.licence}), for ${record.counts['model-part']} by the model in a part of the extension and by mirroring and blurring the card's own art in the rest, for ${record.counts.mirror} by mirroring and blurring alone`,
    `At the foot of ${faces} constructions stands the face of the paired critter`,
    `three WebP files (${record.widths.slice(0, -1).join(', ')} and ${record.widths.at(-1)} px wide); the ${lines.length * record.widths.length + faces} files of the folder are ${record.bytes.all.toLocaleString('en-US')} bytes`,
  ]) {
    assert.ok(whole.includes(sentence), `README.md does not say: "${sentence}"`);
  }
  assert.match(whole, /No licence was given for (them|it|these pictures)/);
  assert.doesNotMatch(whole, /shows none of the game's art|None of the games' art/, 'README.md says that the site shows none of the art');
  assert.doesNotMatch(whole, /art (is|are) (shown|used) with (the )?permission|permission of (the publisher|Tabletop Tycoon)/i);
});
