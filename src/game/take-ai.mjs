#!/usr/bin/env node
// The pictures that an AI model made for entries beyond Everdell's base game: their files in
// public/ai/, their list data/ai.json, their entries in data/sources.json, and the list the page
// reads (src/game/ai-list.ts).
//
//   npm run ai:take -- <the list> <the folder of the pictures> <the records>
//   npm run ai:take -- --none        # no picture: every file, line and entry of them goes
//
// The list is a text file with tabs between its columns and one row for a picture: `name` (the
// card's name), `card` (the part of the entry's id after the colon), `job` (the id of the picture's
// line in the records), `try` and `file` (the picture's file in the folder). A sixth column, `cut`,
// may say `critter` or `construction` for a picture whose entries do not tell (below). The folder
// holds each picture as the model gave it, a PNG of 1024 by 1024 px, with the record of how it was
// made beside it (`<file>.json`). The records are one JSON object a line, each with the `id` of a
// row's `job`.
//
// Every row is checked before anything is written, and one row that fails stops the whole step:
//   - the picture's SHA-256 is the one its record states, and the one its line of the records states;
//   - the line's name, card, file and try are the row's;
//   - the record names the model Qwen/Qwen-Image-2512 for the model and for the weights, and their
//     licence as apache-2.0 (the line: Apache-2.0, with the https address its text was read at);
//   - the record says that a model made the picture and that no picture went into the model: one
//     made from another picture is refused;
//   - the picture is 1024 by 1024 px, and the record has the day it was made;
//   - the name is the name of entries of the site, each a critter or a construction, and of no card
//     of Everdell's base game: an entry of Duo or Emerland that carries the name of one of the 48,
//     and an entry that data/prints.json names as a base card in another spelling, never show a
//     picture a model made (shows.ts), so a row for one is refused;
//   - no two rows are for one card.
//
// No picture is changed. The only steps on one are a cut, a scale and an encode, by ImageMagick's
// `convert`: the columns that the open part of a printed card's frame would show (942 of the 1024
// for a construction, 959 for a critter, from the middle; every row), scaled to three heights and
// written as WebP at quality 82 with no metadata. An entry of Emerland, whose list does not tell
// critters from constructions, is cut as a construction, the narrower of the two, unless the row
// says `critter` in the column `cut`. The picture as the model gave it is not kept in the
// repository: the list has its SHA-256, its size and its bytes.
//
// What is written, never by hand: the files, named after the card (`pirate-ship-293.webp`: the entries
// of one name share them); data/ai.json; an entry for each file in data/sources.json, in the kit's
// form for a picture made by a model, with the ruling of the site's owner as its permission
// (docs/KIT.md, "show pictures made by a model"); and src/game/ai-list.ts. The files of a name that
// the list does not hold are removed. Run twice, the step changes nothing: the files of a picture
// are made again only when the picture, its cut or its sizes are another, or a file is not the one
// the list names.
//
// Of the records the list keeps what a reader of the repository needs: the model, the weights and
// their licence, the prompt, the seed, the steps, the size, the SHA-256 and the day. No name of a
// run, of a machine or of a file outside this repository is written.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const FOLDER = 'public/ai';
export const RECORD = 'data/ai.json';
export const LIST_FILE = 'src/game/ai-list.ts';
/** The one model whose pictures are taken, and the licence its weights came under. */
export const MODEL = 'Qwen/Qwen-Image-2512';
export const LICENCE = 'Apache-2.0';
/** The line of every entry: what the picture is, and what it is not. */
export const CREDIT = "AI-made for this site. Not the game's art.";
/** What the ruling says may be done with such a picture, as the site's other entries have it. */
export const TERMS = "Made for this site. Shown here by the owner's ruling; not offered for reuse.";
/** The columns of the list, and the one that may follow them. */
export const COLUMNS = ['name', 'card', 'job', 'try', 'file'];
export const CUT_COLUMN = 'cut';
/** A picture as the model gives it. */
export const SIDE = 1024;
/** What is shown of it: the columns that the open part of a printed card's frame would show, from the middle, and every row. */
export const CUTS = { construction: { left: 41, width: 942 }, critter: { left: 32, width: 959 } };
/** The heights the open part has on a card 280, 400 and 733 px wide. */
export const HEIGHTS = [223, 319, 584];
export const QUALITY = 82;
/** The most a file, the files of one picture, and all the files may weigh, in bytes. */
export const BUDGET = { file: 92_000, picture: 150_000, all: 4_500_000 };
/** The kinds of an entry that is a card of a city: the ones a picture is made for. */
export const CARD_KINDS = ['critter', 'construction', 'city'];
/** The boxes whose critters and constructions are drawn in the printed card's frame, with their own art. */
export const BASE_BOX = 'base';

/** An entry of a picture a model made for a card: a file of public/ai/. */
export const isAi = (asset) => typeof asset.file === 'string' && asset.file.startsWith(`${FOLDER}/`);

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const part = (id) => id.slice(id.indexOf(':') + 1);
const widthAt = (cut, height) => Math.round((CUTS[cut].width * height) / SIDE);
export const fileName = (card, width) => `${card}-${width}.webp`;

/** The rows of a list: its first line names the columns. */
export function readList(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length === 0) throw new Error(`the list is empty: its first line names the columns (${COLUMNS.join(', ')})`);
  const head = lines[0].split('\t');
  const known = head.length === COLUMNS.length || (head.length === COLUMNS.length + 1 && head[COLUMNS.length] === CUT_COLUMN);
  if (!known || COLUMNS.some((name, at) => head[at] !== name)) {
    throw new Error(`the list's first line is "${lines[0]}": the columns are ${COLUMNS.join(', ')}, with tabs between them, and ${CUT_COLUMN} may follow`);
  }
  return lines.slice(1).map((line, at) => {
    const cells = line.split('\t');
    if (cells.length < COLUMNS.length || cells.length > head.length) throw new Error(`the list, row ${at + 1}: ${cells.length} columns`);
    const row = Object.fromEntries(head.map((name, column) => [name, cells[column] ?? '']));
    return row;
  });
}

/** The lines of the records, by their id. */
export function readRecords(text) {
  const lines = new Map();
  for (const [at, line] of text.split(/\r?\n/).entries()) {
    if (line.trim() === '') continue;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      throw new Error(`the records, line ${at + 1}: not JSON`);
    }
    if (typeof record.id !== 'string') throw new Error(`the records, line ${at + 1}: no id`);
    if (lines.has(record.id)) throw new Error(`the records: two lines have the id "${record.id}"`);
    lines.set(record.id, record);
  }
  return lines;
}

/** The width and the height a PNG file's header names. */
export function pngSize(bytes) {
  if (bytes.length < 24 || bytes.toString('latin1', 1, 4) !== 'PNG' || bytes.toString('latin1', 12, 16) !== 'IHDR') return undefined;
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

const dayOf = (moment) => (typeof moment === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(moment) && !Number.isNaN(Date.parse(moment)) ? moment.slice(0, 10) : undefined);

/**
 * What the site's data says of a name: the entries that carry it, and why a picture a model made
 * may not stand on them, where it may not.
 */
export function entriesOf(row, cards, prints) {
  const base = cards.filter((card) => card.box === BASE_BOX && CARD_KINDS.includes(card.kind));
  const spelled = new Map((prints.same ?? []).map((line) => [line.entry, line.base]));
  const own = cards.filter((card) => part(card.id) === row.card && CARD_KINDS.includes(card.kind));
  const problems = [];
  const baseCard = base.find((card) => part(card.id) === row.card || card.name === row.name);
  if (baseCard) problems.push(`"${row.name}" is the name of a card of Everdell's base game (${baseCard.id}): an entry with that name shows the printed card's art or words, never a picture a model made`);
  for (const card of own) {
    if (spelled.has(card.id)) problems.push(`${card.id} is ${spelled.get(card.id)} in another spelling (data/prints.json): it shows the printed card's art or words, never a picture a model made`);
  }
  if (own.length === 0) problems.push(`no critter and no construction of the site has the id part "${row.card}"`);
  for (const card of own) if (card.name !== row.name) problems.push(`${card.id} is "${card.name}" in the site's data, and the row names "${row.name}"`);
  return { entries: own, problems };
}

/**
 * One row against the picture, its record and its line of the records: every problem, in words.
 * With none, what the list keeps of the row.
 */
export function checkRow(row, { folder, lines, cards, prints }) {
  const problems = [];
  const say = (words) => problems.push(`${row.job || row.name || 'a row'}: ${words}`);
  for (const column of COLUMNS) if (!row[column]) say(`the column "${column}" is empty`);
  if (problems.length > 0) return { problems };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.card)) say(`the card "${row.card}" is no id part (small letters, digits and hyphens)`);
  if (path.basename(row.file) !== row.file || !row.file.endsWith('.png')) say(`the file "${row.file}" is no PNG file of the folder`);
  if (row[CUT_COLUMN] && !(row[CUT_COLUMN] in CUTS)) say(`the cut "${row[CUT_COLUMN]}" is neither ${Object.keys(CUTS).join(' nor ')}`);
  if (problems.length > 0) return { problems };

  const { entries, problems: named } = entriesOf(row, cards, prints);
  for (const words of named) say(words);

  const at = path.join(folder, row.file);
  const line = lines.get(row.job);
  if (!line) say(`no line of the records has the id "${row.job}"`);
  if (!existsSync(at)) say(`${row.file} is not in the folder of the pictures`);
  if (!existsSync(`${at}.json`)) say(`${row.file}.json, the record of the picture, is not in the folder`);
  if (!line || !existsSync(at) || !existsSync(`${at}.json`)) return { problems };

  const bytes = readFileSync(at);
  let record;
  try {
    record = JSON.parse(readFileSync(`${at}.json`, 'utf8'));
  } catch {
    say(`${row.file}.json is not JSON`);
    return { problems };
  }
  const sum = sha256(bytes);
  if (record.sha256 !== sum) say(`the picture is not the one its record names (SHA-256)`);
  if (line.sha256 !== sum) say(`the picture is not the one its line of the records names (SHA-256)`);
  if (line.name !== row.name) say(`the line of the records names "${line.name}", the row "${row.name}"`);
  if (line.card !== undefined && line.card !== row.card) say(`the line of the records is for the card "${line.card}", the row for "${row.card}"`);
  if (line.file !== row.file) say(`the line of the records names the file "${line.file}", the row "${row.file}"`);
  if (String(line.try) !== row.try) say(`the line of the records is try ${line.try}, the row try ${row.try}`);
  for (const [whose, one] of [['record', record], ['line of the records', line]]) {
    if (one.model !== MODEL || one.weights !== MODEL) say(`the ${whose} names another model than ${MODEL} (model "${one.model}", weights "${one.weights}")`);
    if (one.license !== 'apache-2.0') say(`the ${whose} names the licence "${one.license}", not apache-2.0`);
    if (one.made_by !== 'AI') say(`the ${whose} does not say that a model made the picture (made_by "${one.made_by}")`);
    if (!Array.isArray(one.images_in) || one.images_in.length > 0) say(`the ${whose} says that a picture went into the model (images_in): only a picture made from words alone is taken`);
  }
  for (const field of ['prompt', 'seed']) if (JSON.stringify(line[field]) !== JSON.stringify(record[field])) say(`the record and the line of the records differ in "${field}"`);
  if (typeof record.prompt !== 'string' || record.prompt.trim() === '') say('the record has no prompt');
  if (!Number.isInteger(record.seed)) say('the record has no seed');
  if (line.licence_name !== LICENCE) say(`the line of the records names the licence "${line.licence_name}", not ${LICENCE}`);
  if (typeof line.licence_read_at !== 'string' || !line.licence_read_at.startsWith('https://')) say('the line of the records has no https address at which the licence was read (licence_read_at)');
  if (!dayOf(line.licence_read_on)) say('the line of the records has no day on which the licence was read (licence_read_on)');
  const size = pngSize(bytes);
  if (!size || size[0] !== SIDE || size[1] !== SIDE) say(`the picture is ${size ? size.join(' by ') : 'no PNG file'}, not ${SIDE} by ${SIDE} px`);
  if (record.width !== SIDE || record.height !== SIDE) say(`the record names ${record.width} by ${record.height} px, not ${SIDE} by ${SIDE}`);
  const day = dayOf(record.made_at);
  if (!day) say('the record has no day on which the picture was made (made_at)');
  if (problems.length > 0) return { problems };

  // The cut: a critter's, where every entry of the name is a critter; else a construction's, the narrower.
  const cut = row[CUT_COLUMN] || (entries.every((card) => card.kind === 'critter') ? 'critter' : 'construction');
  return {
    problems,
    picture: {
      card: row.card,
      name: row.name,
      entries: entries.map((card) => card.id),
      cut,
      from: at,
      record: {
        model: record.model,
        weights: record.weights,
        license: record.license,
        prompt: record.prompt,
        negative_prompt: record.negative_prompt,
        seed: record.seed,
        steps: record.steps,
        width: record.width,
        height: record.height,
        sha256: record.sha256,
        bytes: record.bytes ?? bytes.length,
        day,
        licence_name: line.licence_name,
        licence_read_at: line.licence_read_at,
        licence_read_on: line.licence_read_on,
      },
    },
  };
}

/** Every row checked: the pictures in the order of their cards, or the problems. */
export function checkList(rows, context) {
  const problems = [];
  const pictures = [];
  const seen = new Map();
  for (const row of rows) {
    if (row.card && seen.has(row.card)) problems.push(`${row.job}: the card "${row.card}" has a row already (${seen.get(row.card)})`);
    else if (row.card) seen.set(row.card, row.job);
    const checked = checkRow(row, context);
    problems.push(...checked.problems);
    if (checked.picture) pictures.push(checked.picture);
  }
  // No entry gets two pictures: two cards of the list never share an entry, as an entry has one id part.
  pictures.sort((a, b) => (a.card < b.card ? -1 : a.card > b.card ? 1 : 0));
  return { pictures, problems };
}

/** The version of the tool that cuts, scales and encodes, as it names itself; undefined where it is not installed. */
export function encoder() {
  const asked = spawnSync('convert', ['-version'], { encoding: 'utf8' });
  if (asked.error || asked.status !== 0) return undefined;
  const version = /^Version: (ImageMagick [^\s]+)/m.exec(asked.stdout)?.[1];
  const webp = spawnSync('convert', ['-list', 'format'], { encoding: 'utf8' });
  const library = /WebP Image Format \(libwebp ([^\s)]+)/.exec(webp.stdout ?? '')?.[1];
  return version && library ? `${version}, libwebp ${library}` : undefined;
}

/** The command that makes one file: a cut, a scale, an encode, and nothing else. */
export const command = (from, cut, height, to) => [
  from,
  '-crop',
  `${CUTS[cut].width}x${SIDE}+${CUTS[cut].left}+0`,
  '+repage',
  '-resize',
  `${widthAt(cut, height)}x${height}!`,
  '-strip',
  '-quality',
  String(QUALITY),
  '-define',
  'webp:method=6',
  to,
];

/** The width and the height a WebP file's header names. */
export function webpSize(bytes) {
  if (bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12) !== 'RIFFWEBP') return undefined;
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (kind === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  return undefined;
}

/** The entries of the credits for one picture: the widest file first, which has the card's name as its title. */
export function entriesFor(card, line, ruling) {
  return Object.entries(line.files)
    .sort((a, b) => b[1].width - a[1].width)
    .map(([file, { width }], at) => ({
      file: `${FOLDER}/${file}`,
      kind: 'art',
      title: at === 0 ? line.name : `${line.name}, ${width} px wide`,
      // A model is no author: the record names it in an author's place.
      author: line.record.model,
      source: 'original',
      madeByModel: {
        model: line.record.model,
        weights: { name: line.record.weights, licence: line.record.licence_name, licenceUrl: line.record.licence_read_at },
        day: line.record.day,
        prompt: line.record.prompt,
        seed: line.record.seed,
      },
      permission: { by: ruling.by, record: ruling.ruling, terms: TERMS },
      credit: CREDIT,
    }));
}

/** The list the page reads: which entry shows which picture, and the sizes of each picture's files. */
export function listFile(record) {
  const on = Object.entries(record.pictures).flatMap(([card, line]) => line.entries.map((id) => [id, card]));
  const files = Object.entries(record.pictures).map(([card, line]) => [
    card,
    Object.values(line.files)
      .map((file) => [file.width, file.height])
      .sort((a, b) => a[0] - b[0]),
  ]);
  const lines = (pairs, write) => (pairs.length === 0 ? '{}' : `{\n${pairs.map(write).join('\n')}\n}`);
  return `/**
 * The pictures that an AI model made for entries beyond Everdell's base game, as the page needs them:
 * which entry shows which picture, and the width and the height of each picture's files, the smallest
 * first (public/ai/<picture>-<width>.webp). Written by \`npm run ai:take\` from ${RECORD}, which has
 * the record of each picture; do not edit.
 */
export const AI_ON: Readonly<Record<string, string>> = ${lines(on, ([id, card]) => `  '${id}': '${card}',`)};

export const AI_FILES: Readonly<Record<string, readonly (readonly [width: number, height: number])[]>> = ${lines(files, ([card, sizes]) => `  '${card}': [${sizes.map((size) => `[${size.join(', ')}]`).join(', ')}],`)};
`;
}

const NOTE =
  "The pictures that an AI model made for this site, for entries beyond Everdell's base game: for each picture the entries that show it, its files in public/ai/ with their size, bytes and SHA-256, and how it was made. " +
  'Written by src/game/take-ai.mjs (npm run ai:take), which reads a list of pictures, checks each against its record and writes the files, this list, their entries in data/sources.json and src/game/ai-list.ts. Do not edit. ' +
  `A picture is ${SIDE} by ${SIDE} px as the model gave it; that file is not kept here, and \`record\` has its SHA-256, its size and its bytes with the model, the weights and their licence, the prompt, the seed, the steps and the day. ` +
  'No picture is changed: what is shown of one is `cut`, the columns that the open part of a printed card\'s frame would show (`cuts`: from which column, how many; every row), scaled to the heights of `heights` and written as WebP at `quality`, with no metadata (`encoder`: the tool that did the three steps). ' +
  "None of them is the game's art: no printed card was read for them. They are shown on the ruling of the site's owner and are not offered for reuse.";

/**
 * Takes a list: checks it, makes the files that are not there yet, and writes what follows from it.
 * Returns what it did; throws with every problem when a row fails.
 */
export function take({ site = repository, rows, folder, lines }) {
  const at = (file) => path.join(site, file);
  const json = (file) => JSON.parse(readFileSync(at(file), 'utf8'));
  const cards = json('data/cards.json').cards;
  const prints = existsSync(at('data/prints.json')) ? json('data/prints.json') : {};
  const sources = json('data/sources.json');
  const ruling = sources.modelPictures;
  if (rows.length > 0 && (!ruling || typeof ruling.ruling !== 'string' || typeof ruling.by !== 'string')) {
    throw new Error("data/sources.json names no ruling of the site's owner for pictures made by a model (modelPictures): without it no such picture is shown");
  }
  const { pictures, problems } = checkList(rows, { folder, lines, cards, prints });
  if (problems.length > 0) throw new Error(`${problems.length === 1 ? 'A row' : 'Rows'} of the list failed, and nothing was written:\n${problems.join('\n')}`);

  const before = existsSync(at(RECORD)) ? json(RECORD) : { pictures: {} };
  const kept = (picture) => {
    const line = before.pictures?.[picture.card];
    if (!line || line.cut !== picture.cut || line.record?.sha256 !== picture.record.sha256) return undefined;
    if (JSON.stringify(Object.values(line.files).map((file) => file.height)) !== JSON.stringify(HEIGHTS) || before.quality !== QUALITY) return undefined;
    for (const [name, file] of Object.entries(line.files)) {
      if (!existsSync(at(`${FOLDER}/${name}`)) || sha256(readFileSync(at(`${FOLDER}/${name}`))) !== file.sha256) return undefined;
    }
    return line;
  };

  // The files that are not there yet are made beside the repository first: a picture over the budget stops the step with nothing written.
  const scratch = mkdtempSync(path.join(tmpdir(), 'ai-take-'));
  const made = [];
  const tool = pictures.some((picture) => !kept(picture)) ? encoder() : undefined;
  const record = { pictures: {} };
  const over = [];
  try {
    for (const picture of pictures) {
      const line = kept(picture);
      const files = {};
      if (line) Object.assign(files, line.files);
      else {
        if (!tool) throw new Error("ImageMagick's `convert` with WebP is not on this machine: it cuts, scales and encodes the pictures");
        for (const height of HEIGHTS) {
          const width = widthAt(picture.cut, height);
          const name = fileName(picture.card, width);
          const to = path.join(scratch, name);
          const done = spawnSync('convert', command(picture.from, picture.cut, height, to), { encoding: 'utf8' });
          if (done.error || done.status !== 0 || !existsSync(to)) throw new Error(`convert failed for ${name}: ${done.stderr || done.error}`);
          const bytes = readFileSync(to);
          const size = webpSize(bytes);
          if (!size || size[0] !== width || size[1] !== height) throw new Error(`${name} is ${size ? size.join(' by ') : 'no WebP file'}, not ${width} by ${height} px`);
          files[name] = { width, height, bytes: bytes.length, sha256: sha256(bytes) };
          made.push(name);
        }
      }
      for (const [name, file] of Object.entries(files)) if (file.bytes > BUDGET.file) over.push(`${name} is ${file.bytes} bytes: a file may weigh ${BUDGET.file}`);
      const together = Object.values(files).reduce((sum, file) => sum + file.bytes, 0);
      if (together > BUDGET.picture) over.push(`the files of "${picture.name}" are ${together} bytes together: those of one picture may weigh ${BUDGET.picture}`);
      record.pictures[picture.card] = { name: picture.name, entries: picture.entries, cut: picture.cut, encoder: line ? line.encoder : tool, files, record: picture.record };
    }
    const lists = Object.values(record.pictures);
    const all = lists.flatMap((line) => Object.values(line.files));
    const bytes = Object.fromEntries(HEIGHTS.map((height) => [height, all.filter((file) => file.height === height).reduce((sum, file) => sum + file.bytes, 0)]));
    bytes.all = all.reduce((sum, file) => sum + file.bytes, 0);
    if (bytes.all > BUDGET.all) over.push(`the files are ${bytes.all} bytes together: all of them may weigh ${BUDGET.all}`);
    if (over.length > 0) throw new Error(`Over the budget, and nothing was written:\n${over.join('\n')}`);

    const whole = {
      note: NOTE,
      model: MODEL,
      licence: LICENCE,
      side: SIDE,
      cuts: CUTS,
      heights: HEIGHTS,
      quality: QUALITY,
      budget: BUDGET,
      counts: { pictures: lists.length, entries: lists.reduce((sum, line) => sum + line.entries.length, 0), files: all.length },
      bytes,
      pictures: record.pictures,
    };

    // The files: the new ones in, and every file that no line names out.
    const named = new Set(lists.flatMap((line) => Object.keys(line.files)));
    if (named.size > 0) mkdirSync(at(FOLDER), { recursive: true });
    for (const name of made) copyFileSync(path.join(scratch, name), at(`${FOLDER}/${name}`));
    const removed = [];
    if (existsSync(at(FOLDER))) {
      for (const name of readdirSync(at(FOLDER))) {
        if (named.has(name)) continue;
        unlinkSync(at(`${FOLDER}/${name}`));
        removed.push(name);
      }
      if (readdirSync(at(FOLDER)).length === 0) rmdirSync(at(FOLDER));
    }

    // The entries: before the cards' own art, which stands before the ornaments of the style sheets; else before those; else last.
    const entries = Object.entries(whole.pictures).flatMap(([card, line]) => entriesFor(card, line, ruling));
    const others = sources.assets.filter((asset) => !isAi(asset));
    const art = others.findIndex((asset) => typeof asset.file === 'string' && asset.file.startsWith('public/art/'));
    const ornament = others.findIndex((asset) => asset.ornament);
    const place = art >= 0 ? art : ornament >= 0 ? ornament : others.length;
    sources.assets = [...others.slice(0, place), ...entries, ...others.slice(place)];

    const write = (file, text) => {
      if (existsSync(at(file)) && readFileSync(at(file), 'utf8') === text) return false;
      writeFileSync(at(file), text);
      return true;
    };
    const changed = [
      write(RECORD, `${JSON.stringify(whole, null, 2)}\n`) ? RECORD : undefined,
      write('data/sources.json', `${JSON.stringify(sources, null, 2)}\n`) ? 'data/sources.json' : undefined,
      write(LIST_FILE, listFile(whole)) ? LIST_FILE : undefined,
    ].filter(Boolean);
    const had = Object.keys(before.pictures ?? {}).length;
    const boxOf = new Map(cards.map((card) => [card.id, card.box ?? card.game]));
    const byBox = {};
    for (const line of lists) for (const id of line.entries) byBox[boxOf.get(id)] = (byBox[boxOf.get(id)] ?? 0) + 1;
    return { record: whole, made, removed, changed, byBox, first: had === 0 && lists.length > 0, last: had > 0 && lists.length === 0 };
  } finally {
    for (const name of readdirSync(scratch)) unlinkSync(path.join(scratch, name));
    rmdirSync(scratch);
  }
}

function main() {
  const args = process.argv.slice(2);
  const options = { site: repository };
  const paths = [];
  for (let at = 0; at < args.length; at += 1) {
    if (args[at] === '--site') options.site = path.resolve(args[(at += 1)] ?? '');
    else if (args[at] === '--none') options.none = true;
    else if (args[at].startsWith('--')) fail(`"${args[at]}" is no option of this script`);
    else paths.push(args[at]);
  }
  if (options.none ? paths.length > 0 : paths.length !== 3) {
    fail('npm run ai:take -- <the list> <the folder of the pictures> <the records>\nnpm run ai:take -- --none   (no picture: every file, line and entry of them goes)');
  }
  const [list, folder, records] = paths.map((given) => path.resolve(given));
  for (const given of options.none ? [] : [list, folder, records]) if (!existsSync(given)) fail(`${given} is not there`);
  try {
    said(
      take({
        site: options.site,
        rows: options.none ? [] : readList(readFileSync(list, 'utf8')),
        folder,
        lines: options.none ? new Map() : readRecords(readFileSync(records, 'utf8')),
      }),
    );
  } catch (error) {
    fail(error.message);
  }
}

function said({ record, made, removed, changed, byBox, first, last }) {
  console.log(
    `${record.counts.pictures} pictures on ${record.counts.entries} entries (${Object.entries(byBox).map(([box, count]) => `${box} ${count}`).join(', ') || 'none'}), ` +
      `${record.counts.files} files of ${FOLDER}/, ${record.bytes.all} bytes (${HEIGHTS.map((height) => `${height} px high: ${record.bytes[height]}`).join(', ')}). ` +
      `Made now: ${made.length} files. Removed: ${removed.length}. ${changed.length > 0 ? `Written: ${changed.join(', ')}.` : 'Nothing changed.'}`,
  );
  if (first || last) {
    console.log(
      `The site now shows ${first ? 'such pictures where it showed none' : 'no such picture'}: the sentence about what a model made is another, and the link preview holds it. Run "npm run drawn:make", then "npm test".`,
    );
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
