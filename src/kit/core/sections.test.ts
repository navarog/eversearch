import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame } from './define.ts';
import { fixtureCards, fixtureGame, sectionedGame } from './fixture.ts';
import { parsePlace, parseSection, parseView, placeHref, viewQuery } from './url.ts';
import { checkGame } from './validate.ts';
import {
  EMPTY_VIEW,
  activeFilterCount,
  clearAll,
  defaultSection,
  effectiveSort,
  fitView,
  isEmptyView,
  prepare,
  runView,
  sectionFacts,
  sectionOf,
  sectionValues,
  switchSection,
  type ViewState,
} from './view.ts';

const prepared = prepare(sectionedGame, fixtureCards);
const run = (view: Partial<ViewState>) => runView(prepared, { ...EMPTY_VIEW, ...view });
const ids = (view: Partial<ViewState>) => run(view).cards.map((card) => card.id);
const known = (section: string) => prepared.sections[section];

test('a game without sections is one list: every filter, every declared value, every card', () => {
  const facts = sectionFacts(fixtureGame, fixtureCards);
  assert.deepEqual(Object.keys(facts), ['']);
  assert.equal(facts['']!.total, fixtureCards.length);
  assert.deepEqual(facts['']!.filters, fixtureGame.filters);
  assert.deepEqual(facts['']!.values.tag, ['red', 'round', 'loud', 'soft']);
  assert.deepEqual(facts['']!.sorts, fixtureGame.sorts);
  assert.equal(defaultSection(fixtureGame), '');
  assert.equal(sectionOf(fixtureGame, { ...EMPTY_VIEW, section: 'toy' }), '', 'a section named to a game without sections is none');
  assert.deepEqual(runView(prepare(fixtureGame, fixtureCards), EMPTY_VIEW).sections, {});
});

test('the sections are the values of their field, and the default is the one the config names, else the first', () => {
  assert.deepEqual(sectionValues(sectionedGame), ['tool', 'toy', 'treat']);
  assert.equal(defaultSection(sectionedGame), 'toy');
  assert.equal(defaultSection({ ...sectionedGame, sections: { id: 'shelf', field: 'kind' } }), 'tool');
  assert.equal(sectionOf(sectionedGame, EMPTY_VIEW), 'toy');
  assert.equal(sectionOf(sectionedGame, { ...EMPTY_VIEW, section: 'treat' }), 'treat');
  assert.equal(sectionOf(sectionedGame, { ...EMPTY_VIEW, section: 'nonsense' }), 'toy');
});

test('a view shows the cards of its section alone, and each section has its own count', () => {
  assert.deepEqual(ids({}), ['f4', 'f2', 'f5'], 'the default section');
  assert.deepEqual(ids({ section: 'tool' }), ['f7', 'f1', 'f6']);
  assert.deepEqual(ids({ section: 'treat' }), ['f3']);
  assert.deepEqual(run({}).sections, { tool: 3, toy: 3, treat: 1 });
  assert.deepEqual([prepared.sections.tool!.total, prepared.sections.toy!.total, prepared.sections.treat!.total], [3, 3, 1]);
});

test('the count beside a section is what it would show for the same words and the filters it shares', () => {
  // Words: the search runs over every section.
  assert.deepEqual(run({ q: 'ball' }).sections, { tool: 1, toy: 1, treat: 0 });
  assert.deepEqual(ids({ q: 'ball' }), ['f2']);
  assert.deepEqual(ids({ q: 'ball', section: 'tool' }), ['f7']);
  // A filter both sections have narrows both. The treats have no loud card: there the chip is not
  // offered, the filter cannot be kept, and the section would show all it has.
  assert.deepEqual(run({ chips: { tag: ['loud'] } }).sections, { tool: 1, toy: 2, treat: 1 });
  // A switch only the toys have is no part of the question put to the tools.
  assert.deepEqual(run({ toggles: { rare: true } }).sections, { tool: 3, toy: 1, treat: 1 });
  // Each count is the length of the list the switch leads to.
  for (const view of [{ q: 'ball' }, { chips: { tag: ['loud'] } }, { toggles: { rare: true as const } }, { ranges: { size: [2, 5] as const } }]) {
    const here = run(view);
    for (const section of sectionValues(sectionedGame)) {
      const there = runView(prepared, switchSection(prepared.sections, { ...EMPTY_VIEW, ...view }, section));
      assert.equal(here.sections[section], there.cards.length, `${JSON.stringify(view)}, counted for ${section}`);
    }
  }
});

test('a section offers the filters that can narrow its list, and the values its cards have', () => {
  const { tool, toy, treat } = prepared.sections;
  // The filters on the kind itself say nothing inside one kind; no tool is rare; the one treat has every tag it has.
  assert.deepEqual(tool!.filters.map((filter) => filter.id), ['tag', 'size']);
  assert.deepEqual(toy!.filters.map((filter) => filter.id), ['tag', 'size', 'rare']);
  assert.deepEqual(treat!.filters.map((filter) => filter.id), []);
  assert.deepEqual(tool!.values.tag, ['round', 'loud'], 'in the order the field declares them');
  assert.deepEqual(toy!.values.tag, ['red', 'round', 'loud', 'soft']);
  assert.deepEqual(tool!.bounds.size, [0, 5]);
  assert.deepEqual(toy!.bounds.size, [2, 6]);
  // The counts beside the chips are those of the section.
  assert.deepEqual(run({ section: 'tool' }).counts.tag, { round: 1, loud: 1 });
  assert.equal(run({ section: 'tool' }).counts.kind, undefined);
});

test('the config may name the filters of a section; a filter the site draws itself is always kept', () => {
  const named: AnyGame = { ...sectionedGame, sections: { ...sectionedGame.sections!, filters: { tool: ['size', 'rare'], treat: ['tag'] } } };
  const facts = sectionFacts(named, fixtureCards);
  assert.deepEqual(facts.tool!.filters.map((filter) => filter.id), ['size', 'rare'], 'as named, in the order of the config');
  assert.deepEqual(facts.treat!.filters.map((filter) => filter.id), ['tag']);
  assert.deepEqual(facts.toy!.filters.map((filter) => filter.id), ['tag', 'size', 'rare'], 'a section that is not named: what can narrow it');

  const drawn: AnyGame = { ...sectionedGame, filters: sectionedGame.filters.map((filter) => (filter.id === 'only' ? { ...filter, hidden: true } : filter)) };
  assert.deepEqual(sectionFacts(drawn, fixtureCards).tool!.filters.map((filter) => filter.id), ['tag', 'only', 'size']);
  // It narrows and can be cleared, and the "Filters" button does not count it.
  const view: ViewState = { ...EMPTY_VIEW, chips: { only: ['tool'], tag: ['loud'] } };
  assert.equal(activeFilterCount(view), 2);
  assert.equal(activeFilterCount(view, drawn), 1);
  assert.equal(isEmptyView({ ...EMPTY_VIEW, chips: { only: ['tool'] } }), false);
  // A list of the config names what the panel shows: the filter the site draws needs no naming there.
  const both: AnyGame = { ...drawn, sections: { ...drawn.sections!, filters: { tool: ['size'] } } };
  const tool = sectionFacts(both, fixtureCards).tool!;
  assert.deepEqual(tool.filters.map((filter) => filter.id), ['only', 'size']);
  assert.deepEqual(fitView(tool, view).chips, { only: ['tool'] }, 'still applied in a section whose filters are named');
});

test('another section gets the same question: the words, the filters it has, the values its cards have', () => {
  const view: ViewState = { q: 'a', sort: 'kind', chips: { tag: ['red', 'loud'] }, ranges: { size: [1, 4] }, toggles: { rare: true } };
  assert.deepEqual(switchSection(prepared.sections, view, 'tool'), {
    q: 'a',
    sort: 'kind',
    chips: { tag: ['loud'] }, // no tool is red
    ranges: { size: [1, 4] },
    toggles: {}, // no tool is rare
    section: 'tool',
  });
  // The toys begin at size 2: the range is cut to them. The treats have their own orders, and no filter.
  assert.deepEqual(switchSection(prepared.sections, view, 'toy').ranges, { size: [2, 4] });
  assert.deepEqual(switchSection(prepared.sections, view, 'treat'), { q: 'a', sort: null, chips: {}, ranges: {}, toggles: {}, section: 'treat' });
  // A range that covers all a section has narrows nothing there.
  assert.deepEqual(switchSection(prepared.sections, { ...EMPTY_VIEW, ranges: { size: [0, 5] } }, 'tool').ranges, {});
});

test('a section may have its own sort orders, the first of them its default', () => {
  assert.deepEqual(prepared.sections.treat!.sorts.map((sort) => sort.id), ['size', 'name']);
  assert.deepEqual(prepared.sections.toy!.sorts.map((sort) => sort.id), ['name', 'size', 'kind']);
  assert.equal((effectiveSort(sectionedGame, { ...EMPTY_VIEW, section: 'treat' }) as { id: string }).id, 'size');
  assert.equal((effectiveSort(sectionedGame, { ...EMPTY_VIEW, section: 'treat', sort: 'kind' }) as { id: string }).id, 'size', 'an order the section does not offer');
  assert.equal((effectiveSort(sectionedGame, EMPTY_VIEW) as { id: string }).id, 'name');
});

test('"clear all" keeps the section, and a section alone is nothing to clear', () => {
  const view: ViewState = { ...EMPTY_VIEW, q: 'x', chips: { tag: ['loud'] }, section: 'tool' };
  assert.deepEqual(clearAll(view), { ...EMPTY_VIEW, section: 'tool' });
  assert.equal(isEmptyView({ ...EMPTY_VIEW, section: 'tool' }), true);
  assert.equal(activeFilterCount({ ...EMPTY_VIEW, section: 'tool' }), 0);
});

test('the address names the section, but for the default one', () => {
  assert.equal(viewQuery(sectionedGame, EMPTY_VIEW), '');
  assert.equal(viewQuery(sectionedGame, { ...EMPTY_VIEW, section: 'toy' }), '', 'the default section, named or not, is the plain address');
  assert.equal(viewQuery(sectionedGame, { ...EMPTY_VIEW, section: 'tool', q: 'ball', chips: { tag: ['loud'] } }), '?shelf=tool&find=ball&tag=loud');
  assert.equal(placeHref(sectionedGame, { name: 'card', slug: 'hammer' }, { ...EMPTY_VIEW, section: 'tool' }), '/fixture/card/hammer/?shelf=tool');
  // The default order of a section needs no saying; another one does.
  assert.equal(viewQuery(sectionedGame, { ...EMPTY_VIEW, section: 'treat', sort: 'size' }), '?shelf=treat');
  assert.equal(viewQuery(sectionedGame, { ...EMPTY_VIEW, section: 'treat', sort: 'name' }), '?shelf=treat&sort=name');
  assert.equal(viewQuery(fixtureGame, { ...EMPTY_VIEW, section: 'tool' }), '', 'a game without sections has no such parameter');
});

test('a game that remembers the section names the default section in a list\'s address too: an address that names none is the site\'s door', () => {
  // Where an address that names no section leads to the section chosen last, the default section
  // needs an address of its own, or no link leads to it for a visitor who chose another.
  const remembering: AnyGame = { ...sectionedGame, sections: { ...sectionedGame.sections!, remember: true } };
  const inToy: ViewState = { ...EMPTY_VIEW, section: 'toy' };
  assert.equal(viewQuery(remembering, inToy), '?shelf=toy');
  assert.equal(viewQuery(remembering, { ...inToy, q: 'ball', sort: 'name' }), '?shelf=toy&find=ball&sort=name');
  assert.equal(placeHref(remembering, { name: 'grid' }, inToy), '/fixture/?shelf=toy');
  assert.equal(viewQuery(remembering, { ...EMPTY_VIEW, section: 'tool' }), '?shelf=tool');
  // A view that names no section is the site's own address: the door, which the store opens.
  assert.equal(viewQuery(remembering, EMPTY_VIEW), '');
  assert.equal(placeHref(remembering, { name: 'grid' }), '/fixture/');
  assert.equal(viewQuery(remembering, { ...EMPTY_VIEW, q: 'ball' }), '?find=ball');
  // Read back, the address is the view it was written from.
  for (const view of [inToy, { ...inToy, q: 'ball', chips: { tag: ['red'] } }, { ...EMPTY_VIEW, section: 'treat', sort: 'name' }]) {
    assert.deepEqual(parseView(remembering, viewQuery(remembering, view), known), view);
  }
  // A card says which section it is in: its own address is as it is in every game.
  assert.equal(placeHref(remembering, { name: 'card', slug: 'drum' }, inToy), '/fixture/card/drum/');
  assert.equal(placeHref(remembering, { name: 'card', slug: 'drum' }, { ...inToy, q: 'ball' }), '/fixture/card/drum/?find=ball');
  assert.equal(placeHref(remembering, { name: 'card', slug: 'hammer' }, { ...EMPTY_VIEW, section: 'tool' }), '/fixture/card/hammer/?shelf=tool');
  assert.equal(placeHref(remembering, { name: 'credits' }), '/fixture/credits/');
});

test('what the address says is read in its section: unknown sections, filters and values of other sections are dropped', () => {
  assert.equal(parseSection(sectionedGame, '?shelf=tool'), 'tool');
  assert.equal(parseSection(sectionedGame, '?shelf=nonsense'), undefined);
  assert.equal(parseSection(fixtureGame, '?shelf=tool'), undefined);
  assert.deepEqual(parseView(sectionedGame, '', known), { ...EMPTY_VIEW, section: 'toy' });
  assert.deepEqual(parseView(sectionedGame, '?shelf=nonsense&find=ball', known), { ...EMPTY_VIEW, q: 'ball', section: 'toy' });
  assert.deepEqual(parseView(sectionedGame, '?shelf=tool&tag=red,loud&rare=1&only=toy&size=1..99&sort=kind', known), {
    q: '',
    sort: 'kind',
    chips: { tag: ['loud'] },
    ranges: { size: [1, 5] },
    toggles: {},
    section: 'tool',
  });
  assert.equal(parseView(sectionedGame, '?shelf=treat&sort=kind', known).sort, null, 'an order the section does not offer');
  // Every view comes back from its own address.
  for (const view of [
    { ...EMPTY_VIEW, section: 'tool', q: 'b', chips: { tag: ['round'] }, ranges: { size: [1, 3] as const } },
    { ...EMPTY_VIEW, section: 'toy', toggles: { rare: true as const }, sort: 'size' },
    { ...EMPTY_VIEW, section: 'treat', sort: 'name' },
  ]) {
    assert.deepEqual(parseView(sectionedGame, viewQuery(sectionedGame, view), known), view);
  }
});

test("a card's own address names no section: the card opens in its own", () => {
  const cardSection = (slug: string) => ({ hammer: 'tool', drum: 'toy' })[slug];
  assert.equal(parsePlace(sectionedGame, '/fixture/card/hammer/', '', known, cardSection).view.section, 'tool');
  assert.equal(parsePlace(sectionedGame, '/fixture/card/drum/', '', known, cardSection).view.section, 'toy');
  // A section in the address is the visitor's word, and an unknown card is in none.
  assert.equal(parsePlace(sectionedGame, '/fixture/card/hammer/', '?shelf=treat', known, cardSection).view.section, 'treat');
  assert.equal(parsePlace(sectionedGame, '/fixture/card/nobody/', '', known, cardSection).view.section, 'toy');
  // The list itself is in the section its address names.
  assert.equal(parsePlace(sectionedGame, '/fixture/', '', known, cardSection).view.section, 'toy');
});

test('a config with sections is checked', () => {
  assert.deepEqual(checkGame(sectionedGame), []);
  const withSections = (sections: unknown): string => checkGame({ ...sectionedGame, sections } as AnyGame).join('\n');
  assert.match(withSections({ id: 'kind', field: 'kind' }), /sections\.id "kind" is also the id of a filter/);
  assert.match(withSections({ id: 'sort', field: 'kind' }), /sections\.id "sort": this name is taken by the kit/);
  assert.match(withSections({ id: 'find', field: 'kind' }), /sections\.id "find": this name is taken by the kit/);
  assert.match(withSections({ id: 'q', field: 'kind' }), /sections\.id "q": this name is taken by the kit/, 'the name the search text had: an address from then is still read');
  // Every other name is the site's to give.
  for (const id of ['s', 'search', 'query', 'keyword']) assert.doesNotMatch(withSections({ id, field: 'kind' }), /sections\.id/, id);
  assert.match(withSections({ id: 'My Shelf', field: 'kind' }), /sections\.id is "My Shelf": lower-case letters and digits/);
  assert.match(withSections({ id: 'shelf', field: 'nope' }), /sections\.field: no field "nope"/);
  assert.match(withSections({ id: 'shelf', field: 'tags' }), /the manyOf field "tags" cannot say which section a card is in/);
  assert.match(withSections({ id: 'shelf', field: 'kind', default: 'book' }), /sections\.default is "book", not one of tool, toy, treat/);
  assert.match(withSections({ id: 'shelf', field: 'kind', filters: { book: ['tag'] } }), /sections\.filters: no section "book"/);
  assert.match(withSections({ id: 'shelf', field: 'kind', filters: { tool: ['colour'] } }), /sections\.filters\.tool: no filter "colour"/);
  assert.match(withSections({ id: 'shelf', field: 'kind', sorts: { tool: ['weight'] } }), /sections\.sorts\.tool: no sort "weight"/);
  assert.match(withSections({ id: 'shelf', field: 'kind', sorts: { tool: [] } }), /sections\.sorts\.tool is empty/);
  assert.match(withSections({ id: 'shelf', field: 'kind', remember: 'yes' }), /sections\.remember is "yes"/);
  // Every section needs a name on the switch.
  const unnamed: AnyGame = { ...sectionedGame, texts: { en: Object.fromEntries(Object.entries(sectionedGame.texts.en!).filter(([key]) => key !== 'value.kind.treat')) } };
  assert.match(checkGame(unnamed).join('\n'), /texts\.en has no "value\.kind\.treat"/);
  // A section field that a card may leave out puts that card in no list.
  const optional: AnyGame = { ...sectionedGame, fields: { ...sectionedGame.fields, kind: { kind: 'oneOf', values: ['tool', 'toy', 'treat'], optional: true } } };
  assert.match(checkGame(optional).join('\n'), /"kind" is optional, and every card is in a section/);
  assert.match(checkGame({ ...fixtureGame, filters: [{ id: 'kind', kind: 'chips', field: 'kind', select: 'many', hidden: 'yes' as unknown as boolean }] }).join('\n'), /filter "kind": hidden is "yes"/);
});
