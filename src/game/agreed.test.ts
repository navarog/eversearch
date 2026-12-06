import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needs, verdict, witnesses, written, type PlayersList, type Statement } from './agreed.ts';

// Four lists as the site counts them: three authors' lists, a second list of the first author, and one
// list that is not counted for the cost. The typed-out rulebook is none of them.
const LISTS: PlayersList[] = [
  { repository: 'ada/score', by: 'ada' },
  { repository: 'ben/game', by: 'ben' },
  { repository: 'cy/game', by: 'cy', notFor: ['cost'] },
  { repository: 'ada/sheet', by: 'ada' },
];
const RULEBOOK = 'a typed-out rulebook';
const says = (list: string, value: unknown): Statement => ({ list, value });

test('two lists of two authors that state the same are a value, with the lists in the site\'s order', () => {
  assert.deepEqual(verdict('colour', [says('ben/game', 'blue'), says('ada/score', 'blue')], LISTS), { agreed: true, value: 'blue', lists: ['ada/score', 'ben/game'] });
  // Three that agree are a value as well, and each is named once.
  assert.deepEqual(verdict('points', [says('ada/score', 2), says('ben/game', 2), says('cy/game', 2)], LISTS), { agreed: true, value: 2, lists: ['ada/score', 'ben/game', 'cy/game'] });
  // A number that is 0 is a value like any other.
  assert.equal(verdict('points', [says('ada/score', 0), says('ben/game', 0)], LISTS).agreed, true);
});

test('one list alone is no value', () => {
  assert.deepEqual(verdict('colour', [says('ada/score', 'blue')], LISTS), { agreed: false, why: 'one witness' });
  assert.deepEqual(verdict('colour', [], LISTS), { agreed: false, why: 'no witness' });
});

test('a typed-out rulebook is no witness: with one list beside it the value has one source, and the rule names such a value', () => {
  const stated = [says('ada/score', 'Inn'), says(RULEBOOK, 'Inn')];
  assert.deepEqual(verdict('pairing', stated, LISTS), { agreed: false, why: 'one witness' });
  assert.deepEqual(witnesses('pairing', stated, LISTS), [stated[0]]);
  assert.equal(needs('pairing', stated, LISTS, RULEBOOK), true, 'it would be on if the rulebook counted');
  // The rulebook alone is nothing, and would not be a value if it counted either.
  assert.deepEqual(verdict('pairing', [says(RULEBOOK, 'Inn')], LISTS), { agreed: false, why: 'no witness' });
  assert.equal(needs('pairing', [says(RULEBOOK, 'Inn')], LISTS, RULEBOOK), false);
  // A value two lists agree on needs nothing more, whatever the rulebook says.
  assert.equal(needs('pairing', [says('ada/score', 'Inn'), says('ben/game', 'Inn'), says(RULEBOOK, 'Inn')], LISTS, RULEBOOK), false);
  // And the rulebook does not take a value off that two lists agree on: it is no witness either way.
  assert.equal(verdict('pairing', [says('ada/score', 'Inn'), says('ben/game', 'Inn'), says(RULEBOOK, 'Farm')], LISTS).agreed, true);
  // Nor does it make a value of one that a list states otherwise.
  assert.equal(needs('pairing', [says('ada/score', 'Inn'), says('ben/game', 'Farm'), says(RULEBOOK, 'Inn')], LISTS, RULEBOOK), false);
});

test('two lists of one author are one witness', () => {
  assert.deepEqual(verdict('copies', [says('ada/score', 3), says('ada/sheet', 3)], LISTS), { agreed: false, why: 'one witness' });
  // With a second author they are a value, and both of the first author's lists are named.
  assert.deepEqual(verdict('copies', [says('ada/score', 3), says('ada/sheet', 3), says('ben/game', 3)], LISTS), { agreed: true, value: 3, lists: ['ada/score', 'ben/game', 'ada/sheet'] });
});

test('a list is no witness for a field it is not counted for', () => {
  assert.deepEqual(verdict('cost', [says('ada/score', { twig: 2 }), says('cy/game', { twig: 2 })], LISTS), { agreed: false, why: 'one witness' });
  // What it says there does not take a value off either.
  assert.equal(verdict('cost', [says('ada/score', { twig: 2 }), says('ben/game', { twig: 2 }), says('cy/game', { twig: 5 })], LISTS).agreed, true);
  // For every other field it is a witness.
  assert.equal(verdict('colour', [says('ada/score', 'tan'), says('cy/game', 'tan')], LISTS).agreed, true);
});

test('witnesses that differ leave the value off, however many of them agree', () => {
  assert.deepEqual(verdict('colour', [says('ada/score', 'tan'), says('ben/game', 'green')], LISTS), { agreed: false, why: 'the witnesses differ' });
  assert.deepEqual(verdict('colour', [says('ada/score', 'tan'), says('ben/game', 'tan'), says('cy/game', 'green')], LISTS), { agreed: false, why: 'the witnesses differ' });
  // The typed-out rulebook does not settle it.
  assert.equal(needs('colour', [says('ada/score', 'tan'), says('ben/game', 'green'), says(RULEBOOK, 'tan')], LISTS, RULEBOOK), false);
});

test('a value is the same whatever the order it is written in', () => {
  assert.equal(written({ twig: 2, pebble: 1 }), written({ pebble: 1, twig: 2 }));
  assert.notEqual(written({ twig: 2, pebble: 1 }), written({ twig: 1, pebble: 2 }));
  assert.notEqual(written({}), written(null));
  assert.notEqual(written(1), written('1'));
  assert.equal(verdict('cost', [says('ada/score', { twig: 2, pebble: 1 }), says('ben/game', { pebble: 1, twig: 2 })], LISTS).agreed, true);
  assert.equal(verdict('cost', [says('ada/score', {}), says('ben/game', {})], LISTS).agreed, true, 'a card that costs nothing');
});
