/**
 * The order of the list, over the whole data: every game, every box.
 *
 * A list stands in groups, one for each kind: critters, constructions, special events, basic events,
 * every other kind, and the forest cards last (asked by the site's owner, 5 Dec 2026). Emerland's list
 * does not tell critters from constructions, so its one kind stands where those two do. The games never
 * mix, and inside a group the entries stand as the order by name has them: the game, the document,
 * the name. That is the order a visitor gets without choosing one. A search ranks by how well an entry
 * matches, and the orders of the menu are the ones their names in an address stand for.
 *
 * The kit sorts a field of the kind `oneOf` by the order its values are declared in, so the order of
 * the groups is the order of `KINDS` (transform.ts), which is also the order of the chips of the kind
 * filter. What is expected here is worked out without the kit's sort.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { AnyCard, AnyGame } from '../kit/core/define.ts';
import { EMPTY_VIEW, effectiveSort, prepare, runView, type ViewState } from '../kit/core/view.ts';
import { game as config } from './config.ts';
import { BOXES, GAMES, KINDS } from './transform.ts';

const game: AnyGame = config;
const cards = (JSON.parse(readFileSync(new URL('../../data/cards.json', import.meta.url), 'utf8')) as { cards: AnyCard[] }).cards;
const prepared = prepare(game, cards);
const shown = (view: Partial<ViewState>) => runView(prepared, { ...EMPTY_VIEW, ...view }).cards;
const ids = (list: readonly AnyCard[]) => list.map((card) => card.id);

/** The groups that stand first, in this order, and the one that stands last. Every other kind is between them. */
const FIRST = ['critter', 'construction', 'city', 'special-event', 'basic-event'];
const LAST = 'forest';

// The order by name, worked out here: the game, the entry's document (the promo cards, which have no
// text, come after the cards of the reference), the name, and the data's order between equal names.
const DOCS = ['archive', 'duo-index', 'emerland-index', 'promo-page'];
const names = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const place = new Map(cards.map((card, index) => [card.id, index]));
const at = (list: readonly string[], value: unknown) => {
  const index = list.indexOf(String(value));
  assert.ok(index >= 0, `"${String(value)}" is not one of ${list.join(', ')}`);
  return index;
};
const byName = (a: AnyCard, b: AnyCard) =>
  at(GAMES, a.game) - at(GAMES, b.game) || at(DOCS, a.doc) - at(DOCS, b.doc) || names.compare(String(a.name), String(b.name)) || place.get(a.id)! - place.get(b.id)!;
/** The groups of a list: the entries in the order by name, and then each game's kinds one after the other. */
const grouped = (list: readonly AnyCard[]) => {
  const named = [...list].sort(byName);
  const rank = (card: AnyCard) => at(GAMES, card.game) * KINDS.length + at(KINDS, card.kind);
  return named.map((card, index) => ({ card, index })).sort((a, b) => rank(a.card) - rank(b.card) || a.index - b.index).map(({ card }) => card);
};

/** Every list a visitor can choose by game and by box: all three games, each game, each box. */
const LISTS: readonly (readonly [string, Partial<ViewState>])[] = [
  ['all three games', {}],
  ...GAMES.map((id) => [`the game ${id}`, { chips: { game: [id] } }] as const),
  ...BOXES.map((id) => [`the box ${id}`, { chips: { box: [id] } }] as const),
];

test('the kinds begin with critters, constructions, special events and basic events, and end with the forest cards', () => {
  assert.deepEqual(KINDS.slice(0, FIRST.length), FIRST);
  assert.equal(KINDS.at(-1), LAST);
  assert.equal(new Set(KINDS).size, KINDS.length);
  // The kinds are a field of the config: the kit sorts by the order they are declared in.
  const declared = game.fields.kind;
  assert.ok(declared && declared.kind === 'oneOf');
  assert.deepEqual(declared.values, KINDS);
  assert.deepEqual(game.fields.doc && game.fields.doc.kind === 'oneOf' ? game.fields.doc.values : [], DOCS);
});

test('without a chosen order a list stands in groups by kind, each game by itself, and a group keeps the order by name', () => {
  assert.equal(game.sorts[0]!.id, 'kind');
  const order = effectiveSort(game, EMPTY_VIEW);
  assert.ok(order !== 'relevance' && order.id === 'kind', 'the order of a view that asks for none');
  let seen = 0;
  for (const [name, view] of LISTS) {
    const list = shown(view);
    assert.ok(list.length > 0, name);
    seen += list.length;
    // Entry by entry: the order by name, with each game's kinds brought together.
    assert.deepEqual(ids(list), ids(grouped(list)), name);
    // And said without that helper: a game is never left and come back to, and neither is a kind in a game.
    const runs: string[] = [];
    for (const card of list) {
      const run = `${String(card.game)} ${String(card.kind)}`;
      if (runs.at(-1) !== run) runs.push(run);
    }
    assert.equal(new Set(runs).size, runs.length, `${name}: a group stands in two places (${runs.join(', ')})`);
    const expected = GAMES.flatMap((id) => KINDS.filter((kind) => list.some((card) => card.game === id && card.kind === kind)).map((kind) => `${id} ${kind}`));
    assert.deepEqual(runs, expected, name);
    // Inside a group nothing moved: the entries of the group, as the order by name has them.
    const named = shown({ ...view, sort: 'name' });
    for (const run of runs) {
      const inRun = (card: AnyCard) => `${String(card.game)} ${String(card.kind)}` === run;
      assert.deepEqual(ids(list.filter(inRun)), ids(named.filter(inRun)), `${name}, ${run}`);
    }
  }
  // Every entry was looked at in its game and in its box, and all of them in the list of all three.
  assert.equal(seen, cards.length * 3);
});

test('the base game: critters, constructions, special events, basic events, forest cards', () => {
  const list = shown({ chips: { game: ['everdell'], box: ['base'] } });
  const base = cards.filter((card) => card.box === 'base');
  assert.equal(list.length, base.length);
  const runs: [string, number][] = [];
  for (const card of list) {
    if (runs.at(-1)?.[0] === card.kind) runs.at(-1)![1] += 1;
    else runs.push([String(card.kind), 1]);
  }
  const count = (kind: string) => base.filter((card) => card.kind === kind).length;
  assert.deepEqual(runs, ['critter', 'construction', 'special-event', 'basic-event', 'forest'].map((kind) => [kind, count(kind)]));
  assert.ok(runs.every(([, entries]) => entries > 0));
});

test('all of Everdell: every other kind stands after the basic events and before the forest cards, which are last', () => {
  const kinds = [...new Set(shown({ chips: { game: ['everdell'] } }).map((card) => String(card.kind)))];
  assert.deepEqual(kinds.slice(0, 4), ['critter', 'construction', 'special-event', 'basic-event']);
  assert.equal(kinds.at(-1), LAST);
  assert.ok(kinds.length > 5, 'Everdell has kinds that the base game does not have');
  assert.deepEqual(kinds, KINDS.filter((kind) => kinds.includes(kind)));
  // Emerland's one kind is where critters and constructions are: first.
  assert.deepEqual([...new Set(shown({ chips: { game: ['emerland'] } }).map((card) => card.kind))], ['city']);
  assert.ok(at(KINDS, 'city') < at(KINDS, 'special-event'));
});

test('an order named in an address is the order it was named for', () => {
  assert.deepEqual(game.sorts, [
    { id: 'kind', by: [{ field: 'game' }, { field: 'kind' }, { field: 'doc' }, { field: 'name' }] },
    { id: 'name', by: [{ field: 'game' }, { field: 'doc' }, { field: 'name' }] },
    { id: 'box', by: [{ field: 'game' }, { field: 'box' }, { field: 'name' }] },
    { id: 'points', by: [{ field: 'points', dir: 'desc' }, { field: 'game' }, { field: 'name' }] },
  ]);
  for (const [name, view] of LISTS) {
    const list = shown({ ...view, sort: 'name' });
    assert.deepEqual(ids(list), ids([...list].sort(byName)), `${name}, by name`);
    // The order by kind is the one a view without an order has: one entry of the menu, not two.
    assert.deepEqual(ids(shown({ ...view, sort: 'kind' })), ids(shown(view)), `${name}, by kind`);
  }
  // The two differ wherever a list has more than one kind, and nowhere else.
  for (const id of GAMES) {
    const view = { chips: { game: [id] } };
    const kinds = new Set(shown(view).map((card) => card.kind)).size;
    assert.equal(ids(shown(view)).join() === ids(shown({ ...view, sort: 'name' })).join(), kinds === 1, id);
  }
});

test('a search ranks by how well an entry matches, not by group', () => {
  const order = effectiveSort(game, { ...EMPTY_VIEW, q: 'harvest' });
  assert.equal(order, 'relevance');
  // The base game has a basic event whose name begins with the word and critters that have it later:
  // the event is the best match and stands first, before the critters.
  const hits = shown({ q: 'harvest', chips: { game: ['everdell'], box: ['base'] } });
  assert.ok(hits.length > 1);
  assert.equal(hits[0]!.kind, 'basic-event');
  assert.ok(hits.slice(1).some((card) => card.kind === 'critter'));
  // With the order by kind chosen while searching, the same hits stand in groups.
  const chosen = shown({ q: 'harvest', sort: 'kind', chips: { game: ['everdell'], box: ['base'] } });
  assert.deepEqual(ids(chosen), ids(grouped(hits)));
  assert.notDeepEqual(ids(chosen), ids(hits));
});
