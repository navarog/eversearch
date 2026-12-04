import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixtureGame } from './fixture.ts';
import { parsePlace, parseRoute, parseView, placeHref, viewQuery } from './url.ts';
import { EMPTY_VIEW, type ViewState } from './view.ts';

const full: ViewState = {
  q: 'red ball & co',
  sort: 'size',
  chips: { kind: ['tool', 'toy'], tag: ['round'], only: ['treat'] },
  ranges: { size: [2, 5] },
  toggles: { rare: true },
};

test('routes', () => {
  assert.deepEqual(parseRoute('/fixture/', '/fixture/'), { name: 'grid' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture'), { name: 'grid' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/index.html'), { name: 'grid' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/card/rubber-ball/'), { name: 'card', slug: 'rubber-ball' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/card/rubber-ball'), { name: 'card', slug: 'rubber-ball' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/card/rubber-ball/index.html'), { name: 'card', slug: 'rubber-ball' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/credits/'), { name: 'credits' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/nope/'), { name: 'notFound' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/card/a/b/'), { name: 'notFound' });
  assert.deepEqual(parseRoute('/fixture/', '/elsewhere/'), { name: 'notFound' });
  assert.deepEqual(parseRoute('/fixture/', '/fixture/card/%E0%A4%A/'), { name: 'notFound' }, 'a broken escape');
  assert.deepEqual(parseRoute('/', '/'), { name: 'grid' });
  assert.deepEqual(parseRoute('/', '/card/x/'), { name: 'card', slug: 'x' });
});

test('a view survives the trip through the address', () => {
  const query = viewQuery(fixtureGame, full);
  assert.equal(query, '?q=red+ball+%26+co&kind=tool,toy&tag=round&only=treat&size=2..5&rare=1&sort=size');
  assert.deepEqual(parseView(fixtureGame, query), full);
});

test('the empty view has no query string', () => {
  assert.equal(viewQuery(fixtureGame, EMPTY_VIEW), '');
  assert.deepEqual(parseView(fixtureGame, ''), EMPTY_VIEW);
});

test('equal views have equal addresses, whatever the order they were built in', () => {
  const a = viewQuery(fixtureGame, { ...EMPTY_VIEW, chips: { tag: ['round'], kind: ['toy'] } });
  const b = viewQuery(fixtureGame, { ...EMPTY_VIEW, chips: { kind: ['toy'], tag: ['round'] } });
  assert.equal(a, b);
});

test('the default sort order is left out, unless a search is on', () => {
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, sort: 'name' }), '');
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, q: 'x', sort: 'name' }), '?q=x&sort=name');
});

test('what the address says and the game does not know is dropped', () => {
  const view = parseView(fixtureGame, '?kind=toy,sword,tool&tag=&only=toy,tool&size=big&rare=yes&sort=price&other=1');
  assert.deepEqual(view, { ...EMPTY_VIEW, chips: { kind: ['tool', 'toy'], only: ['tool'] } });
  assert.deepEqual(parseView(fixtureGame, '?size=5..2').ranges, {}, 'a range must run upwards');
  assert.deepEqual(parseView(fixtureGame, '?size=-1..2.5').ranges, { size: [-1, 2.5] });
});

test('with the bounds of the data, a range from the address is cut to them', () => {
  const bounds = { size: [1, 9] as const };
  const ranges = (query: string) => parseView(fixtureGame, query, bounds).ranges;
  assert.deepEqual(ranges('?size=2..5'), { size: [2, 5] }, 'inside the bounds: as it is');
  assert.deepEqual(ranges('?size=2..400'), { size: [2, 9] }, 'too high: cut');
  assert.deepEqual(ranges('?size=-3..4'), { size: [1, 4] }, 'too low: cut');
  assert.deepEqual(ranges('?size=1..9'), {}, 'the whole range narrows nothing: off');
  assert.deepEqual(ranges('?size=0..999'), {}, 'wider than the data: off, not "any" with cards hidden');
  assert.deepEqual(ranges('?size=12..20'), {}, 'values no card has: off');
  assert.deepEqual(ranges('?size=9..9'), { size: [9, 9] });
  assert.deepEqual(parseView(fixtureGame, '?size=2..5', {}).ranges, {}, 'no card has a size at all: off');
  // The address of a view that was cut is the address of what is shown.
  assert.equal(viewQuery(fixtureGame, parseView(fixtureGame, '?size=2..400', bounds)), '?size=2..9');
});

test('placeHref joins the route and the view', () => {
  assert.equal(placeHref(fixtureGame, { name: 'grid' }), '/fixture/');
  assert.equal(placeHref(fixtureGame, { name: 'credits' }), '/fixture/credits/');
  assert.equal(
    placeHref(fixtureGame, { name: 'card', slug: 'creme-brulee' }, { ...EMPTY_VIEW, toggles: { rare: true } }),
    '/fixture/card/creme-brulee/?rare=1',
  );
  assert.deepEqual(parsePlace(fixtureGame, '/fixture/card/creme-brulee/', '?rare=1'), {
    route: { name: 'card', slug: 'creme-brulee' },
    view: { ...EMPTY_VIEW, toggles: { rare: true } },
  });
});
