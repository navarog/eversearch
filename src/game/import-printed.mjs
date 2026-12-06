#!/usr/bin/env node
// Copies in what is printed on the 48 critters and constructions of Everdell's base game and in none of
// the publisher's lists: the card colour, the cost, the points, Unique or Common, the pairing, the
// number of cards in the deck, the words printed on the card, and what its picture shows.
//
//   npm run printed:pull -- <the reading's cards.json>
//
// The reading is a file of its own, kept outside this repository: one record for each card page of the
// base deck on the rules site Dized (rules.dized.com), read on one day. The page gives the name,
// the kind and a text; the printed values were read off the card's picture on that page by eye, twice.
// No picture and no address of a picture is copied: a record here names its card's page, and the day.
//
// It writes data/printed.json: a record for each card under the id of the site's entry, the day of the
// reading, the SHA-256 of the reading's file, and the SHA-256 of the records as written, which
// test/cards.test.mjs computes again (a value typed into a record does not pass). Nothing in
// data/cards.json changes: an entry there still names what the publisher's lists leave out, and the
// card is drawn from the record here.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const from = process.argv[2];
if (!from) {
  console.error("usage: npm run printed:pull -- <the reading's cards.json>");
  process.exit(2);
}
const bytes = readFileSync(path.resolve(from));
const reading = JSON.parse(bytes.toString('utf8'));
const entries = JSON.parse(readFileSync(path.join(root, 'data/cards.json'), 'utf8')).cards.filter(
  (card) => card.game === 'everdell' && card.box === 'base' && (card.kind === 'critter' || card.kind === 'construction'),
);

const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
/** The site's entry for a printed card: by its name, or by a name the entry's `aka` holds (Husband, Wife). */
const entryOf = (name) =>
  entries.find((card) => plain(card.name) === plain(name)) ?? entries.find((card) => (card.aka ?? '').split(/,\s*/).some((other) => plain(other) === plain(name)));

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const RESOURCES = ['twig', 'resin', 'pebble', 'berry'];
const COLOURS = ['tan', 'green', 'red', 'blue', 'purple'];

/**
 * The printed sign OPEN with its point token 1 (Inn, Post Office): a mark of the card that is neither its
 * text nor a part every card has. The card has no sentence for it; the card's page has one, and that
 * sentence is what the sign says to a screen reader. A mark of another kind stops the import: the frame
 * has no part for it.
 */
function openOf(card) {
  if (!card.extra_mark) return null;
  if (!/\bsign OPEN with a point token 1\b/.test(card.extra_mark)) fail(`${card.slug}: a mark the frame has no part for: ${card.extra_mark}`);
  const sentence = `You gain 1 point token if an opponent visits your ${card.name_printed}.`;
  if (!(card.text ?? []).join(' ').includes(sentence)) fail(`${card.slug}: the sign OPEN is on the card, and its page has no sentence "${sentence}"`);
  return sentence;
}

const cards = reading.cards.map((card) => {
  const entry = entryOf(card.name_printed);
  if (!entry) fail(`no entry of the base game for the printed card "${card.name_printed}"`);
  if (entry.kind !== card.type) fail(`${entry.id}: the entry is a ${entry.kind}, the printed card a ${card.type}`);
  if (!COLOURS.includes(card.colour)) fail(`${entry.id}: colour "${card.colour}"`);
  if (!/^(Unique|Common)$/.test(card.rarity)) fail(`${entry.id}: "${card.rarity}" is neither Unique nor Common`);
  const points = Number(card.points);
  if (!Number.isInteger(points) || !Number.isInteger(card.copies) || card.copies < 1) fail(`${entry.id}: points "${card.points}", copies "${card.copies}"`);
  if (!card.pairing || !card.text_printed || !card.picture_shows) fail(`${entry.id}: a printed value is missing`);
  if (!/^https:\/\/rules\.dized\.com\/game\/[\w-]+\/[\w-]+\/[\w-]+$/.test(card.page)) fail(`${entry.id}: the card's page is no address of the rules site: ${card.page}`);
  const open = openOf(card);
  return {
    id: entry.id,
    // the name as printed: the site's entry has another for two cards (Husband, Wife)
    name: card.name_printed,
    type: card.type,
    colour: card.colour,
    line: card.kind_printed,
    unique: card.rarity === 'Unique',
    points,
    copies: card.copies,
    cost: Object.fromEntries(RESOURCES.filter((resource) => card.cost_parts[resource] > 0).map((resource) => [resource, card.cost_parts[resource]])),
    pairing: card.pairing,
    text: card.text_printed,
    ...(card.flavour_printed ? { flavour: card.flavour_printed } : {}),
    ...(open ? { open } : {}),
    shows: card.picture_shows,
    ...(card.animal_shown ? { animal: card.animal_shown } : {}),
    ...(card.portrait_note ? { portrait: card.portrait_note } : {}),
    page: card.page,
    read: card.page_fetched.slice(0, 10),
  };
});

const ids = cards.map((card) => card.id);
const missing = entries.filter((entry) => !ids.includes(entry.id)).map((entry) => entry.id);
if (missing.length > 0 || new Set(ids).size !== ids.length) fail(`not one printed card for each entry: missing ${missing.join(', ') || 'none'}, ${ids.length} records for ${new Set(ids).size} entries`);
// in the order of the site's entries
cards.sort((a, b) => entries.findIndex((entry) => entry.id === a.id) - entries.findIndex((entry) => entry.id === b.id));

const days = [...new Set(cards.map((card) => card.read))].sort();
const record = {
  note:
    'What is printed on the 48 critters and constructions of the base game and stands in none of the publisher\'s lists. Written by src/game/import-printed.mjs; do not edit. ' +
    'Each record is one Dized card page, a page of the rules site Dized, which is not the publisher\'s ("page", read on the day "read"): "name" is the name on the card, "text" the words printed on it, with a symbol written in square brackets in the reader\'s words; ' +
    '"colour", "line" (Unique or Common, and the kind), "points", "copies" (the marks beside the type symbol), "cost" and "pairing" were read off the card\'s picture on that page by eye, twice; ' +
    '"shows", "animal" and "portrait" say in the reader\'s words what the card\'s picture shows; "open" is the page\'s sentence for the printed sign OPEN. ' +
    'No picture is in this file and no address of one. "written" is the SHA-256 of "cards" as written (JSON.stringify): a test computes it again.',
  source: 'Dized card pages of Everdell: the rules site Dized, rules.dized.com',
  read: { first: days[0], last: days.at(-1) },
  reading: createHash('sha256').update(bytes).digest('hex'),
  sums: { cards: cards.length, copies: cards.reduce((sum, card) => sum + card.copies, 0) },
  written: createHash('sha256').update(JSON.stringify(cards)).digest('hex'),
  cards,
};
writeFileSync(path.join(root, 'data/printed.json'), `${JSON.stringify(record, null, 2)}\n`);
console.log(`${cards.length} printed cards, ${record.sums.copies} copies, read ${days.join(' to ')}`);
