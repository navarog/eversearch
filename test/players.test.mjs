// What holds for the printed values that are from card lists made by players (data/players.json).
//
// The publisher's documents leave out what is printed on a critter or a construction beyond the base
// game. The site shows such a value where two card lists made by players state the same, and only
// there (ruled by the site's owner, 5 Dec 2026). The rule is src/game/agreed.ts, and
// src/game/agreed.test.ts holds its cases; this file holds the record to the rule and to the site's
// entries, what stays off, the sums the credits page gives, and what the page and the repository say of
// the lists. e2e/players.spec.ts holds the built page.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { verdict } from '../src/game/agreed.ts';
import { BOXES } from '../src/game/transform.ts';

const game = await loadGame();
const cards = loadCards();
const record = readJson('data/players.json');
const text = (file) => readFileSync(path.join(root, file), 'utf8');
const plain = (file) => text(file).replace(/\s+/g, ' ');
const entryOf = new Map(cards.map((card) => [card.id, card]));
const isCity = (card) => card.kind === 'critter' || card.kind === 'construction';

/** The values of a record, and the field of the entry's `unknown` that names each as left out. */
const FIELDS = { colour: 'colour', cost: 'cost', points: 'points', unique: 'rarity', copies: 'copies', base: 'pairing' };
/** Every value of the record: the entry, the field, the value and the lists behind it. */
const values = record.cards.flatMap((card) =>
  Object.keys(card)
    .filter((key) => key !== 'id')
    .map((field) => ({ id: card.id, field, ...card[field] })),
);
/** The four lists, by the name of their repository, with the licence each states (null: none). */
const LISTS = {
  'tadeaustria/EverdellScore': 'GPL-3.0',
  'ymichael/everdell': 'MIT',
  'Anwealso/everdell-ai': 'MIT',
  'philliparaujo/everdell': null,
};
/** The lists as the rule takes them. */
const counted = record.lists.map((list) => ({ repository: list.repository, by: list.by, notFor: Object.keys(list.notFor ?? {}) }));

/** What is wrong with a value, by the rule and by the entry it is shown on: the test of this file, as a function, so that it can be shown a wrong value. */
function problems(value, lists = counted, entries = entryOf) {
  const found = [];
  const where = `${value.id}, ${value.field}`;
  const known = value.lists.filter((name) => lists.some((list) => list.repository === name));
  if (known.length !== value.lists.length) found.push(`${where}: a witness that is none of the site's lists`);
  if (new Set(value.lists).size !== value.lists.length) found.push(`${where}: a list named twice`);
  const authors = new Set(known.map((name) => lists.find((list) => list.repository === name).by));
  if (authors.size < 2) found.push(`${where}: fewer than two authors`);
  if (known.some((name) => lists.find((list) => list.repository === name).notFor.includes(value.field))) found.push(`${where}: a list that is not counted for it`);
  // The rule itself, given what the record says the lists state.
  const mark = verdict(
    value.field,
    value.lists.map((list) => ({ list, value: value.is })),
    lists,
  );
  if (!mark.agreed) found.push(`${where}: ${mark.why} by the rule`);
  const entry = entries.get(value.id);
  if (!entry) return [...found, `${where}: no entry of the site`];
  if (!isCity(entry) || entry.box === 'base') found.push(`${where}: the entry is no critter or construction beyond the base game`);
  if (!(entry.unknown ?? []).includes(FIELDS[value.field])) found.push(`${where}: the entry does not name it as left out by the publisher's lists`);
  return found;
}

test('the record is the one players:pull wrote: a value typed into it does not pass', () => {
  assert.equal(record.written, createHash('sha256').update(JSON.stringify(record.cards)).digest('hex'), 'data/players.json: run "npm run players:pull" with the comparison');
  assert.match(record.comparison, /^[0-9a-f]{64}$/);
  assert.match(record.note, /Written by src\/game\/import-players\.mjs; do not edit\./);
  // A record has the values and nothing else, and a value its lists and nothing else.
  for (const card of record.cards) {
    for (const key of Object.keys(card)) {
      if (key === 'id') continue;
      assert.ok(key in FIELDS, `${card.id}: "${key}" is no value the page shows`);
      assert.deepEqual(Object.keys(card[key]), ['is', 'lists'], `${card.id}, ${key}`);
    }
    assert.ok(Object.keys(card).length > 1, `${card.id}: a record without a value`);
  }
  assert.equal(new Set(record.cards.map((card) => card.id)).size, record.cards.length, 'one record for an entry');
  // In the order of the site's entries.
  const order = cards.map((card) => card.id);
  assert.deepEqual(record.cards.map((card) => card.id), record.cards.map((card) => card.id).sort((a, b) => order.indexOf(a) - order.indexOf(b)));
});

test('every value that is shown has two witnesses: two of the four lists, of two authors, counted for it, and no other source', () => {
  // The lists are the four repositories, each of an author of its own. A rulebook that someone typed
  // out is not among them, and no rules site: a fifth name here fails.
  assert.deepEqual(Object.fromEntries(record.lists.map((list) => [list.repository, list.licence])), LISTS);
  assert.equal(new Set(record.lists.map((list) => list.by)).size, record.lists.length, 'four authors');
  for (const list of record.lists) {
    assert.equal(list.address, `https://github.com/${list.repository}`);
    assert.equal(list.repository.split('/')[0].toLowerCase(), list.by.toLowerCase(), `${list.repository}: its author is the account it stands under`);
    assert.match(list.commit, /^[0-9a-f]{40}$/, `${list.repository}: the commit that was read`);
    assert.ok(list.file.length > 0 && !list.file.startsWith('/'), `${list.repository}: the file that was read`);
  }
  // One list is not counted for two fields: it has too few of the printed cards of the base game right there.
  assert.deepEqual(record.lists.filter((list) => list.notFor).map((list) => [list.repository, list.notFor]), [['philliparaujo/everdell', { cost: { right: 14, of: 48 }, unique: { right: 42, of: 48 } }]]);

  assert.ok(values.length > 0);
  assert.deepEqual(values.flatMap((value) => problems(value)), []);

  // The same check fails for what the rule keeps off. Each of these is a value of the record, changed:
  const [sample] = values.filter((value) => value.field === 'cost');
  const wrong = (change, entries) => problems({ ...sample, ...change }, counted, entries).join('\n');
  assert.equal(wrong({}), '');
  assert.match(wrong({ lists: [sample.lists[0]] }), /fewer than two authors[\s\S]*one witness by the rule/, 'one list alone');
  assert.match(wrong({ lists: [sample.lists[0], 'a typed-out rulebook'] }), /a witness that is none of the site's lists[\s\S]*fewer than two authors[\s\S]*one witness by the rule/, 'one list and a typed-out rulebook');
  assert.match(wrong({ lists: [sample.lists[0], sample.lists[0]] }), /a list named twice[\s\S]*fewer than two authors/, 'one author twice');
  assert.match(wrong({ lists: [sample.lists[0], 'philliparaujo/everdell'] }), /a list that is not counted for it[\s\S]*one witness by the rule/, 'a list that is not counted for the cost');
  // … and for a value on an entry that has no place for it.
  assert.match(wrong({ id: 'base:farm' }), /no critter or construction beyond the base game/);
  assert.match(wrong({ id: 'promo:kids' }), /no critter or construction beyond the base game/);
  assert.match(wrong({}, new Map([[sample.id, { ...entryOf.get(sample.id), unknown: ['colour'] }]])), /does not name it as left out/, 'a value the entry has from the publisher\'s documents');
});

test('a value is of the kind its field has, and an entry that has the value from the publisher\'s documents has none here', () => {
  const base = cards.filter((card) => card.box === 'base' && isCity(card)).map((card) => card.id);
  for (const value of values) {
    const where = `${value.id}, ${value.field}`;
    const entry = entryOf.get(value.id);
    if (value.field === 'colour') {
      assert.ok(['tan', 'green', 'red', 'blue', 'purple'].includes(value.is), where);
      assert.equal(entry.colour, 'unknown', `${where}: the entry has a colour`);
    } else if (value.field === 'points') {
      assert.ok(Number.isInteger(value.is) && value.is >= 0, where);
      assert.equal(entry.points, undefined, `${where}: the entry has its points`);
    } else if (value.field === 'copies') {
      assert.ok(Number.isInteger(value.is) && value.is >= 1, where);
      assert.equal(entry.copies, undefined, `${where}: the entry has its number`);
    } else if (value.field === 'unique') assert.equal(typeof value.is, 'boolean', where);
    else if (value.field === 'cost') {
      for (const [resource, amount] of Object.entries(value.is)) assert.ok(['twig', 'resin', 'pebble', 'berry'].includes(resource) && Number.isInteger(amount) && amount > 0, where);
      assert.equal(entry.cost, undefined, `${where}: the entry has its cost`);
    } else {
      // The card of the base game that a card of Legends goes with.
      assert.ok(base.includes(value.is), `${where}: "${value.is}" is no critter or construction of the base game`);
      assert.equal(entry.box, 'legends', where);
      assert.equal(entry.pair, undefined, `${where}: the entry has a pairing`);
    }
  }
  // The page shows a value by the texts of its field, and has one for each.
  const texts = game.texts.en;
  for (const field of Object.keys(FIELDS)) {
    assert.ok(texts[`card.players.${field}`], `card.players.${field}`);
    assert.ok(texts[`es.players.field.${field}`], `es.players.field.${field}`);
  }
});

test('what stays off is in no record: one list alone, a value that needs the typed-out rulebook, a value the lists differ on, and what the owner ruled off', () => {
  const group = (why) => record.off.find((entry) => why.test(entry.why));
  const shown = (id, field) => (field === undefined ? record.cards.some((card) => card.id === id) : record.cards.some((card) => card.id === id && card[{ pairing: 'base', rarity: 'unique' }[field] ?? field] !== undefined));
  // The six whose second witness would be a rulebook that someone typed out: found by the import, by the rule.
  const typedOut = group(/its second witness would be a rulebook that someone typed out, which is no witness/);
  assert.deepEqual(
    typedOut.which.map((place) => `${place.id} ${place.field}`).sort(),
    ['legends:everflame-tomb pairing', 'legends:jor-goldwing pairing', 'newleaf:ever-wall pairing', 'newleaf:inventor pairing', 'promo:kids copies', 'promo:kindergarten copies'],
  );
  assert.equal(typedOut.values, typedOut.which.length);
  // As a witness the typed-out rulebook would add these and take nothing off: the record has that number too.
  assert.equal(record.sums.withTheTypedOutRulebook, record.sums.values + typedOut.values);
  // The one value the lists differ on.
  assert.deepEqual(group(/the lists differ/).which, [{ id: 'rugwort:rugwort-the-robber', field: 'colour' }]);
  // Ruled off by the owner, by name: the points of one card, and one card whole.
  const ruled = group(/ruled off by the site's owner/).which;
  assert.deepEqual(ruled.map((place) => [place.id, place.field]), [['legends:bridge-of-the-sky', 'points'], ['legends:darkdeep-prison', undefined]]);
  for (const place of ruled) assert.ok(place.because.length > 0, `${place.id}: why`);
  for (const entry of record.off) {
    for (const place of entry.which ?? []) {
      assert.ok(entryOf.has(place.id), `${place.id}: an entry of the site`);
      assert.equal(shown(place.id, place.field), false, `${place.id}${place.field ? `, ${place.field}` : ''} stays off (${entry.why}) and is in the record`);
    }
  }
  assert.ok(group(/one list alone states it/).values > 0);
  // The values that one list alone states are a count and no more: the record names none of them, and
  // its note says so. Every other group names its places.
  assert.deepEqual(Object.keys(group(/one list alone states it/)).sort(), ['values', 'why']);
  for (const entry of record.off.filter((other) => other !== group(/one list alone states it/))) assert.ok(entry.which.length > 0, entry.why);
  assert.ok(record.note.includes('"off" says what stays off and why, never with its value: the values that one list alone states as a count, every other by its entry and its field.'), 'the note of the record, on what stays off');
  // No value of what stays off is in the record: a place is named, never what a list says of it.
  for (const entry of record.off) for (const place of entry.which ?? []) assert.deepEqual(Object.keys(place).filter((key) => !['id', 'field', 'because'].includes(key)), [], place.id);
  // Darkdeep Prison stays the Construction of the publisher's list.
  assert.equal(entryOf.get('legends:darkdeep-prison').kind, 'construction');
  // More Legends is in one list alone: no card of it has a record. Neither has an entry that is no
  // critter and no construction: the points of an event, of a Discovery or of a Visitor are in the
  // text of its entry, which is the publisher's, or nowhere.
  const others = [
    'special-event:masquerade-invitations',
    'special-event:romantic-cruise',
    'special-event:sunken-treasure-discovered',
    'special-event:x-marks-the-spot',
    'special-event:city-jubilee',
    'discovery:serpents-pass',
    'discovery:the-distant-shore',
    'visitor:willow-greengrin',
    'promo:kindergarten',
    'promo:kids',
  ];
  for (const id of others) {
    assert.ok(entryOf.has(id), `${id}: an entry of the site`);
    assert.equal(shown(id), false, `${id} has a record`);
  }
  assert.deepEqual(record.cards.filter((card) => !isCity(entryOf.get(card.id))).map((card) => card.id), []);
  // A list has a card of the base game as well, and the site reads those off the printed cards (data/printed.json).
  assert.deepEqual(record.cards.filter((card) => entryOf.get(card.id).box === 'base').map((card) => card.id), []);
});

test('the sums of the record are counted from its values, and where copies are shown for a box they add up to the rulebook\'s count', () => {
  const byField = {};
  for (const value of values) byField[value.field] = (byField[value.field] ?? 0) + 1;
  assert.deepEqual(record.sums.byField, byField);
  assert.equal(record.sums.values, values.length);
  assert.equal(record.sums.cards, record.cards.length);
  // The numbers as they stand: a comparison that gives others is a decision, not a slip.
  assert.deepEqual(record.sums, { cards: 51, values: 195, byField: { colour: 50, cost: 7, points: 49, unique: 41, copies: 38, base: 10 }, withTheTypedOutRulebook: 201 });

  const expected = readJson('data/expected-counts.json').city;
  const boxes = new Set(record.cards.map((card) => entryOf.get(card.id).box));
  assert.deepEqual(record.boxes.map((box) => box.box), BOXES.filter((box) => boxes.has(box)), 'a box for each box that has a value, in the order the site has its boxes in');
  for (const box of record.boxes) {
    const own = cards.filter((card) => card.box === box.box && isCity(card));
    const shown = record.cards.filter((card) => entryOf.get(card.id).box === box.box);
    assert.equal(box.entries, own.length, box.box);
    assert.equal(box.cards, shown.length, box.box);
    const counts = {};
    for (const card of shown) for (const field of Object.keys(card).filter((key) => key !== 'id')) counts[field] = (counts[field] ?? 0) + 1;
    assert.deepEqual(box.values, counts, box.box);
    const copies = shown.filter((card) => card.copies).map((card) => card.copies.is);
    if (copies.length === 0) {
      assert.equal(box.copies, undefined, `${box.box}: no copies are shown, and the record gives a sum`);
      continue;
    }
    // Copies for every card of the box, or the sum is of nothing a reader can check.
    assert.equal(copies.length, own.length, `${box.box}: copies for some of its cards`);
    const sum = copies.reduce((total, value) => total + value, 0);
    assert.equal(box.copies.sum, sum, box.box);
    // The number of the box is the site's own record of the publisher's rulebook, word for word, and
    // the rulebook's count in it is that sum.
    assert.equal(box.copies.record, expected[box.box].source, `${box.box}: the site's record of the box`);
    assert.match(box.copies.record, new RegExp(`: ${sum} (Critter & Construction |Extra! Extra! )?cards\\b`), `${box.box}: ${sum} cards in the record`);
    assert.match(box.copies.counted, new RegExp(`: ${sum} (Critter & Construction |Extra! Extra! )?cards$`), `${box.box}: what the page says of the count`);
  }
  assert.deepEqual(record.boxes.filter((box) => box.copies).map((box) => [box.box, box.copies.sum]), [['pearlbrook', 20], ['newleaf', 59], ['extra-extra', 15]]);
  // The page says it of a box that has the sum, and of no other (Site.tsx), in the record's numbers.
  const page = text('src/game/Site.tsx');
  assert.ok(
    page.includes("{box.copies ? (\n              <span data-players-adds>\n                {t('es.gap')}\n                {say('es.players.adds', { sum: box.copies.sum, counted: apart(t, box.copies.counted) })}\n              </span>\n            ) : null}"),
    'Site.tsx says the sum where the record has it',
  );
  const texts = game.texts.en;
  assert.match(texts['es.players.adds'], /add up to \{sum\}, as many cards as the publisher's rulebook counts for the box \(\{counted\}\)\./);
  // A box of which the lists agree on a part of the cards alone is named with both numbers of the
  // record, wherever the page names the boxes: the name by itself would say of every card of the box
  // what holds for some.
  assert.deepEqual(record.boxes.filter((box) => box.cards < box.entries).map((box) => [box.box, box.cards, box.entries]), [['legends', 10, 20]]);
  assert.equal(texts['es.players.box.part'], '{cards} of the {entries} cards of {box}');
  assert.equal(texts['es.players.box.of'], '{cards} of its {entries} cards');
  assert.ok(
    page.includes("box.cards < box.entries ? say('es.players.box.part', { cards: box.cards, entries: box.entries, box: t(`value.box.${box.box}`) }) : t(`value.box.${box.box}`);"),
    'Site.tsx names a box with both numbers where a part of it has values',
  );
  assert.ok(page.includes('const boxes = PLAYERS_BOXES.map((box) => playersBox(said, box));'), 'the credits page names the boxes that way');
  assert.equal(page.split('t(`value.box.${box.box}`)').length - 1, 3, 'Site.tsx: a box of these values by its name alone, outside that rule and the head of its own line');
  // The note on what is missing names no box: it counts the cards and leaves the boxes to the credits page.
  assert.doesNotMatch(texts['es.missing.players'], /\{boxes\}/);
  assert.ok(
    page.includes("{box.cards < box.entries ? (\n              <span data-players-part>\n                {t('es.list')}\n                {say('es.players.box.of', { cards: box.cards, entries: box.entries })}\n              </span>\n            ) : null}"),
    'the line of such a box on the credits page says both numbers',
  );
  for (const key of Object.keys(texts).filter((name) => name.startsWith('es.players.') || name === 'es.missing.players')) {
    assert.doesNotMatch(texts[key], /\d/, `${key}: a number written into the words`);
  }
});

test('the mark is the owner\'s words, and no value is shown without it', () => {
  const texts = game.texts.en;
  assert.equal(texts['es.players.mark'], "from players' card lists (two agree)");
  const face = text('src/game/CardFace.tsx');
  // The record is read in one place of the card, and each of its uses there has the mark: the heading
  // of the list under an opened card, which is the link to the credits, and the asterisk in the list.
  assert.equal(face.split('playersOf(').length - 1, 2, 'CardFace.tsx reads the record for a card of the list and for an opened card');
  assert.ok(
    face.includes("<a {...toPlayersLists()} data-players-link>\n          <span>\n            <span aria-hidden=\"true\">* </span>\n            {t('es.players.mark')}\n          </span>\n        </a>"),
    'the mark under an opened card is the link to the credits page, with the asterisk of the list before its words',
  );
  assert.ok(face.includes("<Marked words={t('es.players.mark')} />"), 'the colour in a card of the list has the mark');
  assert.ok(face.includes("aria-label={`${t('es.labelled', { label: t('card.points') })}${players.points.is}${t('es.list')}${t('es.players.mark')}`}"), 'the points in a card of the list say the mark');
  // In English that reads "Points: 3, from players' card lists (two agree)": the marks between the words are the table's.
  assert.deepEqual([game.texts.en['es.labelled'], game.texts.en['es.list']], ['{label}: ', ', ']);
  // The asterisk shows nothing under a pointer: the link that opens a card lies over the whole of it,
  // so a `title` on the asterisk would be words that nobody is shown.
  assert.doesNotMatch(face, /data-players-mark[^>]*\btitle=|\btitle=[^>]*data-players-mark/, 'CardFace.tsx: a title on the asterisk');
  // What the asterisk stands for is said in a line under the list, in the kit's place for a part there:
  // the asterisk with the mark's words, as the same link, while the list holds a card that has one.
  const parts = text('src/game/parts.tsx');
  assert.match(parts, /\n {2}belowList: Starred,\n/);
  assert.ok(parts.includes('if (!cards.some((card) => starredInList(card.id))) return null;'), 'parts.tsx: the line stands under a list that has an asterisk, and under no other');
  assert.ok(
    parts.includes("<p className=\"es-starred\" data-players-starred>\n      <a {...toPlayersLists()}>\n        <span>\n          <span aria-hidden=\"true\">* </span>\n          {t('es.players.mark')}\n        </span>\n      </a>\n    </p>"),
    'parts.tsx: the line is the asterisk and the mark, as the link to the credits page',
  );
  // A card of the list has the asterisk after its colour and after its points, and the line goes by those two.
  assert.ok(text('src/game/players.ts').includes('return values !== undefined && (values.colour !== undefined || values.points !== undefined);'));
  assert.deepEqual(record.cards.filter((card) => card.colour === undefined && card.points === undefined).map((card) => card.id), [], 'a card with values and no asterisk in the list');
  // The page gets the values, the lists and the boxes by name, and nothing else of the record.
  assert.match(text('src/game/players.ts'), /\nimport \{ boxes, cards, lists \} from '\.\.\/\.\.\/data\/players\.json';\n/);
  // The link leads to the paragraph of the credits page, which the address names.
  const site = text('src/game/Site.tsx');
  assert.ok(site.includes("const PLAYERS_ID = 'players-lists';"));
  assert.ok(site.includes("export const toPlayersLists = () => inApp(playersHref, () => (tell('credits-players'), ask(PLAYERS_ID)));"));
  // The entries, the filters and the orders have none of these values: data/cards.json is the publisher's documents'.
  for (const card of record.cards) {
    const entry = entryOf.get(card.id);
    for (const field of Object.keys(card).filter((key) => key !== 'id')) assert.ok(entry.unknown.includes(FIELDS[field]), `${card.id}: the entry names its ${field} as left out`);
  }
});

test('the page and the repository say what the values are: facts from four lists, named with their licences, and no text or code of them', () => {
  const texts = game.texts.en;
  assert.match(texts['es.players.about'], /These are facts taken from the lists, and a value is shown only where two lists that do not copy one another say the same\. It is marked “\{mark\}”: under an opened card in those words, in a list of cards with an asterisk \(\*\)\. The lists:$/);
  // The sentence stands by itself on the credits page: it says which boxes, not "other" ones.
  assert.match(texts['es.players.about'], /For cards of boxes beyond the base game \(\{boxes\}\) the site shows such a value from card lists made by players\./);
  assert.match(texts['es.players.about'], /are not in the publisher's documents this site is made from/);
  assert.equal(texts['es.players.taken'], 'No text and no code was taken from them.');
  assert.equal(texts['es.players.licence'], 'Licence: {licence}.');
  assert.equal(texts['es.players.licence.none'], 'No licence stated.');
  for (const list of record.lists) assert.ok(texts[`es.players.what.${list.what}`], `${list.repository}: what the list is`);
  assert.match(
    texts['es.missing.players'],
    /^For \{cards\} critters and constructions of other boxes the site shows some of these values all the same, from card lists made by players: only where two lists that do not copy one another say the same, and marked “\{mark\}”, in a list with an asterisk \(\*\)\. They are not in the search or the filters; the credits page names the lists and the boxes\.$/,
  );
  assert.match(texts['credits.intro'], /After them stand the card lists made by players that some printed values of cards beyond the base game are from\.$/);

  // NOTICE names each list with its licence, and says what was taken.
  const notice = plain('NOTICE');
  for (const [repository, licence] of Object.entries(LISTS)) assert.ok(notice.includes(`${repository} (${licence ?? 'no licence stated'})`), `NOTICE: ${repository}`);
  assert.ok(notice.includes('These are facts taken from the lists: no text and no code of them is in this repository'), 'NOTICE: what was taken');
  assert.ok(notice.includes('data/players.json has each value with the lists that state it'), 'NOTICE: the record');
  // README.md and CLAUDE.md give the numbers of the record, and name the four.
  const { cards: count, values: all, byField, withTheTypedOutRulebook: withRulebook } = record.sums;
  const boxes = record.boxes.length;
  // The count of the publisher's rulebook for each box whose numbers of cards in the deck are shown.
  const sums = record.boxes.filter((box) => box.copies).map((box) => `${box.copies.sum} for ${texts[`value.box.${box.box}`]}`).join(', ');
  for (const file of ['README.md', 'CLAUDE.md']) {
    const words = plain(file);
    assert.ok(words.includes(`${all} values on ${count} entries`), `${file}: ${all} values on ${count} entries`);
    // Wherever the file counts the values, the numbers are the record's: a number of another count in one place fails.
    const counts = [...words.matchAll(/(\d+) values on (\d+) (?:entries|cards)/g)].map((found) => `${found[1]} values on ${found[2]}`);
    assert.deepEqual([...new Set(counts)], [`${all} values on ${count}`], `${file}: the values and the entries, wherever it counts them`);
    assert.ok(words.includes(sums), `${file}: ${sums}`);
    for (const repository of Object.keys(LISTS)) assert.ok(words.includes(repository), `${file}: ${repository}`);
    assert.ok(words.includes("from players' card lists (two agree)"), `${file}: the mark`);
  }
  assert.equal(boxes, 5);
  // README.md counts the values by their kind.
  assert.ok(
    plain('README.md').includes(
      `the card colour of ${byField.colour}, the base points of ${byField.points}, Unique or Common for ${byField.unique}, the number of cards in the deck for ${byField.copies}, the cost of ${byField.cost}, and for ${byField.base} cards of Legends`,
    ),
    'README.md: the values by their kind',
  );
  assert.ok(plain('CLAUDE.md').includes(`six; with the typed-out rulebook as a witness the rule gives ${withRulebook} values`), 'CLAUDE.md: the number with the typed-out rulebook');
  // Both files say how the mark stands in a list: an asterisk, with the line under the list for what it
  // stands for. Neither has words shown at the asterisk under a pointer: the card's link lies over it.
  assert.ok(plain('README.md').includes('In a list of cards the mark is an asterisk after the value, and a line under the list says what it stands for.'), 'README.md: the mark in a list');
  assert.ok(plain('CLAUDE.md').includes("A pointer and a finger are shown nothing there: the link that opens a card lies over the whole of it, so a press on the asterisk opens the card, and a `title` on it would be shown to nobody."), 'CLAUDE.md: the asterisk under a pointer');
  assert.ok(plain('CLAUDE.md').includes('in one line under a list that holds such a value (`Starred` in `parts.tsx`, the kit\'s place `belowList`)'), 'CLAUDE.md: the line under the list');
  for (const file of ['README.md', 'CLAUDE.md', 'src/game/CardFace.tsx', 'e2e/players.spec.ts']) {
    assert.doesNotMatch(plain(file), /(?:screen reader|asterisk)[^.]{0,80}\band under the pointer\b/, `${file}: words at the asterisk under a pointer`);
  }
  // Both say which part of Legends and More Legends has values, in the record's numbers.
  const legends = record.boxes.find((box) => box.box === 'legends');
  assert.ok(plain('CLAUDE.md').includes(`"${legends.cards} of the ${legends.entries} cards of ${texts['value.box.legends']}"`), 'CLAUDE.md: the box named in part');
  // No file of the site names a list's file by a line of it, or holds one: the record names the file and the commit.
  for (const file of ['data/players.json', 'src/game/import-players.mjs', 'src/game/players.ts', 'src/game/agreed.ts']) {
    assert.doesNotMatch(text(file), /\bline \d+|raw\.githubusercontent\.com/, `${file}: a place in a list's file`);
  }
});

const comparison = process.env.PLAYERS_COMPARISON;
test('with the comparison at hand: the record is what the rule gives of it', { skip: comparison ? false : 'set PLAYERS_COMPARISON to the comparison\'s file' }, () => {
  // The import works every mark out by the rule, holds it to the comparison's own, names the values that
  // need the typed-out rulebook, and here writes nothing: it fails when the record is another.
  const said = execFileSync(process.execPath, [path.join(root, 'src/game/import-players.mjs'), comparison, '--check'], { encoding: 'utf8' });
  assert.match(said, new RegExp(`^${record.sums.values} values on ${record.sums.cards} cards `));
  assert.equal(createHash('sha256').update(readFileSync(comparison)).digest('hex'), record.comparison, 'the comparison the record was written from');
});
