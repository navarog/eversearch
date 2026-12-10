// What holds for the pictures that an AI model made for entries beyond Everdell's base game
// (public/ai/), and for what an entry shows for a picture at all.
//
// The site shows such pictures on its owner's ruling, each on the record as made by a model and each
// with the words that say so. So this file holds: which entries show what (the 48 the art of their
// printed card, the entries of the list's names a model's picture, an entry that carries a base
// card's name never one); that every file is the one the list names and the folder holds no other;
// that every entry of the credits is the one the script writes, in the kit's form, and names the one
// model; the budget; what the list keeps of a picture's record and what it never keeps; the form of
// the record of own prints and same-print checks; the setting, and what the site says with it on and
// off; and the step that takes a list, with each of its refusals on a row made up here.
//
// It holds for any list: the pictures of today, more, fewer, none. It reads no picture's pixels.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { AI_FILES, AI_ON } from '../src/game/ai-list.ts';
import { AI_ANY, AI_CREDIT, AI_MADE, AI_MADE_PLAIN, AI_MADE_WITH_CARDS, AI_ON_CARDS } from '../src/game/config.ts';
import { RULING } from '../src/game/make-drawn.mjs';
import { isFramed } from '../src/game/place.ts';
import { AI_SHOWN, ART_SHOWN } from '../src/game/shown.ts';
import { baseOf, isBase, recordsOf, shows } from '../src/game/shows.ts';
import {
  BUDGET,
  CARD_KINDS,
  COLUMNS,
  CREDIT,
  CUTS,
  FOLDER,
  HEIGHTS,
  LICENCE,
  LIST_FILE,
  MODEL,
  QUALITY,
  RECORD,
  SIDE,
  TERMS,
  checkList,
  checkRow,
  command,
  encoder,
  entriesFor,
  isAi,
  listFile,
  readList,
  readRecords,
  take,
  webpSize,
} from '../src/game/take-ai.mjs';

const game = await loadGame();
const cards = loadCards();
const whole = readJson('data/sources.json');
const sources = whole.assets;
const record = readJson(RECORD);
const prints = readJson('data/prints.json');
const printed = new Set(readJson('data/printed.json').cards.map((card) => card.id));
const text = (file) => readFileSync(path.join(root, file), 'utf8');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const part = (id) => id.slice(id.indexOf(':') + 1);
const pictures = Object.entries(record.pictures);
const texts = game.texts.en;

/** The site's records, as here.ts hands them to the rule. */
const records = (given = {}) => recordsOf({ cards, prints, ai: AI_ON, artShown: ART_SHOWN, aiShown: AI_SHOWN, ...given });
/** The entries that carry the name of a card of the base game: the ones a model's picture never stands on. */
const named = cards.filter((card) => baseOf(card, records()) !== undefined);

test('what an entry shows: the 48 their printed card, the entries of the list\'s names a picture a model made, and no entry with a base card\'s name ever one', () => {
  const here = text('src/game/here.ts');
  // The page hands the rule the site's own records: the list, the record of the prints, the two settings.
  assert.match(here, /recordsOf\(\{\s*cards: cardData\.cards[^}]*prints: \{ same[^}]*own[^}]*checks[^}]*\},\s*ai: AI_ON,\s*artShown: ART_SHOWN,\s*aiShown: AI_SHOWN,\s*\}\)/);
  const shown = new Map(cards.map((card) => [card.id, shows(card, records())]));
  const of = (as) => cards.filter((card) => shown.get(card.id).as === as);

  // The 48: the entries drawn in the printed card's frame, which are the cards of data/printed.json.
  assert.deepEqual(of('printed').map((card) => card.id).sort(), [...printed].sort());
  assert.deepEqual(of('printed'), cards.filter((card) => isFramed(card) && card.kind !== 'forest'));
  assert.ok(of('printed').every(isBase));

  // A model's picture: exactly the entries of the list's names, counted from the list, each with the
  // picture its name has. With the setting off none shows one, and the list is as it was.
  const listed = pictures.flatMap(([card, line]) => line.entries.map((id) => [id, card]));
  assert.deepEqual(Object.entries(AI_ON), listed, `${LIST_FILE}: run "npm run ai:take"`);
  assert.equal(record.counts.entries, listed.length);
  assert.deepEqual(of('ai').map((card) => [card.id, shown.get(card.id).picture]).sort(), AI_SHOWN ? [...listed].sort() : []);
  const on = new Map(cards.map((card) => [card.id, shows(card, records({ aiShown: true }))]));
  assert.deepEqual(cards.filter((card) => on.get(card.id).as === 'ai').map((card) => card.id).sort(), listed.map(([id]) => id).sort());
  const off = cards.filter((card) => shows(card, records({ aiShown: false })).as === 'ai');
  assert.deepEqual(off, [], 'with the setting off no entry shows a picture a model made');

  // Every entry of a name shows the one picture: the entries of a picture are all the critters and
  // constructions of the site with its id part, and each has the picture's name.
  const byBox = {};
  for (const [card, line] of pictures) {
    const all = cards.filter((entry) => part(entry.id) === card && CARD_KINDS.includes(entry.kind));
    assert.deepEqual(line.entries, all.map((entry) => entry.id), `${card}: its entries are the cards of that name`);
    assert.ok(line.entries.length > 0, `${card}: a picture that no entry shows`);
    for (const entry of all) {
      assert.equal(entry.name, line.name, `${entry.id}: the picture is for "${line.name}"`);
      assert.ok(!isBase(entry), `${entry.id}: a card of the base game has its own printed art`);
      byBox[entry.box ?? entry.game] = (byBox[entry.box ?? entry.game] ?? 0) + 1;
    }
  }
  assert.equal(sum(Object.values(byBox)), listed.length, 'the entries by box are the entries of the list');
  assert.equal(new Set(listed.map(([id]) => id)).size, listed.length, 'no entry is named twice');

  // An entry of Duo or Emerland with the id part of one of the 48, and the entry the record names as a
  // base card in another spelling: none is on the list, and none would show a picture that a list
  // named for it. With no print and no check on record, each is words.
  const base = new Set(cards.filter(isBase).map((card) => part(card.id)));
  const byPart = cards.filter((card) => ['duo', 'emerland'].includes(card.game) && base.has(part(card.id)));
  assert.deepEqual(named.map((card) => card.id).sort(), [...byPart.map((card) => card.id), ...prints.same.map((line) => line.entry)].sort());
  assert.ok(named.length > 0 && prints.same.length > 0);
  const planted = records({ ai: { ...AI_ON, ...Object.fromEntries(named.map((card) => [card.id, 'planted'])) }, aiShown: true });
  for (const card of named) {
    assert.equal(AI_ON[card.id], undefined, `${card.id} carries the name of a base card and is on the list`);
    assert.notEqual(shows(card, planted).as, 'ai', `${card.id} would show a picture a model made`);
    const line = shown.get(card.id);
    const own = prints.own.find((one) => one.entry === card.id);
    const check = prints.checks.find((one) => one.entry === card.id);
    assert.equal(line.as, ART_SHOWN && own ? 'own' : ART_SHOWN && check ? 'base' : 'words', card.id);
  }
  // Every other entry is words on a sheet.
  assert.equal(of('printed').length + of('ai').length + of('own').length + of('base').length + of('words').length, cards.length);
});

test('every file of the list is in public/ai/ with its size, its bytes and its SHA-256, and the folder holds no other', () => {
  const namedFiles = new Map(pictures.flatMap(([card, line]) => Object.entries(line.files).map(([name, file]) => [name, { ...file, card, cut: line.cut }])));
  const inFolder = hasFile(FOLDER) ? readdirSync(path.join(root, FOLDER)).sort() : [];
  assert.deepEqual(inFolder, [...namedFiles.keys()].sort(), `${FOLDER}/ holds the files of ${RECORD} and no other: run "npm run ai:take"`);
  assert.equal(hasFile(FOLDER), pictures.length > 0, 'the folder is there while the list holds a picture');
  for (const [name, { width, height, bytes, sha256: stated, card, cut }] of namedFiles) {
    const file = readFileSync(path.join(root, FOLDER, name));
    assert.equal(file.length, bytes, `${name}: its bytes`);
    assert.equal(sha256(file), stated, `${name} is not the file ${RECORD} names`);
    assert.deepEqual(webpSize(file), [width, height], `${name}: the size of the picture`);
    // A file is named after the id part of its card and its width: the entries of one name share it.
    assert.equal(name, `${card}-${width}.webp`);
    assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*-\d+\.webp$/);
    // What is shown of a picture is the cut of its kind, whole, at one of the three heights: never a tighter cut.
    assert.ok(HEIGHTS.includes(height) && width === Math.round((CUTS[cut].width * height) / SIDE), `${name}: ${width} by ${height} is not the ${cut}'s cut at a height of the list`);
  }
  for (const [card, line] of pictures) {
    assert.deepEqual(Object.values(line.files).map((file) => file.height), HEIGHTS, `${card}: a file for each height`);
    assert.ok(line.cut in CUTS, `${card}: its cut`);
    // A critter's cut, the wider one, where every entry of the name is a critter: an entry whose kind the list does not tell is cut as a construction, unless its row said otherwise.
    const kinds = new Set(line.entries.map((id) => cards.find((entry) => entry.id === id).kind));
    if (line.cut === 'critter') assert.ok(!kinds.has('construction'), `${card}: a construction with the critter's cut`);
    if (kinds.size === 1 && kinds.has('critter')) assert.equal(line.cut, 'critter', card);
  }
  // The page's list has the sizes of each picture's files, the smallest first.
  assert.deepEqual(AI_FILES, Object.fromEntries(pictures.map(([card, line]) => [card, Object.values(line.files).map((file) => [file.width, file.height]).sort((a, b) => a[0] - b[0])])));
  assert.equal(text(LIST_FILE), listFile(record), `${LIST_FILE} is not the file ai:take writes`);
  // The cut of each kind lies inside the picture, from its middle, and is every row.
  assert.deepEqual(record.cuts, CUTS);
  for (const { left, width } of Object.values(CUTS)) assert.ok(left === Math.floor((SIDE - width) / 2) && left + width <= SIDE);
  assert.deepEqual([record.side, record.heights, record.quality, record.model, record.licence], [SIDE, HEIGHTS, QUALITY, MODEL, LICENCE]);
  // One command makes a file: a cut, a scale, an encode, with no metadata, and nothing that paints.
  const steps = command('in.png', 'construction', HEIGHTS[0], 'out.webp');
  assert.deepEqual(steps, ['in.png', '-crop', '942x1024+41+0', '+repage', '-resize', '205x223!', '-strip', '-quality', '82', '-define', 'webp:method=6', 'out.webp']);
});

test('the budget: no file above 92,000 bytes, the files of one picture at most 150,000, all of them at most 4,500,000', () => {
  assert.deepEqual(BUDGET, { file: 92_000, picture: 150_000, all: 4_500_000 });
  assert.deepEqual(record.budget, BUDGET);
  const all = pictures.flatMap(([, line]) => Object.values(line.files));
  for (const [card, line] of pictures) {
    for (const [name, file] of Object.entries(line.files)) assert.ok(file.bytes <= BUDGET.file, `${name}: ${file.bytes} bytes`);
    assert.ok(sum(Object.values(line.files).map((file) => file.bytes)) <= BUDGET.picture, `${card}: its files together`);
  }
  assert.ok(sum(all.map((file) => file.bytes)) <= BUDGET.all, `all the files: ${sum(all.map((file) => file.bytes))} bytes`);
  // The sums and the counts the list states are the files'.
  for (const height of HEIGHTS) assert.equal(record.bytes[height], sum(all.filter((file) => file.height === height).map((file) => file.bytes)), `the bytes at ${height} px`);
  assert.equal(record.bytes.all, sum(all.map((file) => file.bytes)));
  assert.deepEqual(record.counts, { pictures: pictures.length, entries: sum(pictures.map(([, line]) => line.entries.length)), files: all.length });
  // The files in the folder are what is counted: nothing is shipped beside them.
  if (hasFile(FOLDER)) assert.equal(sum(readdirSync(path.join(root, FOLDER)).map((name) => statSync(path.join(root, FOLDER, name)).size)), record.bytes.all);
});

/** What the list keeps of a picture's record, and what no file of data/ ever holds. */
const KEPT = ['model', 'weights', 'license', 'prompt', 'negative_prompt', 'seed', 'steps', 'width', 'height', 'sha256', 'bytes', 'day', 'licence_name', 'licence_read_at', 'licence_read_on'];
const NEVER = ['job_id', 'gpu_seconds', 'model_from', 'batch', 'jobs_sha256', 'job', 'try', 'made_at', 'images_in'];

/** What the words that went into the model never name, and what the model was told to leave out of every picture. */
const AFTER_THE_GAME = /everdell|emerland|tabletop tycoon|tycoon games|starling games|bosley|dized/i;
const LEFT_OUT = ['text', 'letters', 'numbers', 'signature', 'watermark', 'logo', 'frame', 'person'];

test('the list keeps of each picture how it was made, names the one model and its licence, and holds nothing of the run that made it', () => {
  for (const [card, line] of pictures) {
    assert.deepEqual(Object.keys(line), ['name', 'entries', 'cut', 'encoder', 'files', 'record'], card);
    assert.deepEqual(Object.keys(line.record), KEPT, `${card}: what the list keeps of the record`);
    const made = line.record;
    assert.deepEqual([made.model, made.weights, made.license, made.licence_name], [MODEL, MODEL, 'apache-2.0', LICENCE], `${card}: the model, the weights and their licence`);
    assert.match(made.licence_read_at, /^https:\/\/\S+$/, `${card}: where the licence was read`);
    for (const day of [made.day, made.licence_read_on]) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)), `${card}: a day`);
    // The picture as the model gave it is not in the repository: the list has its checksum, its size and its bytes.
    assert.deepEqual([made.width, made.height], [SIDE, SIDE], card);
    assert.match(made.sha256, /^[0-9a-f]{64}$/);
    assert.ok(Number.isInteger(made.bytes) && made.bytes > 0 && Number.isInteger(made.seed) && typeof made.prompt === 'string' && made.prompt.trim() !== '', card);
    // The words that went into the model describe a thing in plain words. They name no game of the site, not the
    // publisher or its imprint, not the artist of the printed cards and not Dized: a picture is made from a
    // description, never after the game. Some describe a thing by the word that is also a card's name (a bridge).
    assert.doesNotMatch(`${made.prompt} ${made.negative_prompt}`, AFTER_THE_GAME, `${card}: the words that went into the model name the game, whose it is or who painted it`);
    // And the model was told what to leave out: writing, a mark, a frame, a person.
    const leftOut = String(made.negative_prompt).split(/\s*,\s*/);
    for (const word of LEFT_OUT) assert.ok(leftOut.includes(word), `${card}: the words the model was told to leave out do not have "${word}"`);
    assert.match(line.encoder, /^ImageMagick \S+, libwebp \S+$/, `${card}: the tool that cut, scaled and encoded it`);
  }
  // No other model is named anywhere in the list, and no other licence. The list's head names the one
  // model the step takes, also while the list holds no picture.
  const said = text(RECORD);
  assert.deepEqual([...new Set(said.match(/Qwen\/[\w.-]+/g) ?? [])], [MODEL]);
  // No file of data/ holds a field of the run: the id of a job, its seconds, where the model lay, the
  // name of a batch or its checksum, a try's number. And the list holds no path of a machine and no
  // name of a picture as the run named it.
  const files = (folder) => readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? files(`${folder}/${one.name}`) : [`${folder}/${one.name}`]));
  for (const file of files('data').filter((name) => /\.(json|tsv|txt|md)$/.test(name))) {
    const found = NEVER.slice(0, 5).filter((field) => new RegExp(`"${field}"\\s*:|(^|\\t)${field}(\\t|$)`, 'm').test(text(file)));
    assert.deepEqual(found, [], `${file} holds a field of the run that made the pictures`);
  }
  for (const field of NEVER) assert.doesNotMatch(said, new RegExp(`"${field}"\\s*:`), `${RECORD} has "${field}"`);
  // A path of a machine is a value that begins at a root, at a home folder or at a drive; the picture as it
  // was handed over is a PNG file, and the site has WebP files alone.
  const handedOver = /"(\/|~\/|[A-Za-z]:\\\\)|\.png\b/;
  assert.doesNotMatch(said, handedOver, `${RECORD} names a path of a machine or a picture as it was handed over`);
  assert.doesNotMatch(JSON.stringify(sources.filter(isAi)), handedOver);
});

test('every entry of such a picture is the one ai:take writes, in the kit\'s form for a picture made by a model, with the ruling as its permission and no licence', () => {
  const entries = pictures.flatMap(([card, line]) => entriesFor(card, line, whole.modelPictures));
  const mine = sources.filter(isAi);
  assert.deepEqual(mine, entries, 'data/sources.json: run "npm run ai:take"');
  assert.deepEqual(mine.map((entry) => path.basename(entry.file)).sort(), hasFile(FOLDER) ? readdirSync(path.join(root, FOLDER)).sort() : [], 'an entry for each file, and a file for each entry');
  // They stand together, before the cards' own art: one group on the credits page.
  const at = sources.map((entry, index) => (isAi(entry) ? index : -1)).filter((index) => index >= 0);
  if (at.length > 0) {
    assert.equal(at.at(-1) - at[0] + 1, at.length, 'the entries stand together');
    const art = sources.findIndex((entry) => typeof entry.file === 'string' && entry.file.startsWith('public/art/'));
    if (art >= 0) assert.equal(at.at(-1) + 1, art, 'right before the cards\' own art');
  }
  assert.deepEqual({ by: whole.modelPictures.by, record: whole.modelPictures.ruling, terms: TERMS }, RULING, 'the ruling, as the site\'s other entries of a model\'s work have it');
  for (const entry of mine) {
    const line = record.pictures[path.basename(entry.file).replace(/-\d+\.webp$/, '')];
    assert.deepEqual(
      { kind: entry.kind, author: entry.author, source: entry.source, permission: entry.permission, credit: entry.credit },
      { kind: 'art', author: MODEL, source: 'original', permission: RULING, credit: CREDIT },
      entry.file,
    );
    assert.deepEqual(entry.madeByModel, {
      model: MODEL,
      weights: { name: MODEL, licence: LICENCE, licenceUrl: line.record.licence_read_at },
      day: line.record.day,
      prompt: line.record.prompt,
      seed: line.record.seed,
    });
    // The title is the card's name, at the widest file, and the name with the width at the others.
    assert.ok(entry.title === line.name || new RegExp(`^${line.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, \\d+ px wide$`).test(entry.title), entry.file);
    // No licence: the picture is not open. No ground: nobody's art is shown here. And the file as the model gave it is not kept.
    for (const field of ['licence', 'licenceUrl', 'licenceFile', 'ground', 'original', 'copies', 'ornament']) assert.equal(entry[field], undefined, `${entry.file} has "${field}"`);
  }
  // The line of every entry says what the picture is and what it is not, and is the line the page shows under it.
  assert.equal(CREDIT, "AI-made for this site. Not the game's art.");
  assert.equal(AI_CREDIT, CREDIT);
  assert.equal(texts['es.ai.credit'], CREDIT);
  // No entry of the record that names this model is anything but such a picture, and no entry of such a picture names another.
  for (const entry of sources) assert.equal(entry.madeByModel?.model === MODEL || entry.author === MODEL, isAi(entry), entry.file ?? entry.title);
});

/** A sentence that compares a picture with a printed card: "shows what the printed card shows", "does not show what a printed card shows". */
const LIKE_THE_PRINT = /\bshow(s|n|ing)? what (a|the|its|their|any|each|that) printed cards? (shows?|has|have|carr(y|ies))\b/i;

test('the words with such a picture say that a model made it for this site, and nothing calls it the card\'s art or says what it shows', () => {
  assert.equal(texts['es.ai.alt'], 'A picture made by an AI model for this site.');
  assert.equal(texts['es.ai.mark'], 'AI-made');
  assert.equal(texts['card.picture.model'], 'Made by an AI model.');
  const face = text('src/game/CardFace.tsx');
  // The picture's own words are texts of the table, and the part types none.
  for (const key of ['es.ai.alt', 'es.ai.credit', 'es.ai.mark', 'card.picture.model']) assert.ok(face.includes(`t('${key}')`), `CardFace.tsx shows ${key}`);
  // In its place a screen reader is told what it is, and no word of what it shows: no printed card was read for it.
  assert.match(face, /alt: t\('es\.ai\.alt'\)/);
  // The words that say so stand with the picture in each of its three places.
  assert.match(face, /place === 'low' \? \[t\('es\.ai\.mark'\)\] : \[t\('es\.ai\.credit'\), place === 'opened' \? t\('card\.picture\.model'\) : undefined\]/);
  // It is drawn only while its entry stands among the credits.
  assert.match(face, /if \(!widest \|\| !sources\.some\(\(entry\) => entry\.file === `public\/\$\{file\(widest\[0\]\)\}`\)\) return null;/);
  // No sentence about these pictures calls one the card's art, the game's art or an illustration, and none names what a picture shows.
  const about = [texts['es.ai.alt'], texts['es.ai.credit'], texts['es.ai.mark'], texts['card.picture.model'], AI_MADE_WITH_CARDS, texts['credits.model.intro']];
  for (const words of about) {
    assert.doesNotMatch(words, /\b(card's|cards') (own )?art\b|illustrat|\bartwork\b|\bdepict|\bofficial\b/i, words);
    assert.doesNotMatch(words.replace(/(Not|none of them is|None of them is) the game's art/g, ''), /the game's art/, `"${words}" calls a picture the game's art`);
  }
  // Nobody compared a picture with a printed card. So no text of the page, neither NOTICE nor the README and
  // not the note of the list says that a picture shows what a printed card shows, or that it does not: what
  // is known is that no printed card was read for it.
  for (const [where, words] of [...Object.entries(texts), ['NOTICE', text('NOTICE')], ['README.md', text('README.md')], [`the note of ${RECORD}`, record.note]]) {
    assert.doesNotMatch(words.replace(/\s+/g, ' '), LIKE_THE_PRINT, `${where} says whether a picture shows what a printed card shows`);
  }
  // The style sheet shows the picture whole wherever it stands: no rule cuts into it.
  const css = text('src/game/theme.css');
  const rules = [...css.matchAll(/(\.es-pic[^{]*)\{([^}]*)\}/g)];
  assert.ok(rules.length >= 8, 'the rules of the picture on a sheet');
  for (const [, selector, body] of rules) assert.doesNotMatch(body, /object-fit:\s*cover|object-position|clip-path|aspect-ratio/, `${selector.trim()} cuts into the picture`);
  // The credits page shows each file of the record small, in a box that the kit has a picture fill: there too such a picture is whole.
  assert.match(css, /\.kit-credits__thumb\[src\*='\/ai\/'\] \{\s*object-fit: contain;\s*\}/, 'theme.css shows the small picture of the credits page whole');
  // The room of the picture in a tall place is what the sheet's own place leaves (place.ts).
  assert.match(css, /\.es-pic\[data-place='tall'\] \{\s*height: calc\(100% - 232px\);/);
  assert.match(text('src/game/place.ts'), /export const SHEET_HEIGHT = 232;/);
});

test('the setting for the pictures a model made stands beside the switch for the art, and what the site says goes by the list and by the setting', () => {
  assert.match(text('src/game/shown.ts'), /^export const AI_SHOWN = (true|false);$/m);
  assert.equal(AI_ANY, pictures.length > 0);
  assert.equal(AI_ON_CARDS, AI_ANY && AI_SHOWN);
  // The one sentence about what a model made: while the site holds such a picture, its files are in the
  // built site and its lines on the credits page, whatever the setting, so the sentence names them by
  // the list. Without one it says nothing of them.
  assert.equal(AI_MADE, AI_ANY ? AI_MADE_WITH_CARDS : AI_MADE_PLAIN);
  assert.equal(texts['footer.model'], AI_MADE);
  assert.equal(texts['es.info.sentence'], AI_MADE);
  assert.doesNotMatch(AI_MADE_PLAIN, /cards|pictures/);
  assert.match(AI_MADE_WITH_CARDS, /^The background, the ornaments and the pictures for cards beyond Everdell's base game are AI-made for this site\. None of them is the game's art\.$/);
  // The credits page, over what a model made: with such pictures it says how they were made, and
  // that they stand on no card while the setting is off; without one it speaks of code alone.
  const intro = texts['credits.model.intro'];
  assert.equal(/The pictures for cards beyond Everdell's base game were generated by an image model from words alone: no printed card was read for them\. No person drew any of these\./.test(intro), AI_ANY);
  assert.equal(intro.endsWith('The pictures for cards stand on no card at present.'), AI_ANY && !AI_SHOWN);
  assert.equal(intro.startsWith('An AI model wrote these pictures as code for this site;'), !AI_ANY);
  assert.match(intro, /none of them is the game's art/i);
  assert.match(intro, /They are not offered for reuse\./);
  // The round button says of the art that it is on the 48, never of every picture on a card.
  assert.match(texts['es.info.art'], /^The pictures on the 48 critters and constructions of Everdell's base game are the printed cards' own art, by Andrew Bosley/);
  // Nothing of the site reads the setting but the rule and the words: the build ships what public/ holds.
  for (const file of ['build.ts', 'place.ts', 'PrintedCard.tsx', 'printed.ts']) assert.doesNotMatch(text(`src/game/${file}`), /AI_SHOWN|ai-list/, `src/game/${file}`);
  assert.match(text('src/game/shown.ts'), /It does not take the files out of the\s+\* built site/);
});

/** The problems of the record of own prints and same-print checks, in words. */
function printProblems(given, all, credits) {
  const problems = [];
  const byId = new Map(all.map((card) => [card.id, card]));
  const letters = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const day = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  const words = (value) => typeof value === 'string' && value.trim() !== '';
  for (const key of ['same', 'own', 'checks']) if (!Array.isArray(given[key])) problems.push(`"${key}" is no list`);
  if (problems.length > 0) return problems;
  for (const line of given.same) {
    const [entry, base] = [byId.get(line.entry), byId.get(line.base)];
    if (!entry || !base) problems.push(`same: ${line.entry} or ${line.base} is no entry`);
    else if (!isBase(base) || isBase(entry)) problems.push(`same: ${line.base} is no card of the base game, or ${line.entry} is one`);
    else if (letters(entry.name) !== letters(base.name) || entry.name === base.name) problems.push(`same: "${entry.name}" is not "${base.name}" in another spelling`);
    else if (part(entry.id) === part(base.id)) problems.push(`same: ${line.entry} has the id part of ${line.base} already`);
  }
  const rule = recordsOf({ cards: all, prints: { same: given.same }, ai: {}, artShown: true, aiShown: true });
  const base = (id) => (byId.has(id) ? baseOf(byId.get(id), rule) : undefined);
  const seen = new Set();
  for (const [list, line] of [...given.own.map((one) => ['own', one]), ...given.checks.map((one) => ['checks', one])]) {
    if (base(line.entry) === undefined) problems.push(`${list}: ${line.entry} is no entry that carries the name of a base card`);
    if (seen.has(`${list} ${line.entry}`)) problems.push(`${list}: ${line.entry} has two lines`);
    seen.add(`${list} ${line.entry}`);
  }
  for (const line of given.own) {
    const entry = credits.find((one) => one.file === line.file);
    if (typeof line.file !== 'string' || !line.file.startsWith('public/art/')) problems.push(`own: ${line.entry}: "${line.file}" is no file of public/art/`);
    else if (!entry || entry.ground === undefined || entry.permission !== undefined || entry.madeByModel !== undefined || !String(entry.source).startsWith('https://')) {
      problems.push(`own: ${line.entry}: ${line.file} has no entry on a ground, with the address it was taken from`);
    }
    if (!words(line.shows)) problems.push(`own: ${line.entry}: no words for what the picture shows`);
  }
  for (const line of given.checks) {
    if (line.base !== base(line.entry)) problems.push(`checks: ${line.entry}: "${line.base}" is not the card of the base game with its name`);
    if (!Array.isArray(line.held) || line.held.length !== 2 || !line.held.every(words)) problems.push(`checks: ${line.entry}: "held" names the two printed cards that were held against each other`);
    if (!words(line.by)) problems.push(`checks: ${line.entry}: by whom`);
    if (!day(line.day)) problems.push(`checks: ${line.entry}: on which day (YYYY-MM-DD)`);
    if (!words(line.from)) problems.push(`checks: ${line.entry}: from what`);
    else if (/rule ?book|\bshop\b|\bstore\b|database|boardgamegeek|\bbgg\b|\bwiki/i.test(line.from)) problems.push(`checks: ${line.entry}: a rulebook, a shop and a card database are no source`);
  }
  return problems;
}

test('the record of own prints and same-print checks has its form: a check names the base card with the entry\'s name, the Clocktower by its line', () => {
  assert.deepEqual(Object.keys(prints), ['note', 'same', 'own', 'checks']);
  assert.deepEqual(printProblems(prints, cards, sources), []);
  // The Clocktower: a line of the record, and nothing read off its spelling by the code.
  assert.deepEqual(prints.same, [{ entry: 'duo:clocktower', base: 'base:clock-tower' }]);
  const code = (file) => text(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const file of ['src/game/shows.ts', 'src/game/here.ts', 'src/game/take-ai.mjs', 'src/game/CardFace.tsx']) {
    assert.doesNotMatch(code(file), /clock-?tower/i, `${file} names a card: the record does, and the code reads it there`);
  }
  assert.equal(baseOf(cards.find((card) => card.id === 'duo:clocktower'), records()), 'base:clock-tower');
  // The form holds lines made up here, so that it is no test of two empty lists alone.
  const art = sources.find((entry) => entry.ground !== undefined) ?? { file: 'public/art/x-733.webp', ground: {}, source: 'https://example.org/x' };
  const good = {
    same: prints.same,
    own: [{ entry: 'duo:castle', file: art.file, shows: 'A castle on a hill' }],
    checks: [
      { entry: 'duo:clocktower', base: 'base:clock-tower', held: ['the Clocktower of a printed Everdell Duo', 'the Clock Tower of a printed Everdell'], by: 'someone', day: '2026-12-09', from: 'the two printed cards' },
      { entry: 'emerland:inn', base: 'base:inn', held: ['a', 'b'], by: 'someone', day: '2026-12-09', from: 'the two printed cards' },
    ],
  };
  assert.deepEqual(printProblems(good, cards, [art]), []);
  const bad = (change, words) => {
    const changed = structuredClone(good);
    change(changed);
    const problems = printProblems(changed, cards, [art]);
    assert.ok(problems.some((problem) => words.test(problem)), `${words}: ${JSON.stringify(problems)}`);
  };
  bad((one) => (one.checks[0].base = 'base:castle'), /is not the card of the base game with its name/);
  bad((one) => (one.checks[1].base = 'base:castle'), /is not the card of the base game with its name/);
  bad((one) => (one.checks[1].entry = 'pearlbrook:pirate-ship'), /no entry that carries the name of a base card/);
  bad((one) => (one.checks[0].held = ['one card']), /held against each other/);
  bad((one) => (one.checks[0].by = ''), /by whom/);
  bad((one) => (one.checks[0].day = '9 December'), /on which day/);
  bad((one) => (one.checks[0].from = 'the rulebook of Everdell Duo'), /no source/);
  bad((one) => (one.checks[0].from = 'a card database'), /no source/);
  bad((one) => (one.own[0].file = 'public/ai/castle-537.webp'), /no file of public\/art\//);
  bad((one) => (one.own[0].entry = 'newleaf:bank'), /no entry that carries the name of a base card/);
  bad((one) => delete one.own[0].shows, /what the picture shows/);
  bad((one) => one.same.push({ entry: 'duo:castle', base: 'base:castle' }), /has the id part|is not "Castle" in another spelling/);
  bad((one) => (one.same = [{ entry: 'duo:clocktower', base: 'base:castle' }]), /in another spelling/);
  assert.ok(printProblems({ ...good, own: [{ ...good.own[0] }] }, cards, []).some((problem) => /no entry on a ground/.test(problem)));
});

// ------------------------------------------------------------------ the step that takes a list

/** A site made up for the step: a card of the base game, entries that carry its name, entries beyond it. */
const MADE_UP_CARDS = [
  { id: 'base:castle', name: 'Castle', game: 'everdell', box: 'base', kind: 'construction' },
  { id: 'base:clock-tower', name: 'Clock Tower', game: 'everdell', box: 'base', kind: 'construction' },
  { id: 'duo:castle', name: 'Castle', game: 'duo', box: 'duo', kind: 'construction' },
  { id: 'duo:clocktower', name: 'Clocktower', game: 'duo', box: 'duo', kind: 'construction' },
  { id: 'newleaf:lantern-house', name: 'Lantern House', game: 'everdell', box: 'newleaf', kind: 'construction' },
  { id: 'duo:lantern-house', name: 'Lantern House', game: 'duo', box: 'duo', kind: 'construction' },
  { id: 'legends:moss-vole', name: 'Moss Vole', game: 'everdell', box: 'legends', kind: 'critter' },
  { id: 'emerland:reed-hut', name: 'Reed Hut', game: 'emerland', box: 'emerland', kind: 'city' },
  { id: 'special-event:lantern-house', name: 'Lantern House', game: 'everdell', box: 'newleaf', kind: 'special-event' },
];
const MADE_UP_PRINTS = { same: [{ entry: 'duo:clocktower', base: 'base:clock-tower' }], own: [], checks: [] };

/** A file with the header of a PNG of that size: the step reads the header and the bytes, never the pixels. */
function pngHeader(width = SIDE, height = SIDE, salt = '') {
  const bytes = Buffer.alloc(64);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  bytes.write(salt, 32, 'latin1');
  return bytes;
}

/** A folder with one picture, its record and the line of the records, as the step is handed them; `change` alters them first. */
function handed(folder, row, change = () => {}, picture = pngHeader(SIDE, SIDE, row.job)) {
  const made = {
    file: row.file,
    sha256: sha256(picture),
    bytes: picture.length,
    width: SIDE,
    height: SIDE,
    made_by: 'AI',
    model: MODEL,
    weights: MODEL,
    license: 'apache-2.0',
    prompt: 'A house with a lantern, in words of this test.',
    negative_prompt: 'text',
    seed: 7,
    steps: 40,
    images_in: [],
    made_at: '2026-12-09T17:00:00Z',
    gpu_seconds: 1,
    job_id: 'made-up',
    model_from: 'made-up',
  };
  const line = { id: row.job, batch: 'made-up', card: row.card, name: row.name, try: Number(row.try), ...made, licence_name: LICENCE, licence_read_at: 'https://example.org/licence', licence_read_on: '2026-12-05', jobs_sha256: 'made-up' };
  const all = { picture, made, line };
  change(all);
  writeFileSync(path.join(folder, row.file), all.picture);
  writeFileSync(path.join(folder, `${row.file}.json`), JSON.stringify(all.made));
  return all.line;
}

const ROW = { name: 'Lantern House', card: 'lantern-house', job: 'lantern-house-a', try: '1', file: 'lantern-house-a.png' };

test('the step that takes a list reads the five columns, and refuses a row for each thing that is wrong with it', () => {
  // The list: the five columns by name, with tabs, and the cut as a sixth.
  assert.deepEqual(COLUMNS, ['name', 'card', 'job', 'try', 'file']);
  const head = COLUMNS.join('\t');
  assert.deepEqual(readList(`${head}\n${Object.values(ROW).join('\t')}\n`), [ROW]);
  assert.deepEqual(readList(`${head}\tcut\n${Object.values(ROW).join('\t')}\tcritter\n`), [{ ...ROW, cut: 'critter' }]);
  assert.deepEqual(readList(`${head}\n`), []);
  assert.throws(() => readList('name,card,job,try,file\n'), /the columns are name, card, job, try, file/);
  assert.throws(() => readList(`${head}\tnote\nx\n`), /the columns are/);
  assert.throws(() => readList(''), /the list is empty/);
  assert.throws(() => readList(`${head}\nonly\ttwo\n`), /row 1: 2 columns/);
  assert.throws(() => readRecords('{"id":"a"}\n{"id":"a"}\n'), /two lines have the id "a"/);

  const scratch = mkdtempSync(path.join(tmpdir(), 'ai-rows-'));
  try {
    const context = (lines) => ({ folder: scratch, lines: new Map(lines.map((line) => [line.id, line])), cards: MADE_UP_CARDS, prints: MADE_UP_PRINTS });
    // A row with nothing wrong: the picture of both entries of its name, cut as a construction.
    const good = checkRow(ROW, context([handed(scratch, ROW)]));
    assert.deepEqual(good.problems, []);
    assert.deepEqual([good.picture.card, good.picture.entries, good.picture.cut], ['lantern-house', ['newleaf:lantern-house', 'duo:lantern-house'], 'construction']);
    // Of the record it keeps what the list keeps, and nothing of the run.
    assert.deepEqual(Object.keys(good.picture.record), KEPT);
    // A critter's cut where the entries are critters; an entry of Emerland is cut as a construction, unless the row says otherwise.
    const vole = { name: 'Moss Vole', card: 'moss-vole', job: 'moss-vole-b', try: '2', file: 'moss-vole-b.png' };
    assert.equal(checkRow(vole, context([handed(scratch, vole)])).picture.cut, 'critter');
    const hut = { name: 'Reed Hut', card: 'reed-hut', job: 'reed-hut-a', try: '1', file: 'reed-hut-a.png' };
    assert.equal(checkRow(hut, context([handed(scratch, hut)])).picture.cut, 'construction');
    assert.equal(checkRow({ ...hut, cut: 'critter' }, context([handed(scratch, hut)])).picture.cut, 'critter');

    /** The row is refused, in these words, when what it was handed is changed so. */
    const refused = (words, change, row = ROW) => {
      const checked = checkRow(row, context([handed(scratch, row, change)]));
      assert.equal(checked.picture, undefined, `${words}: the row was taken`);
      assert.ok(checked.problems.some((problem) => words.test(problem)), `${words}: ${JSON.stringify(checked.problems)}`);
    };
    // The checks of the picture against its record and its line.
    refused(/not the one its record names \(SHA-256\)/, (all) => (all.made.sha256 = 'f'.repeat(64)));
    refused(/not the one its line of the records names \(SHA-256\)/, (all) => (all.line.sha256 = 'f'.repeat(64)));
    refused(/not the one its record names/, (all) => (all.picture = pngHeader(SIDE, SIDE, 'another picture')));
    refused(/the line of the records names "Lantern Inn"/, (all) => (all.line.name = 'Lantern Inn'));
    refused(/names the file "other\.png"/, (all) => (all.line.file = 'other.png'));
    refused(/is try 2, the row try 1/, (all) => (all.line.try = 2));
    refused(/is for the card "lantern-inn"/, (all) => (all.line.card = 'lantern-inn'));
    // Another model, in the record or in the line, for the model or for the weights.
    refused(/the record names another model than Qwen\/Qwen-Image-2512/, (all) => (all.made.model = 'Other/Model-1'));
    refused(/the record names another model than Qwen\/Qwen-Image-2512/, (all) => (all.made.weights = 'Other/Model-1'));
    refused(/the line of the records names another model/, (all) => (all.line.model = 'Other/Model-1'));
    refused(/names the licence "other", not apache-2\.0/, (all) => (all.made.license = 'other'));
    refused(/names the licence "Other", not Apache-2\.0/, (all) => (all.line.licence_name = 'Other'));
    refused(/no https address at which the licence was read/, (all) => (all.line.licence_read_at = 'http://example.org/licence'));
    refused(/no day on which the licence was read/, (all) => delete all.line.licence_read_on);
    refused(/does not say that a model made the picture/, (all) => (all.made.made_by = 'someone'));
    // A picture that went into the model: only one made from words alone is taken.
    refused(/a picture went into the model/, (all) => (all.made.images_in = ['a-printed-card.png']));
    refused(/a picture went into the model/, (all) => delete all.made.images_in);
    refused(/the record and the line of the records differ in "prompt"/, (all) => (all.line.prompt = 'Another prompt.'));
    refused(/is 512 by 512, not 1024 by 1024 px/, (all) => {
      all.picture = pngHeader(512, 512);
      all.made.sha256 = all.line.sha256 = sha256(all.picture);
    });
    refused(/the record names 512 by 512 px/, (all) => (all.made.width = all.made.height = 512));
    refused(/no day on which the picture was made/, (all) => (all.made.made_at = 'yesterday'));
    // The name of a card of the base game, by its id part and by its name; and the entry that is one in another spelling.
    refused(/"Castle" is the name of a card of Everdell's base game \(base:castle\)/, undefined, { name: 'Castle', card: 'castle', job: 'castle-a', try: '1', file: 'castle-a.png' });
    refused(/"Clock Tower" is the name of a card of Everdell's base game/, undefined, { name: 'Clock Tower', card: 'clock-tower', job: 'clock-tower-a', try: '1', file: 'clock-tower-a.png' });
    refused(/duo:clocktower is base:clock-tower in another spelling/, undefined, { name: 'Clocktower', card: 'clocktower', job: 'clocktower-a', try: '1', file: 'clocktower-a.png' });
    // A name the site does not have, or has otherwise.
    refused(/no critter and no construction of the site has the id part "owl-roost"/, undefined, { name: 'Owl Roost', card: 'owl-roost', job: 'owl-roost-a', try: '1', file: 'owl-roost-a.png' });
    refused(/is "Lantern House" in the site's data, and the row names "Lantern Home"/, (all) => (all.line.name = 'Lantern Home'), { ...ROW, name: 'Lantern Home' });
    // What a row itself can lack.
    refused(/the cut "wide" is neither construction nor critter/, undefined, { ...ROW, cut: 'wide' });
    refused(/the column "try" is empty/, undefined, { ...ROW, try: '' });
    refused(/is no PNG file of the folder/, undefined, { ...ROW, file: '../lantern-house-a.png' });
    // A row with no picture, no record or no line.
    const none = { name: 'Lantern House', card: 'lantern-house', job: 'lantern-house-z', try: '9', file: 'lantern-house-z.png' };
    assert.ok(checkRow(none, context([])).problems.some((problem) => /no line of the records has the id "lantern-house-z"/.test(problem)));
    assert.ok(checkRow(none, context([{ id: none.job }])).problems.some((problem) => /lantern-house-z\.png is not in the folder of the pictures/.test(problem)));
    // Two rows for one card: one row fails, and the step stops for the whole list.
    const second = { ...ROW, job: 'lantern-house-b', try: '2', file: 'lantern-house-b.png' };
    const twice = checkList([ROW, second], context([handed(scratch, ROW), handed(scratch, second)]));
    assert.ok(twice.problems.some((problem) => /the card "lantern-house" has a row already \(lantern-house-a\)/.test(problem)));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('the step writes the files, the list and the entries, changes nothing when it is run again, and takes away a name that left the list', (t) => {
  // The step cuts, scales and encodes with ImageMagick: where that tool is not installed, the step
  // itself says so and stops, and this test has nothing to run.
  if (!encoder()) {
    t.skip("ImageMagick's convert with WebP is not on this machine");
    return;
  }
  const scratch = mkdtempSync(path.join(tmpdir(), 'ai-step-'));
  const at = (file) => path.join(scratch, file);
  try {
    for (const folder of ['site/data', 'site/src/game', 'handed']) mkdirSync(at(folder), { recursive: true });
    const ruling = whole.modelPictures;
    const others = [
      { file: 'public/drawn/icon.svg', kind: 'site', title: 'A drawing' },
      { file: 'public/art/castle-733.webp', kind: 'art', title: 'Castle', ground: {} },
      { kind: 'site', title: 'An ornament', ornament: { styleSheet: 'src/game/theme.css', selectors: ['.x'] } },
    ];
    writeFileSync(at('site/data/cards.json'), JSON.stringify({ cards: MADE_UP_CARDS }));
    writeFileSync(at('site/data/prints.json'), JSON.stringify(MADE_UP_PRINTS));
    writeFileSync(at('site/data/sources.json'), `${JSON.stringify({ modelPictures: ruling, assets: others }, null, 2)}\n`);
    // Two pictures made up here: a plain colour each, which only this test ever sees.
    const rows = [ROW, { name: 'Moss Vole', card: 'moss-vole', job: 'moss-vole-b', try: '2', file: 'moss-vole-b.png' }];
    const lines = new Map();
    for (const [row, colour] of [[rows[0], '#446655'], [rows[1], '#aa7733']]) {
      const made = spawnSync('convert', ['-size', `${SIDE}x${SIDE}`, `xc:${colour}`, at(`handed/${row.file}`)], { encoding: 'utf8' });
      assert.equal(made.status, 0, made.stderr);
      lines.set(row.job, handed(at('handed'), row, undefined, readFileSync(at(`handed/${row.file}`))));
    }
    const run = (list) => take({ site: at('site'), rows: list, folder: at('handed'), lines });
    const state = () => ({
      files: existsSync(at(`site/${FOLDER}`)) ? readdirSync(at(`site/${FOLDER}`)).sort() : null,
      record: JSON.parse(readFileSync(at(`site/${RECORD}`), 'utf8')),
      sources: JSON.parse(readFileSync(at('site/data/sources.json'), 'utf8')),
      list: readFileSync(at(`site/${LIST_FILE}`), 'utf8'),
    });

    const first = run(rows);
    assert.equal(first.made.length, 6);
    assert.equal(first.first, true, 'the first picture: the sentence of the page changes, and the step says so');
    const one = state();
    assert.deepEqual(one.files, ['lantern-house-205.webp', 'lantern-house-293.webp', 'lantern-house-537.webp', 'moss-vole-209.webp', 'moss-vole-299.webp', 'moss-vole-547.webp']);
    for (const name of one.files) {
      const size = webpSize(readFileSync(at(`site/${FOLDER}/${name}`)));
      assert.ok(HEIGHTS.includes(size[1]) && String(size[0]) === /-(\d+)\.webp$/.exec(name)[1], `${name}: ${size}`);
    }
    assert.deepEqual(Object.keys(one.record.pictures), ['lantern-house', 'moss-vole']);
    assert.deepEqual(one.record.pictures['lantern-house'].entries, ['newleaf:lantern-house', 'duo:lantern-house']);
    assert.deepEqual(one.record.counts, { pictures: 2, entries: 3, files: 6 });
    // The entries stand before the cards' own art, and the others where they were.
    assert.deepEqual(one.sources.assets.map((entry) => entry.file ?? entry.title), [others[0].file, ...one.files.map((name) => `${FOLDER}/${name}`).sort((a, b) => (a.replace(/-\d+\.webp/, '') === b.replace(/-\d+\.webp/, '') ? Number(/-(\d+)\.webp/.exec(b)[1]) - Number(/-(\d+)\.webp/.exec(a)[1]) : a < b ? -1 : 1)), others[1].file, others[2].title]);
    assert.deepEqual(one.sources.modelPictures, ruling);
    assert.match(one.list, /'newleaf:lantern-house': 'lantern-house',\n {2}'duo:lantern-house': 'lantern-house',\n {2}'legends:moss-vole': 'moss-vole',/);
    // Nothing of the run is written: not in the list, and not in an entry.
    assert.doesNotMatch(JSON.stringify([one.record, one.sources]), /made-up|job_id|gpu_seconds|model_from|jobs_sha256|lantern-house-a|moss-vole-b|handed/);

    // Run again, it changes nothing and makes no file.
    const again = run(rows);
    assert.deepEqual([again.made, again.removed, again.changed, again.first, again.last], [[], [], [], false, false]);
    assert.deepEqual(state(), one);
    // In another order of the rows it writes the same.
    run([rows[1], rows[0]]);
    assert.deepEqual(state(), one);

    // A row that fails stops the step, and nothing is written.
    const planted = { name: 'Castle', card: 'castle', job: 'castle-a', try: '1', file: 'castle-a.png' };
    lines.set(planted.job, handed(at('handed'), planted));
    assert.throws(() => run([...rows, planted]), /nothing was written:\ncastle-a: "Castle" is the name of a card of Everdell's base game/);
    assert.deepEqual(state(), one);
    // A file that is not the one the list names is made again.
    writeFileSync(at(`site/${FOLDER}/moss-vole-209.webp`), 'changed by hand');
    assert.deepEqual(run(rows).made, ['moss-vole-209.webp', 'moss-vole-299.webp', 'moss-vole-547.webp']);
    assert.deepEqual(state(), one);

    // A name that left the list: its files, its line and its entries go, and the other stays as it was.
    const less = run([rows[0]]);
    assert.deepEqual(less.removed.sort(), ['moss-vole-209.webp', 'moss-vole-299.webp', 'moss-vole-547.webp']);
    const two = state();
    assert.deepEqual(two.files, ['lantern-house-205.webp', 'lantern-house-293.webp', 'lantern-house-537.webp']);
    assert.deepEqual(two.record.pictures['lantern-house'], one.record.pictures['lantern-house']);
    assert.deepEqual(Object.keys(two.record.pictures), ['lantern-house']);
    assert.ok(!two.sources.assets.some((entry) => entry.file?.includes('moss-vole')) && !two.list.includes('moss-vole'));

    // No row at all: no file, no folder, no entry, and the other entries as they were.
    const none = run([]);
    assert.equal(none.last, true);
    const three = state();
    assert.equal(three.files, null, 'the folder is gone with its last file');
    assert.deepEqual(three.record.pictures, {});
    assert.deepEqual(three.sources, { modelPictures: ruling, assets: others });
    assert.match(three.list, /AI_ON: Readonly<Record<string, string>> = \{\};/);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('NOTICE, the README and the notes say what these pictures are while the site holds one, and the README has the one command and the steps that take them off', () => {
  const notice = text('NOTICE').replace(/\s+/g, ' ');
  const readme = text('README.md').replace(/\s+/g, ' ');
  // NOTICE: whoever copies the repository reads there what the files of public/ai/ are. Without one it says nothing of them.
  assert.equal(
    /The pictures in public\/ai\/ were made by an AI model for this site \(Qwen\/Qwen-Image-2512, whose weights came under Apache-2\.0\), from words alone: no picture went into the model, and no printed card was read for them\./.test(notice),
    AI_ANY,
    'NOTICE speaks of the pictures of public/ai/ exactly while the site holds one',
  );
  if (AI_ANY) {
    for (const words of ["None of them is the game's art", 'never on an entry that carries the name of a card of the base game', 'data/ai.json', 'src/game/take-ai.mjs', 'docs/rulings/2026-12-04-pictures.md', 'They are not offered for reuse']) {
      assert.ok(notice.includes(words), `NOTICE, of the pictures of public/ai/: "${words}"`);
    }
  }
  // The README: the one command, whatever the list holds.
  assert.ok(readme.includes('npm run ai:take -- <the list> <the folder of the pictures> <the records>'), 'README.md has the one command');
  assert.ok(readme.includes('npm run ai:take -- --none'));
  // The steps that take the pictures off, in their order: the setting for the cards, the list for the files.
  const from = text('README.md').indexOf('\n## How to take the AI-made pictures off\n');
  assert.ok(from > 0, 'README.md has the section "How to take the AI-made pictures off"');
  const section = text('README.md').slice(from, text('README.md').indexOf('\n## ', from + 4)).replace(/\s+/g, ' ');
  let found = -1;
  for (const step of ['`src/game/shown.ts`', '`export const AI_SHOWN = false;`', '`npm test`', 'to `main`', '`npm run ai:take -- --none`', '`npm run drawn:make`', 'no address under `ai/`']) {
    const next = section.indexOf(step, found + 1);
    assert.ok(next > found, `README.md, "How to take the AI-made pictures off": "${step}" is missing or out of its order`);
    found = next;
  }
  // What the setting does not gain is said with what it does.
  assert.match(section, /The setting does not take the files out of the built site/);
  assert.match(section, /A file of an earlier commit stays reachable/);
  // The numbers of the README are the list's.
  if (AI_ANY) {
    const all = pictures.flatMap(([, line]) => Object.values(line.files));
    const sentence = `${record.counts.pictures} pictures on ${record.counts.entries} entries, each in three WebP files; the ${all.length} files of the folder are ${record.bytes.all.toLocaleString('en-US')} bytes`;
    assert.ok(readme.includes(sentence), `README.md does not say: "${sentence}"`);
    // And which entries: by game, and those of Everdell by box, the box with the most first.
    const entries = pictures.flatMap(([, line]) => line.entries.map((id) => cards.find((card) => card.id === id)));
    const inGame = (id) => entries.filter((card) => card.game === id);
    const boxes = Object.entries(Object.groupBy(inGame('everdell'), (card) => card.box)).map(([box, of]) => [texts[`value.box.${box}`], of.length]);
    boxes.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const where = `The entries are ${inGame('everdell').length} of Everdell (${boxes.map(([name, count]) => `${count} of ${name}`).join(', ')}), ${inGame('duo').length} of Everdell Duo and ${inGame('emerland').length} of Everdell Emerland.`;
    assert.ok(readme.includes(where), `README.md does not say: "${where}"`);
  } else {
    // Without a picture the README has no numbers of a list. The message is one line: the input is the whole file.
    assert.ok(!/pictures on \d+ entries, each in three WebP files|The entries are \d+ of Everdell/.test(readme), 'README.md still has the numbers of a list ("… pictures on … entries, each in three WebP files; …", "The entries are … of Everdell …"), and the list holds no picture');
  }
  // The entries that never show one, counted from the site's data and the record's line.
  const carried = `${named.length} entries of Everdell Duo and Everdell Emerland carry the name of one of the 48; Duo's Clocktower is among them`;
  assert.ok(readme.includes(carried), `README.md does not say: "${carried}"`);
  assert.equal(/Both lists of the record are empty, so each of the \d+ is words on a sheet\./.test(readme), prints.own.length + prints.checks.length === 0, 'README.md says that the record holds no print and no check exactly while it holds none');

  // The notes for whoever works on the site next: the numbers as built, the one command, and which entries never show one.
  const notes = text('CLAUDE.md').replace(/\s+/g, ' ');
  const of = (id) => pictures.flatMap(([, line]) => line.entries).filter((entry) => cards.find((card) => card.id === entry).game === id).length;
  const built = `As built: ${record.counts.pictures} pictures on ${record.counts.entries} entries (${of('everdell')} of Everdell, ${of('duo')} of Everdell Duo, ${of('emerland')} of Everdell Emerland).`;
  assert.equal(notes.includes(built), AI_ANY, `CLAUDE.md says "${built}" exactly while the site holds such a picture`);
  if (!AI_ANY) assert.ok(!/As built: \d+ pictures on \d+ entries/.test(notes), 'CLAUDE.md still has the numbers of a list ("As built: … pictures on … entries (…)."), and the list holds no picture');
  for (const words of [
    'npm run ai:take -- <the list> <the folder of the pictures> <the records>',
    `with the id part of one of the 48 (${named.length - prints.same.length} entries)`,
    'An entry that carries the name of a card of the base game never shows a model\'s picture',
    'No picture is changed: cut, scale and encode are the only steps',
    'No file and no test of the repository holds a list of names that have no picture, or says why a name has none.',
  ]) {
    assert.ok(notes.includes(words), `CLAUDE.md, "The pictures a model made for entries beyond the base game": ${words}`);
  }
  assert.equal(/`own` and `checks` of that record are empty\./.test(notes), prints.own.length + prints.checks.length === 0);
});
