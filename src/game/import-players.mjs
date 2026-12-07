#!/usr/bin/env node
// Copies in the printed values of critters and constructions that the publisher's documents leave out
// and that two card lists made by players agree on: the card colour, the cost, the base points, Unique
// or Common, the number of cards in the deck, and for a card of Legends the card of the base game it
// goes with.
//
//   npm run players:pull -- <the comparison's file>
//   npm run players:pull -- <the comparison's file> --check    writes nothing: fails when the record is another
//
// The comparison is a file of its own, kept outside this repository: for each card and each value,
// what each of four card lists states, and what a rulebook that someone typed out states beside them.
// The lists are files of four public repositories, each read at one commit (`LISTS` below). This
// script takes facts from the comparison and nothing else: a colour, a number, a name the site has
// already. No line, no name of a field and no layout of a list comes into this repository, and none of
// the names a list has for a card in another language.
//
// The rule is the owner's (ruled by the site's owner, 5 Dec 2026) and stands in src/game/agreed.ts: a
// value goes on only where two lists of two authors state it and no list states another. The script
// works every mark out by that rule and stops where the comparison's own mark is another; it names
// every value that would be on if the typed-out rulebook were a witness, and leaves it off; and it
// leaves off what the owner ruled off by name (`RULED_OFF`).
//
// It writes data/players.json: the lists, a record for each card under the id of the site's entry
// with the lists behind each value, what stays off and why (no value of it), the sums, and the
// SHA-256 of the records as written, which test/players.test.mjs computes again. Nothing in
// data/cards.json changes: an entry there still names what the publisher's lists leave out.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { needs, verdict, witnesses } from './agreed.ts';
import { BOXES } from './transform.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const from = args.find((arg) => !arg.startsWith('--'));
if (!from) {
  console.error("usage: npm run players:pull -- <the comparison's file> [--check]");
  process.exit(2);
}
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const bytes = readFileSync(path.resolve(from));
const comparison = JSON.parse(bytes.toString('utf8'));
const json = (relative) => JSON.parse(readFileSync(path.join(root, relative), 'utf8'));
const entries = json('data/cards.json').cards;
const entryOf = new Map(entries.map((entry) => [entry.id, entry]));

/**
 * The four lists: what each is, whose, under which licence its repository stands (null: its repository
 * states none), and the file and the commit that were read. `as` is the comparison's name for the
 * list. `notFor` names the fields a list is not counted for, with the two numbers of the comparison's
 * control that are the reason: how many of the 48 printed cards of the base game the list has right.
 */
const LISTS = [
  { as: 'tadeaustria', repository: 'tadeaustria/EverdellScore', by: 'tadeaustria', what: 'score', licence: 'GPL-3.0', file: 'src/deck.js', commit: '368fd93f6a762af28b31691f5a6ae9f562de8174' },
  { as: 'ymichael', repository: 'ymichael/everdell', by: 'ymichael', what: 'play', licence: 'MIT', file: 'src/model/card.ts', commit: 'af9bd38e2002b2bb63e697efe5f0a45b280fe57a' },
  { as: 'anwealso', repository: 'Anwealso/everdell-ai', by: 'Anwealso', what: 'sheet', licence: 'MIT', file: 'docs/everdell-cardlist.xlsx', commit: '6c68f1438c7d974b83284f73ac4b348b2424b3a6' },
  {
    as: 'philliparaujo',
    repository: 'philliparaujo/everdell',
    by: 'philliparaujo',
    what: 'play',
    licence: null,
    file: 'src/assets/data/cards.ts',
    commit: '8c08a1a72c42bddbdf992696aa259aa8f61c4368',
    notFor: { cost: [14, 48], rarity: [42, 48] },
  },
];
/** The day the four files were downloaded. */
const READ = '2026-12-05';

/**
 * Ruled off by the site's owner, by name (5 Dec 2026). A `field` left out is the whole entry.
 * The lists' own marks do not decide these: the first would be on by the rule.
 */
const RULED_OFF = [
  {
    id: 'legends:bridge-of-the-sky',
    field: 'points',
    because: 'two lists have 0, the number a program starts its sum with: the card is worth what the Construction placed on it is worth',
  },
  {
    id: 'legends:darkdeep-prison',
    because: 'the one list that has the card calls it a Critter; it is a Construction in the publisher\'s list, and nothing of that list\'s entry is taken',
  },
];

const FIELDS = ['colour', 'cost', 'points', 'rarity', 'copies', 'pairing'];
const COLOURS = ['tan', 'green', 'red', 'blue', 'purple'];
const RESOURCES = { twig: 'twig', twigs: 'twig', resin: 'resin', pebble: 'pebble', pebbles: 'pebble', berry: 'berry', berries: 'berry' };
const baseCards = entries.filter((entry) => entry.game === 'everdell' && entry.box === 'base' && (entry.kind === 'critter' || entry.kind === 'construction'));

/**
 * A value of the comparison in the site's own shape, so that two statements are the same value when
 * they are written the same; null for a value the site has no shape for, which is then no value to show.
 */
function shape(field, value) {
  if (field === 'colour') return COLOURS.includes(value) ? value : null;
  if (field === 'points') return Number.isInteger(value) ? value : null;
  if (field === 'copies') return Number.isInteger(value) && value >= 1 ? value : null;
  if (field === 'rarity') return value === 'Unique' ? { unique: true } : value === 'Common' ? { unique: false } : value === 'Legendary' ? { legendary: true } : null;
  if (field === 'cost') {
    if (value === 'nothing') return {};
    const cost = {};
    for (const part of String(value).split(', ')) {
      const [, amount, word] = /^(\d+) ([a-z]+)$/.exec(part) ?? [];
      if (!RESOURCES[word] || cost[RESOURCES[word]] !== undefined) return null;
      cost[RESOURCES[word]] = Number(amount);
    }
    return Object.fromEntries(['twig', 'resin', 'pebble', 'berry'].flatMap((resource) => (cost[resource] ? [[resource, cost[resource]]] : [])));
  }
  // The pairing of a card of Legends names a card of the base game: both lists that have it name the
  // same card, one as the card it replaces, the other as the card it is free with. Any other pairing
  // is a name or a sentence, kept as it is.
  const base = /^replaces (.+)$/.exec(String(value))?.[1];
  if (!base) return typeof value === 'string' ? { names: value } : null;
  const card = baseCards.find((entry) => entry.name === base);
  return card ? { base: card.id } : null;
}

/** Whether the site's entry gives no value for a field: only such a value is new to it. */
function lacks(entry, field) {
  if (field === 'colour') return !entry.colour || entry.colour === 'unknown';
  if (field === 'cost') return entry.cost === undefined;
  if (field === 'points') return entry.points === undefined;
  if (field === 'copies') return entry.copies === undefined;
  if (field === 'pairing') return entry.pair === undefined;
  return true; // no entry says Unique or Common
}

// ------------------------------------------------------- the comparison, held to what this script knows

const others = comparison.check_only ?? [];
if (others.length !== 1) fail(`the comparison names ${others.length} sources as a check only; this script knows of one, the typed-out rulebook`);
const [typedOut] = others;
for (const list of LISTS) {
  const source = comparison.sources?.[list.as];
  if (!source) fail(`the comparison has no source "${list.as}"`);
  if (!source.address.includes(`/${list.repository}/`)) fail(`${list.as}: the comparison read ${source.address}, not ${list.repository}`);
  const stated = source.licence === 'none stated' ? null : source.licence;
  if (stated !== list.licence) fail(`${list.repository}: licence "${source.licence}" in the comparison, "${list.licence}" here`);
  const commit = /\/([0-9a-f]{40})\//.exec(source.address)?.[1];
  if (commit && commit !== list.commit) fail(`${list.repository}: the comparison read commit ${commit}`);
  for (const [field, [same, of]] of Object.entries(list.notFor ?? {})) {
    const control = comparison.control_against_the_printed_base_deck?.[list.as]?.[field];
    if (control?.same !== same || control?.stated !== of) fail(`${list.repository}: the control of its ${field} is ${control?.same} of ${control?.stated}, not ${same} of ${of}`);
    if (!comparison.not_counted.some((entry) => entry.source === list.as && entry.field === field)) fail(`${list.repository}: the comparison counts its ${field}`);
  }
}
if (comparison.not_counted.length !== LISTS.reduce((sum, list) => sum + Object.keys(list.notFor ?? {}).length, 0)) fail('the comparison leaves out a field of a list that this script counts');
const lists = LISTS.map((list) => ({ repository: list.repository, by: list.by, notFor: Object.keys(list.notFor ?? {}) }));
const nameOf = (source) => LISTS.find((list) => list.as === source)?.repository ?? source;

// ----------------------------------------------------------------------------------- every value

const MARKS = { 'no witness': ['no source', 'check only'], 'one witness': ['one source'], 'the witnesses differ': ['disagree'] };
const cards = new Map();
const off = { one: [], typedOut: [], differ: [], ruled: [] };
const sums = { withRulebook: 0, agreed: 0, byField: {}, byBox: {} };
const count = (table, key) => (table[key] = (table[key] ?? 0) + 1);

for (const box of comparison.boxes) {
  for (const card of box.cards ?? []) {
    const entry = entryOf.get(card.site_id);
    if (!entry) fail(`"${card.name}": the site has no entry ${card.site_id}`);
    if (entry.name !== card.name) fail(`${entry.id}: the comparison calls it "${card.name}"`);
    const city = entry.kind === 'critter' || entry.kind === 'construction';
    for (const field of FIELDS) {
      // A list that has the card and no value for the field states nothing.
      const empty = card[field].sources.filter((source) => source.value === null);
      if (empty.some((source) => source.counted)) fail(`${entry.id}, ${field}: the comparison counts a statement without a value`);
      const stated = card[field].sources
        .filter((source) => source.value !== null)
        .map((source) => ({ list: nameOf(source.source), value: shape(field, source.value), counts: source.counted, raw: source.value }));
      const counted = witnesses(field, stated, lists);
      for (const statement of stated) {
        if (counted.includes(statement) !== statement.counts) fail(`${entry.id}, ${field}: the comparison ${statement.counts ? 'counts' : 'does not count'} ${statement.list}`);
        if (counted.includes(statement) && statement.value === null) fail(`${entry.id}, ${field}: no shape for "${statement.raw}" of ${statement.list}`);
      }
      const mark = verdict(field, stated, lists);
      const theirs = card[field].status;
      if (mark.agreed ? theirs !== 'agreed' : !MARKS[mark.why].includes(theirs)) fail(`${entry.id}, ${field}: "${theirs}" in the comparison, ${mark.agreed ? 'agreed' : mark.why} by the rule`);

      // What is new to the site: a value its entry does not give. Legendary is said by the entry's trait.
      const legendary = mark.agreed && mark.value.legendary === true;
      if (legendary && !(entry.traits ?? []).includes('legendary')) fail(`${entry.id}: Legendary in two lists, and the entry does not say so`);
      const fresh = lacks(entry, field) && !legendary;
      if (!fresh) continue;
      const place = { id: entry.id, field };
      const ruled = RULED_OFF.some((rule) => rule.id === entry.id && (rule.field === undefined || rule.field === field));
      if (ruled) {
        if (mark.agreed) off.ruled.push(place);
        continue;
      }
      // What the rule would give if the typed-out rulebook were a witness, a list of an author of its own:
      // the number is said beside the record's, and the comparison has it too.
      if (verdict(field, stated, [...lists, { repository: typedOut, by: typedOut }]).agreed) sums.withRulebook += 1;
      if (!mark.agreed) {
        if (needs(field, stated, lists, typedOut)) off.typedOut.push(place);
        else if (mark.why === 'the witnesses differ') off.differ.push(place);
        else if (mark.why === 'one witness') off.one.push(place);
        continue;
      }
      // Shown on the entry of a critter or a construction, which has a place for it and names it as left out.
      if (!city) fail(`${entry.id}, ${field}: agreed, and the entry is no critter and no construction`);
      const named = field === 'rarity' ? 'rarity' : field;
      if (!(entry.unknown ?? []).includes(named)) fail(`${entry.id}: its ${field} is agreed, and the entry does not name it as left out by the publisher's lists`);
      if (field === 'pairing' && mark.value.base === undefined) fail(`${entry.id}: an agreed pairing that names no card of the base game: the page has no row for it`);
      const record = cards.get(entry.id) ?? { id: entry.id };
      const [key, is] = field === 'rarity' ? ['unique', mark.value.unique] : field === 'pairing' ? ['base', mark.value.base] : [field, mark.value];
      record[key] = { is, lists: mark.lists };
      cards.set(entry.id, record);
      sums.agreed += 1;
      count(sums.byField, key);
      count((sums.byBox[entry.box] ??= {}), key);
    }
  }
}
// An entry the owner ruled off whole has nothing on, whatever the lists say of it.
for (const rule of RULED_OFF) {
  if (!entryOf.has(rule.id)) fail(`ruled off, and no entry: ${rule.id}`);
  if (rule.field === undefined && cards.has(rule.id)) fail(`${rule.id} is ruled off and has a value`);
}

// ------------------------------------------------- the sums, against the comparison's own and the boxes'

const decided = comparison.for_decision_e1;
const KEYS = { colour: 'colour', cost: 'cost', points: 'points', rarity: 'unique', copies: 'copies', pairing: 'base' };
for (const [theirs, own] of Object.entries(KEYS)) {
  const all = decided.agreed_and_not_on_the_site[theirs]?.all ?? 0;
  if (all !== (sums.byField[own] ?? 0)) fail(`${theirs}: ${all} agreed and new in the comparison, ${sums.byField[own] ?? 0} by the rule`);
}
if (decided.agreed_and_not_on_the_site_total !== sums.agreed) fail(`${decided.agreed_and_not_on_the_site_total} values in the comparison, ${sums.agreed} by the rule`);
if (decided.in_the_first_list !== sums.withRulebook) fail(`${decided.in_the_first_list} values with the typed-out rulebook as a witness by the comparison, ${sums.withRulebook} by the rule`);
// As a witness the typed-out rulebook would add the values that need it, and take none off.
if (sums.withRulebook !== sums.agreed + off.typedOut.length) fail(`${sums.withRulebook} values with the typed-out rulebook as a witness: not the ${sums.agreed} of the rule and the ${off.typedOut.length} that need it`);
const left = decided.left_the_set_because_the_second_witness_was_the_typed_out_rulebook.map((value) => `${value.card}: ${value.value}`).sort();
const found = off.typedOut.map((place) => `${entryOf.get(place.id).name}: ${place.field}`).sort();
if (left.join('\n') !== found.join('\n')) fail(`the values that need the typed-out rulebook: the comparison has\n${left.join('\n')}\nthe rule finds\n${found.join('\n')}`);
for (const caution of decided.agreed_but_taken_out_for_a_caution) {
  if (!off.ruled.some((place) => entryOf.get(place.id).name === caution.card && place.field === caution.value)) fail(`${caution.card}, ${caution.value}: taken out in the comparison, and not ruled off here`);
}

/**
 * The number of cards of a box, where the site's own record has the count of the publisher's rulebook
 * (data/expected-counts.json, which the import of the entries writes): the copies shown for the box's
 * cards add up to it, or the import stops.
 */
const COUNTED = {
  pearlbrook: [/^Pearlbrook rulebook index p\. 8; contents p\. 3: (\d+) Critter & Construction cards$/, (says) => `Pearlbrook rulebook, contents, p. 3: ${says} Critter & Construction cards`],
  newleaf: [/^Newleaf rulebook index pp\. 12-15 \(12 critters, 12 constructions\); contents p\. 3: (\d+) cards$/, (says) => `Newleaf rulebook, contents, p. 3: ${says} cards`],
  'extra-extra': [/; Gilded Book p\. 5: (\d+) Extra! Extra! cards \(copies per card not given\)$/, (says) => `The Gilded Book, p. 5: ${says} Extra! Extra! cards`],
};
const expected = json('data/expected-counts.json').city;
// In the order the site has its boxes in.
const boxes = BOXES.filter((box) => sums.byBox[box] !== undefined).map((box) => {
  const own = entries.filter((entry) => entry.box === box && (entry.kind === 'critter' || entry.kind === 'construction'));
  const shown = own.filter((entry) => cards.has(entry.id));
  const copies = shown.flatMap((entry) => (cards.get(entry.id).copies ? [cards.get(entry.id).copies.is] : []));
  const record = { box, entries: own.length, cards: shown.length, values: sums.byBox[box] };
  if (copies.length === 0) return record;
  // Copies for some cards of a box and not for others add up to nothing a reader can check.
  if (copies.length !== own.length) fail(`${box}: copies for ${copies.length} of its ${own.length} cards`);
  const [reads, words] = COUNTED[box] ?? [];
  const says = Number(reads?.exec(expected[box]?.source ?? '')?.[1]);
  const sum = copies.reduce((total, value) => total + value, 0);
  if (says !== sum) fail(`${box}: the copies add up to ${sum}, and the site's record of the box has ${Number.isNaN(says) ? 'no number' : says}`);
  // "counted" is the rulebook's count as the page says it; "record" the site's record of it, word for word.
  return { ...record, copies: { sum, counted: words(says), record: expected[box].source } };
});

// ------------------------------------------------------------------------------------ the record

const written = entries.filter((entry) => cards.has(entry.id)).map((entry) => cards.get(entry.id));
const which = (places) => places.map(({ id, field }) => ({ id, field }));
const record = {
  note:
    'Printed values of critters and constructions that the publisher\'s documents leave out, as card lists made by players state them. Written by src/game/import-players.mjs; do not edit. ' +
    'A value is here only where two of the lists under "lists" state it, of two authors, and none of them states another (src/game/agreed.ts; ruled by the site\'s owner, 5 Dec 2026): "is" is the value, "lists" the repositories of the lists that state it. ' +
    '"unique" is Unique (true) or Common (false); "cost" names each resource with its number, and is empty for a card that costs nothing; "base" is the id of the card of the base game that a card of Legends goes with. ' +
    'A list is a file of a public repository, read at the commit named, on the day "read"; "licence" is the licence its repository states, null where it states none; "notFor" names what a list is not counted for, with how many of the printed cards of the base game it has right. ' +
    'These are facts: no line, no field name and no layout of a list is in this file, and no text of one. "off" says what stays off and why, never with its value: the values that one list alone states as a count, every other by its entry and its field. "sums" counts what is here; "withTheTypedOutRulebook" is how many values the rule would give if a rulebook that someone typed out were a witness, which it is not. ' +
    '"written" is the SHA-256 of "cards" as written (JSON.stringify): a test computes it again.',
  comparison: createHash('sha256').update(bytes).digest('hex'),
  read: READ,
  lists: LISTS.map(({ repository, by, what, licence, file, commit, notFor }) => ({
    repository,
    by,
    what,
    licence,
    address: `https://github.com/${repository}`,
    file,
    commit,
    ...(notFor ? { notFor: Object.fromEntries(Object.entries(notFor).map(([field, [same, of]]) => [KEYS[field], { right: same, of }])) } : {}),
  })),
  sums: { cards: written.length, values: sums.agreed, byField: sums.byField, withTheTypedOutRulebook: sums.withRulebook },
  boxes,
  off: [
    { why: 'one list alone states it', values: off.one.length },
    { why: 'its second witness would be a rulebook that someone typed out, which is no witness', values: off.typedOut.length, which: which(off.typedOut) },
    { why: 'the lists differ', values: off.differ.length, which: which(off.differ) },
    { why: 'ruled off by the site\'s owner', values: off.ruled.length, which: RULED_OFF.map(({ id, field, because }) => ({ id, ...(field ? { field } : {}), because })) },
  ],
  written: createHash('sha256').update(JSON.stringify(written)).digest('hex'),
  cards: written,
};
const file = `${JSON.stringify(record, null, 2)}\n`;
if (check) {
  if (readFileSync(path.join(root, 'data/players.json'), 'utf8') !== file) fail('data/players.json is not what the comparison gives by the rule: run "npm run players:pull" with it');
} else writeFileSync(path.join(root, 'data/players.json'), file);
console.log(
  `${sums.agreed} values on ${written.length} cards (${Object.entries(sums.byField).map(([field, values]) => `${field} ${values}`).join(', ')}); ` +
    `${sums.withRulebook} if the typed-out rulebook were a witness; off: ${off.one.length} of one list, ${off.typedOut.length} that need the typed-out rulebook, ${off.differ.length} where the lists differ, ${off.ruled.length} ruled off`,
);
