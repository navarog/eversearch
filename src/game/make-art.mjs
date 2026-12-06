#!/usr/bin/env node
// The record of the cards' pictures: the entry of every file of public/art/ in data/sources.json, and
// the list of the cards whose banner gets a thin light edge (src/game/frame/edge.ts).
//
//   npm run art:make
//
// The pictures are the art of the printed cards of Everdell's base game, by Andrew Bosley, and belong
// to the publisher, Tabletop Tycoon, Inc. No licence was given for them and nobody was asked: they are
// shown on a fan site by the decision of its owner (ruled by the site's owner, 5 Dec 2026) and are
// removed the same day if the publisher asks. So an entry here names neither a licence nor a
// permission: it names the ground the file is shown on, in the kit's form for that (docs/KIT.md, "show
// a picture that has neither a licence nor a permission"). One switch takes every such file off the
// site (shown.ts; README.md, "How to take the cards' art off").
//
// The files and data/art.json are written by a tool that is not in this repository, from records that
// are not public: for each card the finished picture in three widths and, for a construction, the face
// of its critter. data/art.json says of each card what was done to its picture. This script reads no
// picture's pixels. It holds every file to that record by its size and its SHA-256, stops when a file
// is another or one is missing, and writes what follows from the record: the entries, and the cards
// whose banner gets the edge by the record's measure.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const json = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));

export const FOLDER = 'public/art';
export const RECORD = 'data/art.json';
export const EDGE_FILE = 'src/game/frame/edge.ts';
/** Whose work the pictures are, and whose they are: as the publisher's rulebook credits them. */
export const AUTHOR = 'Andrew Bosley';
export const OWNER = 'Tabletop Tycoon, Inc.';
/** The line under every card that shows its picture, and the sentence that follows it under an opened card. */
export const CREDIT = 'Art: Andrew Bosley / Tabletop Tycoon; edges extended for this site.';
export const WORDS = 'Shown on a fan site; the publisher can have it removed the same day.';
/** The line of a critter's face at the foot of a construction: nothing in it is extended. */
export const FACE_CREDIT = "Art: Andrew Bosley / Tabletop Tycoon; a round piece of a card's picture, cut for this site.";
/** The ground, as the record keeps it beside the sentence the page shows. */
export const GROUND = {
  words: WORDS,
  owner: OWNER,
  licence: 'None. No licence was given for this picture, and nobody was asked.',
  decided: "Shown on a fan site by the decision of the site's owner of 5 December 2026. Removed the same day if the publisher asks.",
};

/** An entry of a card's picture: a file of public/art/ on a ground. */
export const isArt = (asset) => typeof asset.file === 'string' && asset.file.startsWith(`${FOLDER}/`);

/** What was done to a card's picture, in words, from the record's line for the card. */
export function doneTo(card, width, record) {
  const model = `an image-editing model (${record.model.name}, ${record.model.licence})`;
  const lies = card.resampled ? ' The model\'s answer was scaled and shifted by a program so that its picture lies on the printed one.' : '';
  const around =
    card.edges === 'model'
      ? `Around it the picture is extended to the whole card by ${model} from the printed picture${card.byModel < 1 ? `; where the model's picture did not reach, ${(100 * (1 - card.byModel)).toFixed(1)} % of the extension, a program filled it by mirroring and blurring the card's own art` : ''}.${lies}`
      : card.edges === 'model-part'
        ? `Around it the picture is extended to the whole card: ${Math.round(card.byModel * 100)} % of the extension by ${model} from the printed picture, the rest by mirroring and blurring the card's own art.${lies}`
        : "Around it the picture is extended to the whole card by mirroring and blurring the card's own art; no model painted any of it.";
  const [whole] = record.size;
  const sized = width === whole ? `${whole} px wide` : `resampled to ${width} px wide`;
  return `The picture panel of the printed card, cut out by a program and unchanged in its middle. ${around} The extension is ${Math.round(card.extended * 100)} % of the picture. Saved as WebP, ${sized}.`;
}

/** What was done for a critter's face at the foot of a construction. */
export function doneToFace(face, critter, construction) {
  return `A round piece of the picture panel of the printed ${critter}, cut out by a program${face.mirrored ? `, mirrored as the printed ${construction} shows it` : ''} and resampled to ${face.size[0]} px. Nothing in it is extended or redrawn. Saved as WebP.`;
}

/** What the script writes, from the record: the entries of the credits and the file of the banners' edge. */
export function made() {
  const record = json(RECORD);
  const printed = new Map(json('data/printed.json').cards.map((card) => [card.id, card]));
  const names = new Map(json('data/cards.json').cards.map((card) => [card.id, card.name]));
  const entries = [];
  const files = [];
  for (const [id, card] of Object.entries(record.cards)) {
    const print = printed.get(id);
    if (!print) throw new Error(`${RECORD}: "${id}" is no card of data/printed.json`);
    const name = names.get(id);
    const widest = Math.max(...Object.values(card.files).map((file) => file.width));
    // The widest first: it is the one a card names as its picture.
    for (const [file, { width, bytes, sha256 }] of Object.entries(card.files).sort((a, b) => b[1].width - a[1].width)) {
      files.push({ file: `${FOLDER}/${file}`, bytes, sha256 });
      entries.push({
        file: `${FOLDER}/${file}`,
        kind: 'art',
        title: width === widest ? name : `${name}, ${width} px wide`,
        author: AUTHOR,
        // Where the card's picture was shown: the card's own page on the publisher's rules site.
        source: print.page,
        ground: { ...GROUND, done: doneTo(card, width, record) },
        credit: CREDIT,
      });
    }
    if (card.face) {
      const critter = printed.get(card.face.of);
      if (!critter) throw new Error(`${RECORD}: the face of "${id}" is of "${card.face.of}", which is no card of data/printed.json`);
      files.push({ file: `${FOLDER}/${card.face.file}`, bytes: card.face.bytes, sha256: card.face.sha256 });
      entries.push({
        file: `${FOLDER}/${card.face.file}`,
        kind: 'art',
        title: `${names.get(card.face.of)}, at the foot of ${name}`,
        author: AUTHOR,
        source: critter.page,
        ground: { ...GROUND, done: doneToFace(card.face, critter.name, print.name) },
        credit: FACE_CREDIT,
      });
    }
  }
  const edged = Object.entries(record.cards)
    .filter(([, card]) => typeof card.banner === 'number' && card.banner > record.banner.limit)
    .map(([id]) => id);
  const edge = `/**
 * The constructions whose banner gets a thin light edge: the cards on whose picture the banner's brown
 * stands on nearly its own tone. Written by \`npm run art:make\` from the measure in ${RECORD}; do not
 * edit.
 */
export const BANNER_EDGED: readonly string[] = [${edged.map((id) => `'${id}'`).join(', ')}];
`;
  return { record, entries, files, edged, edge };
}

function main() {
  const { record, entries, files, edged, edge } = made();
  // Every file is the one the record names, and the folder holds no other.
  const problems = [];
  for (const { file, bytes, sha256 } of files) {
    const at = path.join(root, file);
    if (!existsSync(at)) problems.push(`${file} is missing`);
    else if (readFileSync(at).length !== bytes || createHash('sha256').update(readFileSync(at)).digest('hex') !== sha256) problems.push(`${file} is not the file ${RECORD} names`);
  }
  const known = new Set(files.map(({ file }) => file));
  for (const name of readdirSync(path.join(root, FOLDER))) if (!known.has(`${FOLDER}/${name}`)) problems.push(`${FOLDER}/${name} is in no line of ${RECORD}`);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  // The pictures stand before the ornaments of the style sheets, or last.
  const others = sources.assets.filter((asset) => !isArt(asset));
  const first = others.findIndex((asset) => asset.ornament);
  const at = first >= 0 ? first : others.length;
  sources.assets = [...others.slice(0, at), ...entries, ...others.slice(at)];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  writeFileSync(path.join(root, EDGE_FILE), edge);
  const counts = record.counts;
  console.log(
    `${files.length} files of ${FOLDER}/, ${files.reduce((sum, { bytes }) => sum + bytes, 0)} bytes, each on the record on a ground and with no licence: ` +
      `${counts.model} extended by a model all round, ${counts['model-part']} in part, ${counts.mirror} by mirroring and blurring. The banner's light edge: ${edged.join(', ') || 'no card'}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
