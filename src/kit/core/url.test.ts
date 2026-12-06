import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame } from './define.ts';
import { fixtureCards, fixtureGame, sectionedGame, spokenGame } from './fixture.ts';
import { addressWithoutView, currentQuery, holdsView, parseLanguage, parsePlace, parseRoute, parseView, placeHref, viewParams, viewQuery, withoutView } from './url.ts';
import { EMPTY_VIEW, clearAll, fitView, sectionFacts, switchSection, type ViewState } from './view.ts';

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
  assert.equal(query, '?find=red+ball+%26+co&kind=tool,toy&tag=round&only=treat&size=2..5&rare=1&sort=size');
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
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, q: 'x', sort: 'name' }), '?find=x&sort=name');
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

test('the search text is called `find`; an address from before, with `q`, opens the same view', () => {
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, q: 'ball' }), '?find=ball');
  assert.equal(placeHref(fixtureGame, { name: 'card', slug: 'drum' }, { ...EMPTY_VIEW, q: 'ball' }), '/fixture/card/drum/?find=ball');
  const now = parseView(fixtureGame, '?find=red+ball&kind=toy&sort=size');
  assert.deepEqual(parseView(fixtureGame, '?q=red+ball&kind=toy&sort=size'), now);
  assert.equal(now.q, 'red ball');
  // With both, the present name is the one that is read.
  assert.equal(parseView(fixtureGame, '?q=old&find=new').q, 'new');
  assert.equal(parseView(fixtureGame, '?find=&q=old').q, '', 'also when it says nothing');
  // No view the kit writes holds the old name, whatever was asked.
  for (const q of ['q', 'q=1', 'a&q=b', '?q']) assert.doesNotMatch(viewQuery(fixtureGame, { ...EMPTY_VIEW, q }), /[?&]q=/);
});

test('an old address as it is written now: the search text renamed, the rest letter for letter', () => {
  assert.equal(currentQuery('?q=ball'), '?find=ball');
  assert.equal(currentQuery('?from=news%20letter&q=red+ball&kind=toy,tool&x'), '?from=news%20letter&find=red+ball&kind=toy,tool&x');
  assert.equal(currentQuery('?kind=toy&q=a%26b#'), '?kind=toy&find=a%26b#', 'what follows is not looked at');
  assert.equal(currentQuery('?q'), '?find');
  assert.equal(currentQuery('?%71=ball'), '?find=ball', 'the name is read as the browser reads it');
  // Under both names: the present one stays as it is and the old one goes. Twice the old one: the first is read.
  assert.equal(currentQuery('?q=old&find=new&kind=toy'), '?find=new&kind=toy');
  assert.equal(currentQuery('?find=new&q=old'), '?find=new');
  assert.equal(currentQuery('?q=first&q=second'), '?find=first');
  assert.equal(parseView(fixtureGame, currentQuery('?q=first&q=second')!).q, parseView(fixtureGame, '?q=first&q=second').q);
  // Nothing to change: no new address.
  for (const search of ['', '?', '?find=ball', '?kind=toy&faq=1', '?iq=3&seq=q']) assert.equal(currentQuery(search), null, search);
});

test("the kit's parameters, and an address without them", () => {
  assert.deepEqual(viewParams(fixtureGame), ['q', 'find', 'sort', 'lang', 'kind', 'tag', 'only', 'size', 'rare']);
  assert.deepEqual(viewParams(sectionedGame).slice(0, 2), ['shelf', 'q']);
  assert.equal(withoutView(fixtureGame, '?find=ball&kind=toy&size=2..5&rare=1&sort=size&lang=cs'), '');
  assert.equal(withoutView(fixtureGame, '?q=ball'), '', 'the old name of the search text is the view as well');
  assert.equal(withoutView(fixtureGame, ''), '');
  // What is not the kit's stays as it came, in its order, letter for letter.
  assert.equal(withoutView(fixtureGame, '?utm_source=news%20letter&find=ball&gclid=A+b&kind=toy&keyword=x'), 'utm_source=news%20letter&gclid=A+b&keyword=x');
  assert.equal(withoutView(fixtureGame, '?f%69nd=ball&x'), 'x', 'a name is read as the browser reads it');
  // The section is the kit's in a game that has sections, and anybody's parameter in one that has none.
  assert.equal(withoutView(sectionedGame, '?shelf=tool&from=a'), 'from=a');
  assert.equal(withoutView(fixtureGame, '?shelf=tool&from=a'), 'shelf=tool&from=a');

  // A filter the site draws itself (`hidden`) is a parameter of the view like any other.
  const drawn: AnyGame = { ...fixtureGame, filters: fixtureGame.filters.map((filter) => (filter.id === 'rare' ? { ...filter, hidden: true } : filter)) };
  assert.deepEqual(viewParams(drawn), viewParams(fixtureGame));
  assert.equal(withoutView(drawn, '?rare=1&from=a'), 'from=a');
  assert.equal(holdsView(drawn, '?rare=1'), true);

  assert.equal(holdsView(fixtureGame, '?utm_source=a&rare=1'), true);
  assert.equal(holdsView(fixtureGame, '?q=ball'), true);
  assert.equal(holdsView(sectionedGame, '?shelf=toy'), true);
  for (const search of ['', '?', '?utm_source=a', '?shelf=toy', '?finder=1&kinds=2']) assert.equal(holdsView(fixtureGame, search), false, search);
});

test('the address Google Analytics is told: scheme, host name and path, and what is not the view', () => {
  const at = { protocol: 'https:', hostname: 'example.org', port: '8443', pathname: '/fixture/card/drum/', search: '?find=ball', hash: '#cards' };
  assert.equal(addressWithoutView(at, ''), 'https://example.org/fixture/card/drum/');
  assert.equal(addressWithoutView(at, withoutView(fixtureGame, '?utm_source=a&find=ball&kind=toy')), 'https://example.org/fixture/card/drum/?utm_source=a');
});

test('the language is a part of the address: read where the game has it, written last, carried by every view made from another', () => {
  assert.equal(parseLanguage(spokenGame, '?lang=qab'), 'qab');
  assert.equal(parseLanguage(spokenGame, '?lang=xx'), undefined, 'no language of this game');
  assert.equal(parseLanguage(spokenGame, '?lang=QAB'), undefined, 'a code is written as the game writes it');
  assert.equal(parseLanguage(fixtureGame, '?lang=en'), undefined, 'a game in one language reads none');
  const view = parseView(spokenGame, '?lang=qab&find=drum&kind=toy');
  assert.deepEqual(view, { ...EMPTY_VIEW, q: 'drum', chips: { kind: ['toy'] }, lang: 'qab' });
  assert.equal(viewQuery(spokenGame, view), '?find=drum&kind=toy&lang=qab', 'one fixed order, the language last');
  assert.equal(placeHref(spokenGame, { name: 'card', slug: 'hammer' }, view), '/fixture/card/hammer/?find=drum&kind=toy&lang=qab');
  assert.equal(placeHref(spokenGame, { name: 'credits' }, { ...EMPTY_VIEW, lang: 'qab' }), '/fixture/credits/?lang=qab');
  assert.deepEqual(parseView(spokenGame, viewQuery(spokenGame, view)), view);
  assert.equal('lang' in parseView(spokenGame, '?find=drum'), false, 'an address without it gives a view without it');
  // Never written for a language the game does not have, or by a game in one language.
  assert.equal(viewQuery(spokenGame, { ...EMPTY_VIEW, lang: 'xx' }), '');
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, lang: 'en' }), '');
  // It is a parameter of the view: an address that has it holds a view, and Google Analytics is told the address without it.
  assert.ok(viewParams(spokenGame).includes('lang'));
  assert.equal(holdsView(spokenGame, '?lang=qab'), true);
  assert.equal(withoutView(spokenGame, '?utm_source=x&lang=qab'), 'utm_source=x');
  // A view made from another keeps the language of the address: cleared, fitted to a section, put to another section.
  assert.equal(clearAll(view).lang, 'qab');
  assert.equal('lang' in clearAll({ ...view, lang: undefined }), false);
  const spokenSections: AnyGame = { ...sectionedGame, languages: spokenGame.languages, texts: spokenGame.texts };
  const facts = sectionFacts(spokenSections, fixtureCards);
  assert.equal(fitView(facts.tool!, view, 'tool').lang, 'qab');
  assert.equal(switchSection(facts, { ...view, section: 'toy' }, 'tool').lang, 'qab');
  assert.equal(viewQuery(spokenSections, switchSection(facts, { ...EMPTY_VIEW, section: 'toy', lang: 'qab' }, 'tool')), '?shelf=tool&lang=qab');
  assert.equal(parseView(spokenSections, '?shelf=tool&lang=qab', (section) => facts[section]).lang, 'qab', 'read with the facts of a section too');
});
