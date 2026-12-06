#!/usr/bin/env node
// The signs: the symbols in an entry's text, in the frame of a card and on a forest board.
//
//   npm run icons:make
//
// Each is a drawing that an AI model wrote as code (signs.mjs has the shapes), after the look of the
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
// asks of that folder: nine stand in a text as a token (TOKENS), and nine are parts of a card's frame
// and of a forest board, which no text names (FRAME_SIGNS). test/pictures.test.mjs holds the config,
// the folder and the record to this script.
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

/** Every file of public/icons/: its name, its title on the credits page, and its text. */
export function made() {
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
  return { files, entries };
}

/** Whether an entry of data/sources.json is one this script writes. */
export const isSign = (asset) => typeof asset.file === 'string' && asset.file.startsWith(`${FOLDER}/`);

function main() {
  const { files, entries } = made();
  const folder = path.join(root, FOLDER);
  if (existsSync(folder)) for (const name of readdirSync(folder)) rmSync(path.join(folder, name));
  mkdirSync(folder, { recursive: true });
  for (const { name, text } of files) writeFileSync(path.join(folder, name), text);

  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  // The signs stand where the first of them stood, or after the last picture of the site (kind "site" with a file).
  const first = sources.assets.findIndex(isSign);
  const others = sources.assets.filter((asset) => !isSign(asset));
  const at = first >= 0 ? sources.assets.slice(0, first).filter((asset) => !isSign(asset)).length : others.findLastIndex((asset) => asset.kind === 'site' && asset.file) + 1;
  sources.assets = [...others.slice(0, at), ...entries, ...others.slice(at)];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
  for (const { name, text } of files) console.log(`${FOLDER}/${name}  ${Buffer.byteLength(text)} bytes  ${sha(text)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
