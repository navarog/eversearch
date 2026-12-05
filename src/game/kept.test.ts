import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_VIEW, type ViewState } from '../kit/core/view.ts';
import { START, START_VIEW, alone, arrival, boxesChosen, choiceOf, fromStorage, isStart, staying, toStorage, withChoice, type Boxes, type Kept } from './kept.ts';

// The boxes of each game, as bridge.ts reads them from the entries: Everdell has many, the others one.
const boxes: Boxes = { everdell: ['base', 'pearlbrook', 'bellfaire', 'promo'], duo: ['duo'], emerland: ['emerland'] };
const view = (chips: Record<string, string[]> = {}, more: Partial<ViewState> = {}): ViewState => ({ ...EMPTY_VIEW, ...more, chips });
const BASE: Kept = { game: 'everdell', boxes: ['base'] };
const DUO: Kept = { game: 'duo', boxes: [] };
/** An arrival at a list, new, with nothing kept and no choice for a first visit, unless said otherwise. */
const arrive = (at: Partial<Parameters<typeof arrival>[0]> = {}) => arrival({ page: 'list', view: EMPTY_VIEW, fresh: true, kept: null, first: null, boxes, ...at });

test('the start is Everdell with the base game, and its view holds nothing else', () => {
  assert.deepEqual(START, { game: 'everdell', boxes: ['base'] });
  assert.deepEqual(START_VIEW, { ...EMPTY_VIEW, chips: { game: ['everdell'], box: ['base'] } });
});

test('what an address names: a game with its boxes, all three games, or nothing', () => {
  assert.equal(choiceOf(EMPTY_VIEW, boxes), null);
  assert.equal(choiceOf(view({ kind: ['critter'] }, { q: 'farm', sort: 'kind' }), boxes), null, 'a search, a filter and an order name no game');
  assert.deepEqual(choiceOf(view({ game: ['everdell'] }), boxes), { game: 'everdell', boxes: [] }, 'a game alone is the game with every box');
  assert.deepEqual(choiceOf(view({ game: ['everdell'], box: ['base', 'bellfaire'] }), boxes), { game: 'everdell', boxes: ['base', 'bellfaire'] });
  assert.deepEqual(choiceOf(view({ game: ['duo'] }), boxes), { game: 'duo', boxes: [] });
});

test('a box names its game, and a box of another game is no box of this one', () => {
  assert.deepEqual(choiceOf(view({ box: ['pearlbrook'] }), boxes), { game: 'everdell', boxes: ['pearlbrook'] });
  assert.deepEqual(choiceOf(view({ game: ['duo'], box: ['base'] }), boxes), { game: 'duo', boxes: [] }, 'Duo has no base game');
  assert.deepEqual(choiceOf(view({ box: ['duo'] }), boxes), { game: 'duo', boxes: [] }, 'a game of one box has no boxes to choose');
  assert.deepEqual(choiceOf(view({ box: ['duo', 'base'] }), boxes), { game: 'duo', boxes: [] }, 'the first box says which game');
});

test('more than one game is all three, and all three have no boxes', () => {
  assert.deepEqual(choiceOf(view({ game: ['everdell', 'duo', 'emerland'] }), boxes), { game: null, boxes: [] });
  assert.deepEqual(choiceOf(view({ game: ['everdell', 'duo'] }), boxes), { game: null, boxes: [] });
  assert.deepEqual(choiceOf(view({ game: ['everdell', 'duo', 'emerland'], box: ['base'] }), boxes), { game: null, boxes: [] });
});

test('a view is given a choice: its game and boxes change, what else it asks stays', () => {
  const asked = view({ kind: ['critter'], box: ['promo'] }, { q: 'farm', sort: 'kind' });
  assert.deepEqual(withChoice(asked, BASE), view({ kind: ['critter'], box: ['base'], game: ['everdell'] }, { q: 'farm', sort: 'kind' }));
  assert.deepEqual(withChoice(asked, DUO), view({ kind: ['critter'], game: ['duo'] }, { q: 'farm', sort: 'kind' }), 'no boxes: the box of the view goes');
  assert.deepEqual(withChoice(EMPTY_VIEW, { game: null, boxes: [] }), view({ game: ['everdell', 'duo', 'emerland'] }), 'all three are named, one by one');
  assert.deepEqual(asked.chips, { kind: ['critter'], box: ['promo'] }, 'the view that was handed over is not changed');
});

test('arrival at the plain address with nothing kept: what a first visit is to show, and with no such choice the address as it is', () => {
  assert.equal(arrive(), null, 'no choice for a first visit: the plain address stays, and shows all three');
  assert.deepEqual(arrive({ first: START }), START_VIEW);
  assert.deepEqual(arrive({ first: START, view: view({ kind: ['critter'] }, { q: 'farm' }) }), view({ kind: ['critter'], game: ['everdell'], box: ['base'] }, { q: 'farm' }), 'what the address asks stays');
});

test('arrival at an address that names no game: what is kept, before what a first visit shows', () => {
  assert.deepEqual(arrive({ kept: DUO }), view({ game: ['duo'] }));
  assert.deepEqual(arrive({ kept: DUO, first: START }), view({ game: ['duo'] }));
  assert.deepEqual(arrive({ kept: { game: 'everdell', boxes: ['base', 'pearlbrook'] } }), view({ game: ['everdell'], box: ['base', 'pearlbrook'] }));
  assert.deepEqual(arrive({ kept: BASE, view: view({ kind: ['forest'] }, { q: 'inn', sort: 'kind' }) }), view({ kind: ['forest'], game: ['everdell'], box: ['base'] }, { q: 'inn', sort: 'kind' }));
});

test('arrival at an address that names a game or a box: what the address says, whatever is kept', () => {
  for (const kept of [null, DUO, BASE]) {
    for (const first of [null, START]) {
      const told = { kept, first };
      assert.equal(arrive({ ...told, view: view({ game: ['emerland'] }) }), null);
      assert.equal(arrive({ ...told, view: view({ game: ['everdell'] }) }), null, 'Everdell alone is Everdell with every box: no kept box is added');
      assert.equal(arrive({ ...told, view: view({ game: ['everdell'], box: ['pearlbrook'], kind: ['critter'] }) }), null);
      assert.equal(arrive({ ...told, view: view({ game: ['everdell', 'duo', 'emerland'] }) }), null, 'all three, named');
      // What an address means is written into it: the game of a box, all three for more than one game.
      assert.deepEqual(arrive({ ...told, view: view({ box: ['pearlbrook'] }) }), view({ box: ['pearlbrook'], game: ['everdell'] }));
      assert.deepEqual(arrive({ ...told, view: view({ game: ['duo'], box: ['base'] }) }), view({ game: ['duo'] }));
      assert.deepEqual(arrive({ ...told, view: view({ game: ['duo', 'everdell'] }, { q: 'farm' }) }), view({ game: ['everdell', 'duo', 'emerland'] }, { q: 'farm' }));
    }
  }
});

test('a reload and a return to an entry of the history show what the address says: nothing kept is put into it', () => {
  assert.equal(arrive({ fresh: false, kept: DUO, first: START }), null);
  assert.equal(arrive({ fresh: false, kept: BASE, view: view({ kind: ['critter'] }) }), null);
  assert.equal(arrive({ fresh: false, page: 'card', kept: DUO, card: { game: 'everdell', box: 'base' } }), null);
  // What an address means is still written into it.
  assert.deepEqual(arrive({ fresh: false, view: view({ box: ['promo'] }) }), view({ box: ['promo'], game: ['everdell'] }));
});

test('an entry opened by its address stands in a list that holds it: the kept one where it does, else its own game with every box', () => {
  const farm = { game: 'everdell', box: 'base' } as const;
  const ferry = { game: 'everdell', box: 'pearlbrook' } as const;
  const onCard = (at: Partial<Parameters<typeof arrival>[0]>) => arrive({ page: 'card', ...at });
  assert.equal(onCard({ card: farm }), null, 'nothing kept and no choice for a first visit: the address stays');
  assert.deepEqual(onCard({ card: farm, first: START }), START_VIEW);
  assert.deepEqual(onCard({ card: ferry, first: START }), view({ game: ['everdell'] }), 'the base game does not hold it');
  assert.deepEqual(onCard({ card: farm, kept: BASE }), START_VIEW);
  assert.deepEqual(onCard({ card: ferry, kept: BASE }), view({ game: ['everdell'] }));
  assert.deepEqual(onCard({ card: ferry, kept: { game: 'everdell', boxes: [] } }), view({ game: ['everdell'] }));
  assert.deepEqual(onCard({ card: farm, kept: DUO }), view({ game: ['everdell'] }), 'another game is kept: the entry stands in its own');
  assert.deepEqual(onCard({ card: { game: 'duo', box: 'duo' }, kept: DUO, view: view({}, { q: 'farm' }) }), view({ game: ['duo'] }, { q: 'farm' }));
  assert.equal(onCard({ kept: DUO }), null, 'an address of no entry is left alone');
  assert.equal(onCard({ card: farm, kept: DUO, view: view({ game: ['duo'] }) }), null, 'an address that names a game says where the entry stands');
});

test('a page without a list is no arrival at one', () => {
  assert.equal(arrive({ page: 'other', kept: DUO, first: START }), null);
  assert.equal(arrive({ page: 'other', view: view({ box: ['base'] }) }), null);
});

test('in the site, a list whose address names no game keeps the game and the boxes of the list before it', () => {
  const cleared = view({}, { sort: 'kind' });
  assert.deepEqual(staying(cleared, BASE, boxes), view({ game: ['everdell'], box: ['base'] }, { sort: 'kind' }));
  assert.deepEqual(staying(EMPTY_VIEW, DUO, boxes), view({ game: ['duo'] }));
  assert.deepEqual(staying(EMPTY_VIEW, { game: null, boxes: [] }, boxes), view({ game: ['everdell', 'duo', 'emerland'] }), 'all three that were named stay named');
  assert.equal(staying(EMPTY_VIEW, null, boxes), null, 'the list before named no game: this one names none');
  assert.equal(staying(view({ game: ['emerland'] }), BASE, boxes), null, 'an address that names a game is what it says');
  assert.equal(staying(view({ box: ['promo'] }), DUO, boxes), null);
});

test('the visitor chose boxes when, on the list, the boxes of a game changed and no other filter did', () => {
  const base = view({ game: ['everdell'], box: ['base'] });
  assert.deepEqual(boxesChosen('list', base, view({ game: ['everdell'], box: ['base', 'pearlbrook'] }), boxes), { game: 'everdell', boxes: ['base', 'pearlbrook'] });
  assert.deepEqual(boxesChosen('list', base, view({ game: ['everdell'] }), boxes), { game: 'everdell', boxes: [] }, 'the last box taken away: every box');
  assert.deepEqual(boxesChosen('list', view({ game: ['everdell'], kind: ['critter'] }, { q: 'farm' }), view({ game: ['everdell'], kind: ['critter'], box: ['promo'] }, { q: 'farm' }), boxes), { game: 'everdell', boxes: ['promo'] });
  // Words that were typed a moment before the box was pressed arrive in the address with it.
  assert.deepEqual(boxesChosen('list', base, view({ game: ['everdell'], box: ['promo'] }, { q: 'farm' }), boxes), { game: 'everdell', boxes: ['promo'] });
});

test('a list that only shows other boxes was not chosen: more than the boxes changed, another game, a list without a game', () => {
  const base = view({ game: ['everdell'], box: ['base'] });
  assert.equal(boxesChosen('list', base, base, boxes), null);
  assert.equal(boxesChosen('list', base, view({ game: ['everdell'], box: ['base'], kind: ['critter'] }), boxes), null, 'another filter: the boxes are as they were');
  assert.equal(boxesChosen('list', base, view({ game: ['everdell'], with: ['base-farm'] }), boxes), null, 'the boxes and "works with" at once: more than a press on a box changes');
  assert.equal(boxesChosen('list', base, view({ game: ['duo'] }), boxes), null, 'another game');
  assert.equal(boxesChosen('list', EMPTY_VIEW, base, boxes), null, 'from a list that named no game');
  assert.equal(boxesChosen('list', base, EMPTY_VIEW, boxes), null, 'to a list that names none');
  assert.equal(boxesChosen('list', view({ game: ['everdell', 'duo', 'emerland'] }), view({ game: ['everdell', 'duo', 'emerland'], kind: ['critter'] }), boxes), null, 'all three have no boxes');
});

test('boxes are pressed on the list alone: the same step from an entry\'s details is a link, and keeps nothing', () => {
  // Over a list of what works with critters, the link "Critters" in an entry's details leads to the game
  // with that list and no box: the two views are those of a box taken away in the filter panel.
  const before = view({ game: ['everdell'], box: ['base'], with: ['kind-critter'] });
  const after = view({ game: ['everdell'], with: ['kind-critter'] });
  assert.deepEqual(boxesChosen('list', before, after, boxes), { game: 'everdell', boxes: [] }, 'on the list: the box was taken away');
  assert.equal(boxesChosen('card', before, after, boxes), null, 'in the details of an entry no box can be pressed');
  assert.equal(boxesChosen('other', before, after, boxes), null, 'nor on a page without a list');
  assert.equal(boxesChosen('card', before, view({ game: ['everdell'], box: ['pearlbrook'], with: ['kind-critter'] }), boxes), null);
});

test('what is kept is read from two values of the storage, and anything that is no game or no box of the game is dropped', () => {
  assert.equal(fromStorage(null, null, boxes), null);
  assert.equal(fromStorage(null, 'base', boxes), null, 'boxes without a game');
  assert.equal(fromStorage('farshore', 'base', boxes), null, 'a game the site does not have');
  assert.deepEqual(fromStorage('everdell', null, boxes), { game: 'everdell', boxes: [] }, 'a game with no word of its boxes is the game with every box');
  assert.deepEqual(fromStorage('everdell', 'pearlbrook,base', boxes), { game: 'everdell', boxes: ['base', 'pearlbrook'] }, 'in the order of the filter');
  assert.deepEqual(fromStorage('everdell', 'base,duo,,nonsense', boxes), { game: 'everdell', boxes: ['base'] });
  assert.deepEqual(fromStorage('duo', 'base', boxes), { game: 'duo', boxes: [] });
  for (const kept of [BASE, DUO, { game: 'everdell', boxes: ['base', 'promo'] }] as Kept[]) {
    const { game, boxes: list } = toStorage(kept);
    assert.deepEqual(fromStorage(game, list, boxes), kept);
  }
  assert.deepEqual(toStorage(DUO), { game: 'duo', boxes: null }, 'no boxes: nothing is written for them');
});

test('the choice alone: a game and its boxes with no words and no other filter, in any order', () => {
  assert.equal(alone(view({ game: ['everdell'], box: ['base'] })), true);
  assert.equal(alone(view({ game: ['duo'] }, { sort: 'kind' })), true);
  assert.equal(alone(view({ game: ['duo'] }, { q: ' ' })), true);
  assert.equal(alone(view({ game: ['duo'] }, { q: 'farm' })), false);
  assert.equal(alone(view({ game: ['duo'], kind: ['critter'] })), false);
  assert.equal(alone(view({ game: ['duo'], with: ['kind-critter'] })), false);
  assert.equal(alone({ ...view({ game: ['duo'] }), toggles: { promo: true } }), false);
  assert.equal(alone({ ...view({ game: ['duo'] }), ranges: { points: [1, 2] } }), false);
});

test('the view is the start when it shows Everdell with the base game and nothing else, in the first order', () => {
  const is = (shown: ViewState) => isStart(shown, boxes, 'name');
  assert.equal(is(START_VIEW), true);
  assert.equal(is({ ...START_VIEW, sort: 'name' }), true, 'the first order, named');
  assert.equal(is({ ...START_VIEW, sort: 'kind' }), false);
  assert.equal(is({ ...START_VIEW, q: 'farm' }), false);
  assert.equal(is(view({ game: ['everdell'] })), false, 'every box');
  assert.equal(is(view({ game: ['everdell'], box: ['base', 'promo'] })), false);
  assert.equal(is(view({ game: ['everdell'], box: ['base'], kind: ['critter'] })), false);
  assert.equal(is(view({ box: ['base'] })), true, 'the base game names Everdell');
  assert.equal(is(EMPTY_VIEW), false);
});
