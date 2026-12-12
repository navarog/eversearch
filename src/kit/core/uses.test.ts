// The names of use (uses.ts): the kit's own fixed names, what a site's list comes to from its
// config and its cards, and the check that stops a build on a list that is not sound.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { AnyCard, AnyGame, CountUses } from './define.ts';
import { fixtureCards, fixtureGame, sectionedGame, spokenGame } from './fixture.ts';
import { checkGame, checkUses } from './validate.ts';
import { KIT_NAMES, LINK_KINDS, NAME, SEARCH_KINDS, THEME_CHOICES, cardUsesProblems, everyName, said, usesOf, usesProblems } from './uses.ts';

const VISITS = 'https://fixture.counter.example/count';
/** The fixture game with a list of what is used, and two sister sites: one a folder of its host, one a host of its own. */
const listing = (uses: unknown, base: AnyGame = fixtureGame): AnyGame => ({
  ...base,
  site: {
    ...base.site,
    otherSites: [
      { name: 'Sister Search', url: 'https://example.org/sister/' },
      { name: 'On a host of its own', url: 'https://cards.example/' },
    ],
  },
  count: { visits: VISITS, uses: uses as CountUses },
});
const EVERY = { filters: 'every', sorts: 'every', cards: 'every', languages: 'every', sites: 'every' };
const problems = (uses: unknown, base?: AnyGame) => usesProblems(listing(uses, base)).join('\n');

test('a member is said in small letters, digits and hyphens', () => {
  const cases: [string, string][] = [
    ['fish', 'fish'],
    ['Big_Tree', 'big-tree'],
    ['promoCA', 'promo-ca'],
    ['wild (food)', 'wild-food'],
    ['base:harvester', 'base-harvester'],
    ['ny-001', 'ny-001'],
    ['pt-BR', 'pt-br'],
    ['zh-Hant', 'zh-hant'],
    ['  Crème Brûlée ', 'cr-me-br-l-e'],
    ['---', ''],
    ['天地', ''],
  ];
  for (const [member, name] of cases) {
    assert.equal(said(member), name, member);
    if (name !== '') assert.match(name, NAME, member);
  }
  for (const not of ['', 'Fish', 'a_b', '-a', 'a-', 'a--b', 'a b', 'a.b', 'a/b', 'a?b', 'ä']) assert.doesNotMatch(not, NAME, not);
});

test("the kit's own names are one list, each a name, none twice, and its families' members are fixed words", () => {
  assert.equal(new Set(KIT_NAMES).size, KIT_NAMES.length);
  for (const name of [...KIT_NAMES, ...SEARCH_KINDS, ...THEME_CHOICES, ...LINK_KINDS]) assert.match(name, NAME, name);
  // The choices of the theme are the ones the page has: read from where the page keeps them.
  const theme = readFileSync(new URL('../app/theme.ts', import.meta.url), 'utf8');
  const choices = /export type ThemeChoice = ([^;]+);/.exec(theme)![1]!.split('|').map((choice) => choice.trim().replace(/'/g, ''));
  assert.deepEqual([...THEME_CHOICES].sort(), choices.sort());
});

test('no name says that a visitor was asked something: the kit asks nothing, and a list has no such name to send', () => {
  // Up to kit 0.10.0 one fixed name was a question's (`privacy-opened`: the question about Google
  // Analytics, opened again from the footer). It is no name of the kit's, whatever lines a site's
  // list has, so nothing of the kit can send it: a name that no list has is not sent.
  assert.equal((KIT_NAMES as readonly string[]).includes('privacy-opened'), false, 'among the fixed names');
  for (const game of [fixtureGame, listing({}), listing({ ...EVERY, own: ['deck-opened'] }), listing(EVERY, spokenGame), listing(EVERY, sectionedGame)]) {
    assert.equal(everyName(usesOf(game, fixtureCards)).includes('privacy-opened'), false);
  }
});

test('a game that hands no list, or an empty one, has the names of the kit and no other', () => {
  const kit = [...KIT_NAMES, 'search-typed-text', 'search-typed-nothing', 'theme-system', 'theme-light', 'theme-dark', ...LINK_KINDS.map((kind) => `link-out-${kind}`)];
  assert.deepEqual(everyName(usesOf(fixtureGame, fixtureCards)), kit);
  assert.deepEqual(everyName(usesOf(listing({}), fixtureCards)), kit);
  assert.deepEqual(usesProblems(fixtureGame), []);
  assert.deepEqual(usesProblems(listing({})), []);
});

test('a list with every line: each family has what the config and the cards have, under names made from them', () => {
  const uses = usesOf(listing({ ...EVERY, own: ['deck-opened'] }), fixtureCards);
  const names = everyName(uses);
  assert.equal(new Set(names).size, names.length, 'no name twice');
  for (const name of names) assert.match(name, NAME, name);
  // The filters, each by the config's id; a range and a switch have a name and no values.
  for (const id of ['kind', 'tag', 'only', 'size', 'rare']) assert.ok(uses.fixed.has(`filter-${id}`), id);
  assert.deepEqual([...uses.members.get('filter-kind')!], [['tool', 'filter-kind-tool'], ['toy', 'filter-kind-toy'], ['treat', 'filter-kind-treat']]);
  assert.deepEqual([...uses.members.get('filter-tag')!.values()], ['filter-tag-red', 'filter-tag-round', 'filter-tag-loud', 'filter-tag-soft']);
  assert.equal(uses.members.get('filter-size'), undefined);
  assert.equal(uses.members.get('filter-rare'), undefined);
  // The sort orders, the cards by the data's ids, the language, the sister sites by folder or host.
  assert.deepEqual([...uses.members.get('sort-changed')!], [['name', 'sort-name'], ['size', 'sort-size'], ['kind', 'sort-kind']]);
  assert.deepEqual([...uses.members.get('view-card')!.values()], fixtureCards.map((card) => `view-card-${card.id}`));
  assert.deepEqual([...uses.members.get('language-shown')!], [['en', 'language-shown-en']]);
  assert.deepEqual([...uses.members.get('language-picked')!], [['en', 'language-picked-en']]);
  assert.deepEqual([...uses.members.get('link-more-search')!], [['https://example.org/sister/', 'link-more-search-sister'], ['https://cards.example/', 'link-more-search-cards-example']]);
  assert.ok(uses.fixed.has('deck-opened'));
  // No family has a member under a key that the list does not have: a key is looked up as it is.
  assert.equal(uses.members.get('filter-nothing'), undefined);
  assert.equal(uses.members.get('view-card-f1'), undefined);
});

test('a list names the ones it wants: a filter without its values, some values, some cards', () => {
  const uses = usesOf(listing({ filters: { kind: ['toy'], tag: [], size: 'every' }, sorts: ['size'], cards: ['f1', 'f3'], sites: ['sister'] }), fixtureCards);
  assert.deepEqual([...uses.members.get('filter-kind')!], [['toy', 'filter-kind-toy']]);
  assert.ok(uses.fixed.has('filter-tag'));
  assert.equal(uses.members.get('filter-tag'), undefined);
  assert.ok(uses.fixed.has('filter-size'));
  assert.ok(!uses.fixed.has('filter-only'), 'a filter the list does not name has no name');
  assert.ok(!uses.fixed.has('filter-rare'));
  assert.deepEqual([...uses.members.get('sort-changed')!.values()], ['sort-size']);
  assert.deepEqual([...uses.members.get('view-card')!], [['f1', 'view-card-f1'], ['f3', 'view-card-f3']]);
  assert.deepEqual([...uses.members.get('link-more-search')!.keys()], ['https://example.org/sister/']);
  assert.equal(uses.members.get('language-shown'), undefined);
});

test('the choice of sections is listed among the filters, by its id', () => {
  const uses = usesOf(listing({ filters: 'every' }, sectionedGame), fixtureCards);
  assert.ok(uses.fixed.has('filter-shelf'));
  assert.deepEqual([...uses.members.get('filter-shelf')!.values()], ['filter-shelf-tool', 'filter-shelf-toy', 'filter-shelf-treat']);
  assert.deepEqual(usesProblems(listing({ filters: { shelf: ['toy'] } }, sectionedGame)), []);
  assert.match(problems({ filters: { shelf: 'every' } }), /count\.uses\.filters: "shelf" is no filter of the config \(there are: kind, tag, only, size, rare\)/);
});

test('members that are not written as a name are said as one, each language by its code', () => {
  const game = listing({ languages: 'every', cards: 'every' }, spokenGame);
  const cards: AnyCard[] = [{ id: 'base:Harvester', name: 'Harvester' }, { id: 'Promo_2', name: 'Promo' }];
  const uses = usesOf(game, cards);
  assert.deepEqual([...uses.members.get('view-card')!], [['base:Harvester', 'view-card-base-harvester'], ['Promo_2', 'view-card-promo-2']]);
  assert.deepEqual([...uses.members.get('language-shown')!.values()], ['language-shown-en', 'language-shown-qaa', 'language-shown-qab']);
  assert.deepEqual(cardUsesProblems(game, cards), []);
});

// ---- The check

test('a sound list has no problem, and the config check and the build read the same', () => {
  const game = listing({ ...EVERY, own: ['deck-opened'] });
  assert.deepEqual(usesProblems(game), []);
  assert.deepEqual(cardUsesProblems(game, fixtureCards), []);
  assert.deepEqual(checkGame(game), []);
  assert.deepEqual(checkUses(game, fixtureCards), []);
  // A game without a list, and cards that are no cards: nothing to check.
  assert.deepEqual(checkUses(fixtureGame, fixtureCards), []);
  assert.deepEqual(checkUses(game, 'not cards'), []);
});

test('a name with a capital letter, or anything but small letters, digits and hyphens, fails the check with a sentence', () => {
  assert.match(problems({ sorts: ['Size'] }), /count\.uses\.sorts: "Size" is no name: a name is written in small letters, digits and hyphens \("size"\)/);
  assert.match(problems({ own: ['Deck-Opened'] }), /count\.uses\.own: "Deck-Opened" is no name: a name is written in small letters, digits and hyphens/);
  assert.match(problems({ own: ['deck opened'] }), /"deck opened" is no name/);
  assert.match(problems({ filters: { kind: ['Toy'] } }), /count\.uses\.filters\.kind: "Toy" is no name/);
  assert.match(problems({ cards: ['F1'] }), /count\.uses\.cards: "F1" is no name/);
  // The whole config check says it, so the build and the data tests do.
  assert.match(checkGame(listing({ sorts: ['Size'] })).join('\n'), /count\.uses\.sorts: "Size" is no name/);
});

test('a name twice fails the check: in one line, and across two things that would share it', () => {
  assert.match(problems({ sorts: ['size', 'size'] }), /count\.uses\.sorts: "size" stands in it twice/);
  assert.match(problems({ own: ['deck-opened', 'deck-opened'] }), /count\.uses\.own: "deck-opened" stands in it twice/);
  assert.match(problems({ filters: { kind: ['toy', 'toy'] } }), /count\.uses\.filters\.kind: "toy" stands in it twice/);
  // A name of the site's own that the kit has, or that a member of a family comes to.
  assert.match(problems({ own: ['filters-opened'] }), /"filters-opened" would be a name of two things, a fixed name of the kit and a name of count\.uses\.own/);
  assert.match(problems({ own: ['theme-dark'] }), /"theme-dark" would be a name of two things/);
  assert.match(problems({ sorts: 'every', own: ['sort-size'] }), /"sort-size" would be a name of two things, "size" of count\.uses\.sorts and a name of count\.uses\.own/);
  assert.match(problems({ filters: { kind: 'every' }, own: ['filter-kind'] }), /"filter-kind" would be a name of two things, the filter "kind" and a name of count\.uses\.own/);
  // A filter whose id makes a name of the kit's, and a sort order that does.
  const reset: AnyGame = { ...fixtureGame, filters: [...fixtureGame.filters, { id: 'reset', kind: 'toggle', field: 'rare' }] };
  assert.match(problems({ filters: 'every' }, reset), /"filter-reset" would be a name of two things, a fixed name of the kit and the filter "reset"/);
  const changed: AnyGame = { ...fixtureGame, sorts: [...fixtureGame.sorts, { id: 'changed', by: [{ field: 'name' }] }] };
  assert.match(problems({ sorts: 'every' }, changed), /"sort-changed" would be a name of two things/);
  // Two members that a name says the same way.
  const cards: AnyCard[] = [{ id: 'a:b', name: 'One' }, { id: 'a-b', name: 'Other' }];
  assert.match(cardUsesProblems(listing({ cards: 'every' }), cards).join('\n'), /count\.uses\.cards: "a:b" and "a-b" would both be counted as "view-card-a-b"/);
  assert.match(cardUsesProblems(listing({ cards: 'every', own: ['view-card-f1'] }), fixtureCards).join('\n'), /"view-card-f1" would be a name of two things, "f1" of count\.uses\.cards and a name of count\.uses\.own/);
});

test('a member the config or the data does not have fails the check', () => {
  assert.match(problems({ sorts: ['speed'] }), /count\.uses\.sorts: "speed" is no sort order of the config \(there are: name, size, kind\): a name is sent only for what the site's own data has/);
  assert.match(problems({ filters: { kind: ['dragon'] } }), /count\.uses\.filters\.kind: "dragon" is no value of the field "kind" \(there are: tool, toy, treat\)/);
  assert.match(problems({ filters: { speed: 'every' } }), /count\.uses\.filters: "speed" is no filter of the config/);
  assert.match(problems({ filters: { size: ['big'] } }), /count\.uses\.filters\.size: "big" is no value of the field "size" \(it has none: write \[\] for the name alone\)/);
  assert.match(problems({ languages: ['de'] }), /count\.uses\.languages: "de" is no language of the config \(there are: en\)/);
  assert.match(problems({ sites: ['wingsearch'] }), /count\.uses\.sites: "wingsearch" is no sister site of site\.otherSites, by its folder \(there are: sister, cards-example\)/);
  // A card is the data's: the config check cannot know it, the check with the cards does.
  assert.deepEqual(usesProblems(listing({ cards: ['f99'] })), []);
  assert.match(cardUsesProblems(listing({ cards: ['f99'] }), fixtureCards).join('\n'), /count\.uses\.cards: "f99" is no card of data\/cards\.json/);
  assert.match(checkUses(listing({ cards: ['f1', 'f99'] }), fixtureCards).join('\n'), /"f99" is no card of data\/cards\.json/);
  // A card whose id has nothing a name could say.
  assert.match(cardUsesProblems(listing({ cards: 'every' }), [{ id: '---', name: 'Dashes' }]).join('\n'), /count\.uses\.cards: "---" has no letter and no digit a name could say it by/);
});

test('a list that is not of its form fails the check, line by line', () => {
  assert.match(problems('every'), /count\.uses is "every": the list of what the count is told of use/);
  assert.match(problems(['filters']), /count\.uses is a list/);
  assert.match(problems(null), /count\.uses is null/);
  assert.match(problems({ filter: 'every' }), /count\.uses: "filter" is no line of the list \(there are: filters, sorts, cards, languages, sites, own\)/);
  assert.match(problems({ sorts: 'all' }), /count\.uses\.sorts is "all": 'every', or a list of names/);
  assert.match(problems({ cards: true }), /count\.uses\.cards is true/);
  assert.match(problems({ filters: ['kind'] }), /count\.uses\.filters is a list: 'every', or a record of filter ids/);
  assert.match(problems({ filters: { kind: 'all' } }), /count\.uses\.filters\.kind is "all"/);
  assert.match(problems({ own: 'deck-opened' }), /count\.uses\.own is "deck-opened": a list of names/);
  // The setting is one of the count's: the config check knows it, and still names one it does not.
  assert.match(checkGame({ ...fixtureGame, count: { visits: VISITS, usage: {} } as unknown as AnyGame['count'] }).join('\n'), /count: "usage" is no setting of the count \(there are: visits, views, uses\)/);
  // What is made of a list with a line that is not of its form is the rest of it, and no more.
  const uses = usesOf(listing({ sorts: 'all', filters: { kind: 'every', speed: 'every' }, own: ['Deck', 'deck-opened'] }), fixtureCards);
  assert.equal(uses.members.get('sort-changed'), undefined);
  assert.ok(uses.fixed.has('filter-kind') && !uses.fixed.has('filter-speed') && !uses.fixed.has('Deck') && uses.fixed.has('deck-opened'));
});
