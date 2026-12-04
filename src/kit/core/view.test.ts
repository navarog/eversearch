import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame, ChipsFilter } from './define.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import {
  EMPTY_VIEW,
  activeFilterCount,
  chosenCount,
  clearAll,
  effectiveSort,
  filterPanel,
  groupOpen,
  isEmptyView,
  prepare,
  runView,
  setRange,
  setToggle,
  toggleChip,
  type ViewState,
} from './view.ts';

const prepared = prepare(fixtureGame, fixtureCards);
const ids = (view: Partial<ViewState>) => runView(prepared, { ...EMPTY_VIEW, ...view }).cards.map((card) => card.id);
const counts = (view: Partial<ViewState>) => runView(prepared, { ...EMPTY_VIEW, ...view }).counts;
const filter = (id: string) => fixtureGame.filters.find((f) => f.id === id) as ChipsFilter;

test('no filters: every card, in the first sort order (name)', () => {
  assert.deepEqual(ids({}), ['f7', 'f3', 'f4', 'f1', 'f2', 'f6', 'f5']);
});

test('chips, many of, any: cards with one of the chosen values', () => {
  assert.deepEqual(ids({ chips: { kind: ['toy'] } }), ['f4', 'f2', 'f5']);
  assert.deepEqual(ids({ chips: { kind: ['toy', 'treat'] } }), ['f3', 'f4', 'f2', 'f5']);
});

test('chips, many of, all: cards with every chosen value', () => {
  assert.deepEqual(ids({ chips: { tag: ['round'] } }), ['f7', 'f3', 'f4', 'f2']);
  assert.deepEqual(ids({ chips: { tag: ['round', 'red'] } }), ['f4', 'f2']);
  assert.deepEqual(ids({ chips: { tag: ['round', 'red', 'soft'] } }), ['f2']);
});

test('a range keeps the cards inside it and drops those without the value', () => {
  assert.deepEqual(prepared.bounds.size, [0, 6]);
  assert.deepEqual(ids({ ranges: { size: [2, 5] } }), ['f1', 'f2', 'f6']);
  assert.deepEqual(ids({ ranges: { size: [0, 0] } }), ['f7']);
  // The whistle has no size: it shows only while the range is not narrowed.
  assert.ok(ids({}).includes('f5'));
  assert.ok(!ids({ ranges: { size: [0, 5] } }).includes('f5'));
});

test('a toggle keeps the cards that have the flag', () => {
  assert.deepEqual(ids({ toggles: { rare: true } }), ['f2']);
});

test('filters combine, also with the search', () => {
  assert.deepEqual(ids({ chips: { kind: ['toy'], tag: ['loud'] } }), ['f4', 'f5']);
  assert.deepEqual(ids({ q: 'ball', chips: { kind: ['tool'] } }), ['f7']);
  assert.deepEqual(ids({ q: 'ball', chips: { kind: ['treat'] } }), []);
});

test('counts say how many cards a chip would show', () => {
  // Nothing chosen: the count of every value.
  assert.deepEqual(counts({}).kind, { tool: 3, toy: 3, treat: 1 });
  assert.deepEqual(counts({}).tag, { red: 2, round: 4, loud: 3, soft: 2 });
  // "Any of": choosing toy does not change the counts of its own filter…
  assert.deepEqual(counts({ chips: { kind: ['toy'] } }).kind, { tool: 3, toy: 3, treat: 1 });
  // …but it narrows the counts of the others.
  assert.deepEqual(counts({ chips: { kind: ['toy'] } }).tag, { red: 2, round: 2, loud: 2, soft: 1 });
  // "All of": a count is what is left after adding that chip to the chosen ones.
  assert.deepEqual(counts({ chips: { tag: ['round'] } }).tag, { red: 2, round: 4, loud: 1, soft: 2 });
  // The search narrows every count.
  assert.deepEqual(counts({ q: 'ball' }).kind, { tool: 1, toy: 1, treat: 0 });
});

test('sort orders', () => {
  assert.deepEqual(ids({ sort: 'size' }), ['f4', 'f1', 'f6', 'f2', 'f3', 'f7', 'f5'], 'largest first, no size last');
  assert.deepEqual(ids({ sort: 'kind' }), ['f7', 'f1', 'f6', 'f4', 'f2', 'f5', 'f3'], 'in the order the kinds are declared');
  assert.deepEqual(ids({ sort: 'nonsense' }), ids({}), 'an unknown order falls back to the first');
});

test('while searching, the best match comes first unless an order is chosen', () => {
  assert.equal(effectiveSort(fixtureGame, { ...EMPTY_VIEW, q: 'hammer' }), 'relevance');
  assert.deepEqual(ids({ q: 'hammer' }), ['f1', 'f6']);
  assert.deepEqual(ids({ q: 'ball', sort: 'name' }), ['f7', 'f2']);
  assert.deepEqual(ids({ q: 'ball', sort: 'size' }), ['f2', 'f7']);
});

test('names sort without regard to accents or case, numbers in them by value', () => {
  const cards = ['b10', 'B2', 'élan', 'Eel', 'b1'].map((name, i) => ({ ...fixtureCards[0]!, id: `x${i}`, name }));
  const view = runView(prepare(fixtureGame, cards), EMPTY_VIEW);
  assert.deepEqual(view.cards.map((card) => card.name), ['b1', 'B2', 'b10', 'Eel', 'élan']);
});

test('toggleChip adds and removes; a pick-one filter keeps one value', () => {
  const order = ['tool', 'toy', 'treat'];
  let view = toggleChip(EMPTY_VIEW, filter('kind'), 'treat', order);
  view = toggleChip(view, filter('kind'), 'tool', order);
  assert.deepEqual(view.chips.kind, ['tool', 'treat'], 'kept in the declared order');
  view = toggleChip(view, filter('kind'), 'tool', order);
  view = toggleChip(view, filter('kind'), 'treat', order);
  assert.deepEqual(view.chips, {}, 'an empty choice leaves no trace');

  let one = toggleChip(EMPTY_VIEW, filter('only'), 'toy', order);
  one = toggleChip(one, filter('only'), 'tool', order);
  assert.deepEqual(one.chips.only, ['tool']);
  one = toggleChip(one, filter('only'), 'tool', order);
  assert.deepEqual(one.chips, {});
});

test('setRange clamps, and the full range switches the filter off', () => {
  assert.deepEqual(setRange(EMPTY_VIEW, 'size', [2, 9], [0, 6]).ranges, { size: [2, 6] });
  assert.deepEqual(setRange(EMPTY_VIEW, 'size', [5, 3], [0, 6]).ranges, { size: [3, 5] });
  assert.deepEqual(setRange(EMPTY_VIEW, 'size', [0, 6], [0, 6]).ranges, {});
  assert.deepEqual(setRange(EMPTY_VIEW, 'size', [-3, 12], [0, 6]).ranges, {});
});

test('clearAll removes search and filters but keeps the sort order', () => {
  const view: ViewState = { q: 'x', sort: 'size', chips: { kind: ['toy'] }, ranges: { size: [1, 2] }, toggles: { rare: true } };
  assert.equal(activeFilterCount(view), 3);
  assert.equal(isEmptyView(view), false);
  assert.deepEqual(clearAll(view), { ...EMPTY_VIEW, sort: 'size' });
  assert.equal(isEmptyView(clearAll(view)), true);
  assert.deepEqual(setToggle(setToggle(EMPTY_VIEW, 'rare', true), 'rare', false), EMPTY_VIEW);
});

// ---- groups of filters

test('the filter panel: filters on their own, and a group where its first filter would stand', () => {
  const bounds = { size: [0, 6] as const };
  const panel = (game: AnyGame, filters = game.filters, limits: Record<string, readonly [number, number]> = bounds) =>
    filterPanel(game, filters, limits).map((entry) => ('filter' in entry ? entry.filter.id : `${entry.group.id}: ${entry.filters.map((one) => one.id).join(' ')}`));
  // No groups: every filter, as it always was.
  assert.deepEqual(panel(fixtureGame), ['kind', 'tag', 'only', 'size', 'rare']);
  const grouped: AnyGame = { ...fixtureGame, filterGroups: [{ id: 'more', filters: ['rare', 'tag'] }, { id: 'sizes', filters: ['size'] }] };
  assert.deepEqual(panel(grouped), ['kind', 'more: tag rare', 'only', 'sizes: size'], 'in the order of the filters, not of the group');
  // What the list does not show is left out of a group, and a group with nothing left is not drawn.
  assert.deepEqual(panel(grouped, fixtureGame.filters.filter((one) => one.id !== 'tag')), ['kind', 'only', 'sizes: size', 'more: rare']);
  assert.deepEqual(panel(grouped, fixtureGame.filters, { size: [3, 3] }), ['kind', 'more: tag rare', 'only'], 'a range with nothing to narrow');
  const drawn: AnyGame = { ...grouped, filters: grouped.filters.map((one) => (one.id === 'rare' || one.id === 'only' ? { ...one, hidden: true } : one)) };
  assert.deepEqual(panel(drawn), ['kind', 'more: tag', 'sizes: size'], 'a filter the site draws itself');
});

test('a group counts the values chosen in it: every chip, a range that narrows, a switch that is on', () => {
  const [kind, tag, , size, rare] = fixtureGame.filters;
  const view: ViewState = { ...EMPTY_VIEW, chips: { tag: ['red', 'loud'], kind: ['toy'] }, ranges: { size: [1, 4] }, toggles: { rare: true } };
  assert.equal(chosenCount(view, [tag!, size!, rare!]), 4);
  assert.equal(chosenCount(view, [kind!]), 1);
  assert.equal(chosenCount(EMPTY_VIEW, fixtureGame.filters), 0);
  assert.equal(chosenCount({ ...EMPTY_VIEW, chips: { tag: [] } }, [tag!]), 0);
});

test('a group of filters is open as the visitor left it, else as the game says, else where the filters stand beside the list', () => {
  const plain = { id: 'more', filters: ['tag'] };
  // Left to itself: open on a wide screen, closed on a phone.
  assert.equal(groupOpen(plain, {}, true), true);
  assert.equal(groupOpen(plain, {}, false), false);
  // The game decides for both.
  assert.equal(groupOpen({ ...plain, open: true }, {}, false), true);
  assert.equal(groupOpen({ ...plain, open: false }, {}, true), false);
  // What the visitor did last counts for more than either, and for that group alone.
  assert.equal(groupOpen({ ...plain, open: true }, { more: false }, true), false);
  assert.equal(groupOpen({ ...plain, open: false }, { more: true }, false), true);
  assert.equal(groupOpen({ ...plain, open: false }, { other: true }, true), false);
});
