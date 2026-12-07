#!/usr/bin/env node
// The icons: the signs (the symbols in an entry's text, in the frame of a card and on a forest
// board) and two marks of the page's controls, which are someone else's work (further down).
//
//   npm run icons:make
//
// Each sign is a drawing that an AI model wrote as code (signs.mjs has the shapes), after the look of the
// game's own symbol, which is the publisher's design: a picture of the printed symbol was looked at, and
// the drawing was written and corrected by eye. One follows no printed symbol and says so: the
// Nightweave (OWN_FIGURE). No pixel and no path of a publisher's file is in one, and nothing was
// traced. They are shown on the owner's ruling (docs/rulings/2026-12-04-pictures.md), are on the
// record as made by a model, and the page says so (CLAUDE.md, "What may be shown").
//
// For each sign this writes
//   - its file in public/icons/, with a comment that says what it is;
//   - its entry in data/sources.json, in the kit's form for a picture that a model made
//     (docs/KIT.md, "show pictures made by a model"): the model in an author's place, `madeByModel`
//     with the model, the day and `"code": true`, the ruling as its permission, no licence.
// The files are written from signs.mjs and from nothing else: edit no file in public/icons/.
//
// Every file of public/icons/ is an icon of the config (`icons` in config.ts), which is what the kit
// asks of that folder: nine stand in a text as a token (TOKENS), nine are parts of a card's frame
// and of a forest board, which no text names (FRAME_SIGNS), and two are the marks of two controls
// of a site in more than one language (MARKS, below). test/pictures.test.mjs holds the config, the
// folder and the record to this script.
//
// The two marks are no drawing of this site and no model's: each is an icon of the game-icons.net
// set (https://game-icons.net, Creative Commons Attribution 3.0), made by the artist the set names
// for it. The files as they were fetched are in data/icons/game-icons/, unchanged, with the set's
// own licence file beside them; data/icons/fetched.tsv has the line of the fetch log for each (the
// time, the size, the SHA-256 and the address). The set gives every icon as a white shape on a
// black square, and says how to give it other colours. This script does that and nothing else: the
// shape (the path) is copied as it is, character for character, in one colour and without the
// square, and the credit goes into the file as a comment. Their entries in data/sources.json name
// the artist, the set's address of the file, the licence and the fetched file ("original"). A mark
// whose file has no line of the log, or is not the file of that line, is refused. A new mark: fetch
// the icon's file from the set's repository with a tool that logs each download, put it into
// data/icons/game-icons/<artist>/ as it came, add the line of that log to data/icons/fetched.tsv,
// and name it in MARKS. Never write a path by hand, and never touch one up.
//
// Seven of the frame's files are a drawing of the list taken apart or given a colour, and not a
// drawing of their own:
//   - `symbol-<colour>.svg`: the symbol of a card type in white, for the gem that the card's style
//     sheet draws;
//   - `open-board.svg` and `open-rim.svg`: the sign OPEN of a card's frame in two layers. The drawing
//     has a light rim, 9 wide, which on a card's picture reads as a sticker. The frame draws the same
//     outlines 5 wide in the colour of the text sheet's crease, as a layer under the board that can
//     only lighten what lies under it: on a dark ground a thin tan line, on snow none.
//     `open.svg`, the symbol of a text, is the drawing as it is.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, RULING } from './make-drawn.mjs';
import { SIGNS } from './signs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const FOLDER = 'public/icons';
/** The day the drawings were written: the day before they came into the repository. */
export const DAY = '2026-12-05';
/** The credit line of a sign: what it is, and what it is not. */
export const CREDIT = "AI-made for this site: drawn as code by an AI model after the look of the game's own symbol, which is the publisher's design. No file of the game is in it.";
/**
 * The signs that follow no printed symbol, each with its credit line and with what its file says of
 * itself: the Nightweave is a spider of this site's own, because no picture of the game's figure was
 * looked at for it.
 */
export const OWN_FIGURE = {
  nightweave: {
    credit: "AI-made for this site: drawn as code by an AI model. A figure of this site's own, not drawn after the game's figure. No file of the game is in it.",
    inFile: "A figure of this site's own: it does not follow the game's figure, and no file of the game was copied or traced.",
  },
};
/** The credit line of a sign by the name of its file. */
export const creditOf = (name) => OWN_FIGURE[name.replace(/\.svg$/, '')]?.credit ?? CREDIT;
/** What the sign OPEN's rim is drawn as in a card's frame, and what the drawing has. */
export const OPEN_RIM = { was: { colour: '#f8ecd0', width: 9 }, colour: '#b9955f', width: 5, outline: '#2e1a12' };

/** The symbols of an entry's text: the token of the text, and the name of its line on the credits page. */
export const TOKENS = {
  twig: 'Twig',
  resin: 'Resin',
  pebble: 'Pebble',
  berry: 'Berry',
  card: 'Card',
  point: 'Point token',
  open: 'Sign OPEN of an open destination',
  '4p': 'Mark for four or more players',
  nightweave: 'Nightweave',
};
/** The signs of the frame and of a forest board that no text has as a token. */
const FRAME = { any: 'Any resource', worker: 'Worker space' };
/** The five card types by their colour: the symbol of each stands in the gem of a card. */
export const TYPES = { tan: 'Traveler', green: 'Production', red: 'Destination', blue: 'Governance', purple: 'Prosperity' };
/** The frame's signs by the name of their file and of their icon in the config: every file of the folder that is no token of a text. */
export const FRAME_SIGNS = [...Object.keys(FRAME), ...Object.keys(TYPES).map((colour) => `symbol-${colour}`), 'open-board', 'open-rim'];

/** The set the marks come from, as its own repository describes it. */
export const SET = {
  site: 'https://game-icons.net',
  repository: 'https://raw.githubusercontent.com/game-icons/icons/master/',
  folder: 'data/icons/game-icons',
  log: 'data/icons/fetched.tsv',
  licence: 'CC-BY-3.0',
  licenceName: 'CC BY 3.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
  /** The artists by the name of their folder in the set. */
  artists: { lorc: 'Lorc', delapouite: 'Delapouite' },
};
/**
 * The marks of two controls of a site in more than one language (`marks` in config.ts): the icon of
 * the set each is (`<artist>/<name>`), and the title of its line on the credits page. The config
 * draws both in the colour of the words around them (`ink`), so the colour of the file shows on the
 * credits page alone.
 */
export const MARKS = {
  globe: { from: 'lorc/world', title: 'Mark of the choice of languages' },
  info: { from: 'delapouite/info', title: "Mark of the note on a card's texts" },
};
/** The colour of a mark's file: told from the sheet of the credits page on the light page and on the dark one (test/pictures.test.mjs works it out). */
export const MARK_COLOUR = '#77828f';
/** The one form in which the set gives an icon: a black square, then the shape in white. */
const AS_GIVEN = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"\/><path fill="#fff" d="([^"]+)"\/><\/svg>\n?$/;
/** The shape of an icon as the set gives it: the path, untouched. Undefined for a file of another form. */
export const shapeOf = (svg) => AS_GIVEN.exec(svg)?.[1];
/** "lorc/world" is called "World" on the set's pages. */
const nameInSet = (from) => {
  const words = from.split('/')[1].replaceAll('-', ' ');
  return `${words[0].toUpperCase()}${words.slice(1)}`;
};
/** Who made a mark, where it is from and under which licence: the words that go with the file. */
export const markCredit = (from) =>
  `Icon "${nameInSet(from)}" made by ${SET.artists[from.split('/')[0]]}, available on ${SET.site}, ${SET.licenceName}. Recoloured by a script of this repository; the shape is unchanged.`;
/** The lines of the fetch log that brought a file, by the address asked for. */
function fetchedLines(text) {
  const lines = new Map();
  for (const line of text.split('\n')) {
    const [, , , status, bytes, sha256, asked] = line.split('\t');
    if (!line.startsWith('#') && status === '200') lines.set(asked, { bytes: Number(bytes), sha256 });
  }
  return lines;
}

/**
 * The marks: for each its name, its title, its text and its entry. `at` is the folder of the
 * repository; the fetched files and their log are read from it.
 */
function marks(at) {
  const log = path.join(at, SET.log);
  const fetched = fetchedLines(existsSync(log) ? readFileSync(log, 'utf8') : '');
  return Object.entries(MARKS).map(([id, { from, title }]) => {
    const original = `${SET.folder}/${from}.svg`;
    const source = `${SET.repository}${from}.svg`;
    if (!existsSync(path.join(at, original))) throw new Error(`${original} is not there: the file of the mark "${id}" as it was fetched`);
    const bytes = readFileSync(path.join(at, original));
    const line = fetched.get(source);
    if (!line) throw new Error(`${SET.log} has no line for ${source}: a mark is a file that was fetched, with the line of its fetch`);
    if (line.bytes !== bytes.length || line.sha256 !== createHash('sha256').update(bytes).digest('hex')) throw new Error(`${original} is not the file that was fetched (${SET.log})`);
    const shape = shapeOf(bytes.toString('utf8'));
    if (!shape) throw new Error(`${original} is not in the form in which the set gives its icons (a black square, then one white shape)`);
    const credit = markCredit(from);
    if (credit.includes('--') || /[<>&]/.test(credit)) throw new Error('the credit cannot stand in a comment');
    const name = `${id}.svg`;
    return {
      name,
      title,
      text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><!-- ${credit} --><path fill="${MARK_COLOUR}" d="${shape}"/></svg>\n`,
      entry: { file: `${FOLDER}/${name}`, kind: 'icon', title, author: SET.artists[from.split('/')[0]], source, original, licence: SET.licence, licenceUrl: SET.licenceUrl, credit },
    };
  });
}

const drawing = (id) => {
  const sign = SIGNS.find((one) => one.id === id);
  if (!sign) throw new Error(`signs.mjs has no drawing "${id}"`);
  return sign;
};
/** What every file says of itself, so that the words travel with it; then what a sign that follows a printed symbol says, or a figure of the site's own. */
export const IN_FILE = 'AI-made. Drawn in code by an AI model for Eversearch.';
export const AFTER_PRINT = 'It follows the look of the symbol in the printed game; no file of the game was copied or traced.';
const comment = (title, { more = '', own = '' } = {}) => `<!-- ${title}: ${IN_FILE} ${own || AFTER_PRINT}${more} -->`;
const file = (box, title, shapes, { more = '', attributes = '', own = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${attributes}>${comment(title, { more, own })}${shapes}</svg>\n`;

/** The sign OPEN taken apart: the board without its rim, and the rim's outlines by themselves. */
function openParts() {
  const { box, svg } = drawing('open');
  const rim = new RegExp(`<g fill="${OPEN_RIM.was.colour}" stroke="${OPEN_RIM.was.colour}" stroke-width="${OPEN_RIM.was.width}" stroke-linejoin="round">(.*?)</g>`);
  const group = svg.match(/<g transform="translate\(3 2\.9\) scale\(\.875\)">/);
  const found = svg.match(new RegExp(rim.source, 'g')) ?? [];
  if (found.length !== 1 || !group || !svg.includes(`stroke="${OPEN_RIM.outline}" stroke-width="2.2"`)) {
    throw new Error('the drawing "open" is not built as it was (one light rim 9 wide in a group, a board outlined 2.2 wide): look at signs.mjs and at this file');
  }
  const shapes = svg.match(rim)[1];
  return {
    box,
    board: svg.replace(rim, ''),
    rim: `${group[0]}<g fill="${OPEN_RIM.colour}" stroke="${OPEN_RIM.colour}" stroke-width="${OPEN_RIM.width}" stroke-linejoin="round">${shapes}</g></g>`,
  };
}

/** Every file of public/icons/: its name, its title on the credits page, and its text. The signs first, then the marks. */
export function made(at = root) {
  const files = [];
  for (const [id, title] of Object.entries({ ...TOKENS, ...FRAME })) {
    const { box, svg } = drawing(id);
    files.push({ name: `${id}.svg`, title, text: file(box, title, svg, { own: OWN_FIGURE[id]?.inFile }) });
  }
  for (const [colour, type] of Object.entries(TYPES)) {
    const { box, svg } = drawing(`type-${colour}`);
    const title = `Symbol of the card type ${type} (${colour})`;
    files.push({ name: `symbol-${colour}.svg`, title, text: file(box, title, svg, { attributes: ' fill="#fff"', more: ' White, for the gem of a card.' }) });
  }
  const open = openParts();
  files.push({
    name: 'open-board.svg',
    title: "Sign OPEN in a card's frame: the board",
    text: file(open.box, "Sign OPEN in a card's frame, the board", open.board, { more: ' The drawing of open.svg without its light rim.' }),
  });
  files.push({
    name: 'open-rim.svg',
    title: "Sign OPEN in a card's frame: the rim",
    text: file(open.box, "Sign OPEN in a card's frame, the rim", open.rim, { more: ' The outlines of open.svg, thinner and in a darker tone.' }),
  });
  const entries = files.map(({ name, title }) => ({
    file: `${FOLDER}/${name}`,
    kind: 'icon',
    title,
    author: MODEL,
    source: 'original',
    madeByModel: { model: MODEL, day: DAY, code: true },
    permission: { ...RULING },
    credit: creditOf(name),
  }));
  const taken = marks(at);
  return { files: [...files, ...taken.map(({ name, title, text }) => ({ name, title, text }))], entries: [...entries, ...taken.map(({ entry }) => entry)] };
}

/** Whether an entry of data/sources.json is one this script writes: a file of the folder. */
export const isIcon = (asset) => typeof asset.file === 'string' && asset.file.startsWith(`${FOLDER}/`);
/** Whether it is a mark: someone's icon, taken from the set. */
export const isMark = (asset) => isIcon(asset) && asset.file.slice(FOLDER.length + 1).replace(/\.svg$/, '') in MARKS;
/** Whether it is a sign: a drawing that a model wrote as code. */
export const isSign = (asset) => isIcon(asset) && !isMark(asset);

function main() {
  const { files, entries } = made();
  const folder = path.join(root, FOLDER);
  if (existsSync(folder)) for (const name of readdirSync(folder)) rmSync(path.join(folder, name));
  mkdirSync(folder, { recursive: true });
  for (const { name, text } of files) writeFileSync(path.join(folder, name), text);

  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  // The icons stand where the first of them stood, or after the last picture of the site (kind "site" with a file).
  const first = sources.assets.findIndex(isIcon);
  const others = sources.assets.filter((asset) => !isIcon(asset));
  const at = first >= 0 ? sources.assets.slice(0, first).filter((asset) => !isIcon(asset)).length : others.findLastIndex((asset) => asset.kind === 'site' && asset.file) + 1;
  sources.assets = [...others.slice(0, at), ...entries, ...others.slice(at)];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
  for (const { name, text } of files) console.log(`${FOLDER}/${name}  ${Buffer.byteLength(text)} bytes  ${sha(text)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
