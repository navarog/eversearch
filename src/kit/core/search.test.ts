import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field, type AnyCard } from './define.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import { buildIndex, matchQuality, search, typoDistance, typoDistances } from './search.ts';

const index = buildIndex(fixtureCards, fixtureGame.fields, fixtureGame.icons);
const find = (query: string) => search(index, query).map((hit) => fixtureCards[hit.index]!.id);

test('an empty query finds nothing (the caller shows everything)', () => {
  assert.deepEqual(find(''), []);
  assert.deepEqual(find('   '), []);
});

test('a word finds the card, whatever the case', () => {
  assert.deepEqual(find('whistle'), ['f5']);
  assert.deepEqual(find('WHISTLE'), ['f5']);
});

test('a match in the name comes before a match in the text', () => {
  // "Hammer" is a name; "hammerhead" is in the text of the screwdriver.
  assert.deepEqual(find('hammer'), ['f1', 'f6']);
});

test('the start of a word is enough', () => {
  assert.deepEqual(find('whi'), ['f5']);
  assert.deepEqual(find('scr'), ['f6']);
});

test('a word inside a longer word is found', () => {
  assert.deepEqual(find('driver'), ['f6']);
});

test('accents do not matter, in the query or in the data', () => {
  assert.deepEqual(find('creme brulee'), ['f3']);
  assert.deepEqual(find('CRÈME'), ['f3']);
  assert.deepEqual(find('whístle'), ['f5']);
});

test('one typo is forgiven from four letters on', () => {
  assert.deepEqual(find('hamer'), ['f1', 'f6']);
  assert.deepEqual(find('wihstle'), ['f5']);
  assert.deepEqual(find('whistel'), ['f5']);
  assert.deepEqual(find('drun'), ['f4']);
});

test('two typos are forgiven in long words only', () => {
  assert.deepEqual(find('screwdirvr'), ['f6']);
  assert.deepEqual(find('bal'), ['f2', 'f7']);
  assert.deepEqual(find('bxl'), []);
});

test('a typo in a word that is still being typed is forgiven', () => {
  assert.deepEqual(find('screwdirv'), ['f6']);
});

test('every word of the query must match', () => {
  assert.deepEqual(find('ball'), ['f2', 'f7']);
  assert.deepEqual(find('ball rubber'), ['f2']);
  assert.deepEqual(find('ball hammer'), []);
});

test('an icon in the text is found by its name', () => {
  assert.deepEqual(find('coin'), ['f1', 'f4']);
  assert.deepEqual(find('star'), ['f2', 'f3']);
});

test('a field without a search weight is not searched', () => {
  // "Loud." is the note of the drum; notes are not searched.
  assert.deepEqual(find('loud'), []);
});

test('nonsense finds nothing', () => {
  assert.deepEqual(find('zzqxjv'), []);
});

test('typos are only forgiven when the word as typed matches nothing', () => {
  // "ball" is a word of two cards; it must not also bring "all" (one typo away).
  assert.deepEqual(find('ball'), ['f2', 'f7']);
  // "bqll" matches nothing as typed, so one typo is forgiven.
  assert.deepEqual(find('bqll'), ['f2', 'f7']);
  // "alll" is one typo from "all" and, as a beginning, from nothing else.
  assert.deepEqual(find('alll'), ['f5']);
});

test('typoDistance counts typos and gives up early', () => {
  assert.equal(typoDistance('lantern', 'lantern', 2), 0);
  assert.equal(typoDistance('lantren', 'lantern', 2), 1, 'a swap is one typo');
  assert.equal(typoDistance('lantrn', 'lantern', 2), 1);
  assert.equal(typoDistance('lanternn', 'lantern', 2), 1);
  assert.equal(typoDistance('lxntxrn', 'lantern', 2), 2);
  assert.equal(typoDistance('abcdefg', 'lantern', 2), 3, 'more than the limit is limit + 1');
  assert.equal(typoDistance('lantren', 'lanternlight', 1), 1, 'a typo in the start of a longer word');
  assert.equal(typoDistance('lantern', 'lan', 2), 3, 'a much shorter word never matches');
  // The typos to the best beginning of the word, and to the whole of it.
  assert.deepEqual(typoDistances('lantren', 'lantern', 2), [1, 1]);
  assert.deepEqual(typoDistances('lantren', 'lanternlight', 2), [1, 3]);
  assert.deepEqual(typoDistances('lantern', 'lanterns', 2), [0, 1]);
  assert.deepEqual(typoDistances('abcdefg', 'lantern', 2), [3, 3]);
});

test('matchQuality ranks the same word, a start, an inside', () => {
  const exact = matchQuality('lamp', 'lamp');
  const start = matchQuality('lamp', 'lamplight');
  const inside = matchQuality('lamp', 'streetlamp');
  assert.ok(exact > start && start > inside && inside > 0, `${exact} ${start} ${inside}`);
  assert.equal(matchQuality('lamp', 'lump'), 0);
  assert.equal(matchQuality('am', 'lamp'), 0, 'two letters are not looked for inside words');
});

// ---- the whole of a field, numbers, and what is found when nothing matches as typed

const fields = {
  id: field.id(),
  name: field.text({ search: 4 }),
  aka: field.text({ optional: true, search: 3 }),
  text: field.text({ optional: true, search: 2 }),
  number: field.text({ optional: true, search: 2 }),
  cost: field.number({ optional: true, search: 3 }),
  weight: field.number({ optional: true }),
};
const cards: AnyCard[] = [
  // Made up, like every name in the kit: each stands for a shape of name that real lists have.
  { id: 'sketch', name: 'Old Tallyman Sketch', text: 'A card to draw on. Worth 7 in the long game.' },
  { id: 'hand', name: 'Quay Hand', text: 'Works on the quay.', cost: 2 },
  { id: 'warden', name: 'Dusk Warden', aka: 'Tallyman', number: '007', cost: 3 },
  { id: 'quay', name: 'Quay', number: '010', cost: 3, weight: 5 },
  { id: 'route', name: 'Route 3', text: 'Pay 3 and take 10 steps.', number: '042', cost: 0 },
  { id: 'aburi', name: 'Aburi', number: '003' },
  { id: 'lobu', name: 'Lobu' },
  { id: 'gull', name: "Sholmere's Gull" },
  { id: 'shoal', name: 'Shoal' },
  { id: 'kite', name: 'Vane Kite', text: 'Aloft.' },
  { id: 'ember', name: 'Ember Reef' },
  { id: 'fog', name: 'Fogrise Reef' },
];
const own = buildIndex(cards, fields);
const ids = (query: string) => search(own, query).map((hit) => cards[hit.index]!.id);

test('a card of which a short field is the query, whole, comes before one that has the word among others', () => {
  // Another name of the card, whole, before a longer name with the word in it (which the weights alone put first).
  assert.deepEqual(ids('tallyman'), ['warden', 'sketch']);
  assert.deepEqual(ids('tallymn'), ['warden', 'sketch'], 'and with a typo');
  // The name that is the query before the name that begins with it, whatever the order of the data.
  assert.deepEqual(ids('quay'), ['quay', 'hand']);
  assert.deepEqual(ids('quay hand'), ['hand']);
  // The weights still say which field counts for more: a name with the word before a short text that is the word.
  const texts = buildIndex([{ id: 'net', name: 'Fly Net' }, { id: 'kite', name: 'Vane Kite', text: 'Fly.' }], fields);
  assert.deepEqual(search(texts, 'fly').map((hit) => hit.index), [0, 1]);
});

test('a number typed alone finds the card with that number, with or without the zeros in front', () => {
  // The number printed on the card (a text field), before the cards that say the digit somewhere.
  assert.equal(ids('7')[0], 'warden');
  assert.deepEqual(ids('7'), ['warden', 'sketch']);
  assert.equal(ids('007')[0], 'warden');
  assert.equal(ids('42')[0], 'route');
  assert.equal(ids('042')[0], 'route');
  assert.equal(ids('10')[0], 'quay', 'card 010, before the card whose text says 10');
  assert.deepEqual(ids('0042'), ['route'], 'more zeros than the data has');
  // Typed with some of its zeros, a number is looked for as it is typed first: the numbers that begin
  // so. The number without the zeros is tried only when nothing does.
  assert.equal(ids('07')[0], 'warden', 'no number begins with 07: card 007');
  const seventies = buildIndex([{ id: 'seven', name: 'Seven', number: '007' }, { id: 'seventy', name: 'Seventy', number: '070' }], fields);
  const found = (query: string) => search(seventies, query).map((hit) => hit.index);
  assert.deepEqual(found('07'), [1], 'card 070 begins with 07, and card 007 is not looked for');
  assert.deepEqual(found('7'), [0, 1], 'the digit alone: card 007 first, then the number with a 7 in it');
  assert.deepEqual(found('007'), [0]);
});

test('a number field with a search weight is searched by its digits; one without is not', () => {
  // Cost 3 (weight 3, the whole field) before the name with a 3 in it (weight 4, one word of two) and card 003.
  assert.deepEqual(ids('3'), ['warden', 'quay', 'route', 'aburi']);
  assert.equal(ids('0')[0], 'route', 'a cost of nothing is found as well, before the numbers that begin with a zero');
  assert.deepEqual(ids('5'), [], 'the weight is not searched');
  assert.deepEqual(ids('003'), ['aburi'], 'the number as it is printed on a card is that card');
  assert.deepEqual(ids('002'), ['hand'], 'zeros that no card has are left out: the card that costs 2');
});

test('a typo of a whole name comes before a typo of the beginning of a longer one', () => {
  assert.deepEqual(ids('labu'), ['lobu', 'aburi']);
  assert.deepEqual(ids('shoel'), ['shoal', 'gull']);
  // Still found while it is being typed.
  assert.deepEqual(ids('sholmre'), ['gull']);
});

test('words that are all found as typed are taken at their word: no name is looked for that they might be a typo of', () => {
  const pair: AnyCard[] = [
    { id: 'den', name: 'Cramped Den' },
    { id: 'tramp', name: 'Tramp' },
  ];
  const names = buildIndex(pair, fields);
  const found = (query: string) => search(names, query).map((hit) => pair[hit.index]!.id);
  // "ramp" is inside a word of both names, so it is found as typed and the order of the data stands.
  // (The whole name of the second is one letter away. Going through every name for that would cost
  // each search what a typo costs, to change the order among words found inside others.)
  assert.deepEqual(found('ramp'), ['den', 'tramp']);
  // A word that had to be forgiven still brings up the name it is a typo of, and the name typed whole leads.
  assert.deepEqual(found('trmap'), ['tramp']);
  assert.deepEqual(found('tramp'), ['tramp']);
});

test('two words of a name typed as one are found, when nothing matches as typed', () => {
  assert.deepEqual(ids('vanekite'), ['kite']);
  assert.deepEqual(ids('vanek'), ['kite'], 'while it is being typed');
  assert.deepEqual(ids('vanekte'), ['kite'], 'and with a typo');
  // They do not stand in the way of a typo: "rreef" is inside "emberreef", and means "reef".
  assert.deepEqual(ids('fogrise rreef'), ['fog']);
  assert.deepEqual(ids('rreef'), ['ember', 'fog']);
  // A long text is no name: its words are not looked for two as one.
  assert.deepEqual(ids('longgame'), []);
  assert.deepEqual(ids('long game'), ['sketch']);
});

test('one or two letters are looked for inside words only when they begin none', () => {
  assert.deepEqual(ids('bu'), ['aburi', 'lobu'], 'no word begins with "bu"');
  assert.deepEqual(ids('lo'), ['lobu', 'sketch'], '"Lobu" and "long" begin with "lo": "Aloft", which has it inside, does not count');
  assert.deepEqual(ids('zq'), []);
});
