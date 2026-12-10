/**
 * What an entry shows for a picture (shows.ts): every branch of the rule, with records made up here.
 *
 * The site's own records are held by the data tests (test/ai.test.mjs); nothing here reads a file.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baseOf, recordsOf, shows, type Entry } from './shows.ts';

const card = (id: string, game: string, box: string, kind: string): Entry => ({ id, game, box, kind });

const CASTLE = card('base:castle', 'everdell', 'base', 'construction');
const CLOCK_TOWER = card('base:clock-tower', 'everdell', 'base', 'construction');
const KING = card('base:king', 'everdell', 'base', 'critter');
const DUO_CASTLE = card('duo:castle', 'duo', 'duo', 'construction');
const DUO_CLOCKTOWER = card('duo:clocktower', 'duo', 'duo', 'construction');
const EMERLAND_KING = card('emerland:king', 'emerland', 'emerland', 'city');
const PIRATE_SHIP = card('pearlbrook:pirate-ship', 'everdell', 'pearlbrook', 'construction');
const DUO_PIRATE_SHIP = card('duo:pirate-ship', 'duo', 'duo', 'construction');
const FERRY = card('pearlbrook:ferry', 'everdell', 'pearlbrook', 'construction');
const BRIDGE = card('legends:bridge-of-the-sky', 'everdell', 'legends', 'construction');
const FOREST = card('forest:three-berries', 'everdell', 'base', 'forest');
const EVENT = card('special-event:castle', 'everdell', 'base', 'special-event');
const CARDS = [CASTLE, CLOCK_TOWER, KING, DUO_CASTLE, DUO_CLOCKTOWER, EMERLAND_KING, PIRATE_SHIP, DUO_PIRATE_SHIP, FERRY, BRIDGE, FOREST, EVENT];

const SAME = [{ entry: 'duo:clocktower', base: 'base:clock-tower' }];
const AI = { 'pearlbrook:pirate-ship': 'pirate-ship', 'duo:pirate-ship': 'pirate-ship' };

const records = (given: Partial<Parameters<typeof recordsOf>[0]> = {}) =>
  recordsOf({ cards: CARDS, prints: { same: SAME, own: [], checks: [] }, ai: AI, artShown: true, aiShown: true, ...given });

test('one of the 48 shows the printed card, whatever the records hold for it and with either setting off', () => {
  for (const one of [CASTLE, CLOCK_TOWER, KING]) {
    assert.deepEqual(shows(one, records()), { as: 'printed' });
    assert.deepEqual(shows(one, records({ artShown: false, aiShown: false })), { as: 'printed' });
    // A list that names a model's picture for a base card is not followed.
    assert.deepEqual(shows(one, records({ ai: { ...AI, [one.id]: 'planted' } })), { as: 'printed' });
    assert.equal(baseOf(one, records()), undefined, 'one of the 48 carries no other card\'s name');
  }
});

test('an entry whose name is on the list shows its picture, and the two entries of one name show the same one', () => {
  assert.deepEqual(shows(PIRATE_SHIP, records()), { as: 'ai', picture: 'pirate-ship' });
  assert.deepEqual(shows(DUO_PIRATE_SHIP, records()), { as: 'ai', picture: 'pirate-ship' });
});

test('a name without a picture is words: a card of an expansion, a forest location, an event that shares a base card\'s id part', () => {
  for (const one of [FERRY, BRIDGE, FOREST, EVENT]) assert.deepEqual(shows(one, records()), { as: 'words' }, one.id);
  // The id part of a base card names a base card for an entry of Duo or Emerland, and for no entry of Everdell.
  assert.equal(baseOf(EVENT, records()), undefined);
  // A list with no picture at all: every entry beyond the 48 is words.
  for (const one of CARDS) assert.deepEqual(shows(one, records({ ai: {} })), CARDS.indexOf(one) < 3 ? { as: 'printed' } : { as: 'words' }, one.id);
});

test('with the setting for a model\'s pictures off, a listed entry is words, and the 48 are as they were', () => {
  const off = records({ aiShown: false });
  assert.deepEqual(shows(PIRATE_SHIP, off), { as: 'words' });
  assert.deepEqual(shows(DUO_PIRATE_SHIP, off), { as: 'words' });
  assert.deepEqual(shows(CASTLE, off), { as: 'printed' });
});

test('an entry with a base card\'s name: its own printed art first, the base card\'s by a check second, else words', () => {
  for (const one of [DUO_CASTLE, EMERLAND_KING]) {
    const base = one === DUO_CASTLE ? 'base:castle' : 'base:king';
    assert.equal(baseOf(one, records()), base);
    // With neither on record: words.
    assert.deepEqual(shows(one, records()), { as: 'words' });
    // With a check on record: the base card's art.
    const checked = { same: SAME, own: [], checks: [{ entry: one.id, base }] };
    assert.deepEqual(shows(one, records({ prints: checked })), { as: 'base', of: base });
    // With an own print on record: that, also where a check is on record too.
    const own = { same: SAME, own: [{ entry: one.id, file: 'own-733.webp' }], checks: [{ entry: one.id, base }] };
    assert.deepEqual(shows(one, records({ prints: own })), { as: 'own', file: 'own-733.webp' });
    assert.deepEqual(shows(one, records({ prints: { ...own, checks: [] } })), { as: 'own', file: 'own-733.webp' });
    // A check that names another card than the one whose name the entry carries is not followed.
    assert.deepEqual(shows(one, records({ prints: { same: SAME, own: [], checks: [{ entry: one.id, base: 'base:clock-tower' }] } })), { as: 'words' });
    // The art of a printed card goes with the switch for the cards' art.
    assert.deepEqual(shows(one, records({ prints: own, artShown: false })), { as: 'words' });
    assert.deepEqual(shows(one, records({ prints: checked, artShown: false })), { as: 'words' });
  }
});

test('the Clocktower is a base card by its line of the record, and is held as the others are', () => {
  assert.equal(baseOf(DUO_CLOCKTOWER, records()), 'base:clock-tower');
  assert.deepEqual(shows(DUO_CLOCKTOWER, records()), { as: 'words' });
  const checked = { same: SAME, own: [], checks: [{ entry: 'duo:clocktower', base: 'base:clock-tower' }] };
  assert.deepEqual(shows(DUO_CLOCKTOWER, records({ prints: checked })), { as: 'base', of: 'base:clock-tower' });
  const own = { same: SAME, own: [{ entry: 'duo:clocktower', file: 'own-733.webp' }], checks: [] };
  assert.deepEqual(shows(DUO_CLOCKTOWER, records({ prints: own })), { as: 'own', file: 'own-733.webp' });
  // Without the line its spelling names no base card, and nothing is guessed from it.
  const unnamed = records({ prints: { same: [], own: [], checks: [] } });
  assert.equal(baseOf(DUO_CLOCKTOWER, unnamed), undefined);
});

test('a picture planted on the list for an entry with a base card\'s name is never shown', () => {
  const planted = { ...AI, 'duo:castle': 'castle', 'emerland:king': 'king', 'duo:clocktower': 'clocktower' };
  for (const one of [DUO_CASTLE, EMERLAND_KING, DUO_CLOCKTOWER]) {
    assert.deepEqual(shows(one, records({ ai: planted })), { as: 'words' }, one.id);
    // Nor with a check on record: the base card's art is shown then, and not the model's picture.
    const base = baseOf(one, records())!;
    assert.deepEqual(shows(one, records({ ai: planted, prints: { same: SAME, own: [], checks: [{ entry: one.id, base }] } })), { as: 'base', of: base }, one.id);
    assert.deepEqual(shows(one, records({ ai: planted, artShown: false })), { as: 'words' }, one.id);
  }
});
