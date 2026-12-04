import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame } from './define.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import { cardsSchema } from './schema.ts';
import { cardSlugs } from './slugs.ts';
import { checkCards, checkGame, checkSnapshot, checkTranslations } from './validate.ts';

const first = fixtureCards[0]!;
const withCard = (change: Record<string, unknown>) => [{ ...first, ...change }, ...fixtureCards.slice(1)];
const without = (key: string) => {
  const copy: Record<string, unknown> = { ...first };
  delete copy[key];
  return [copy, ...fixtureCards.slice(1)];
};

test('the fixture game and its cards pass', () => {
  assert.deepEqual(checkGame(fixtureGame), []);
  assert.deepEqual(checkCards(fixtureGame, fixtureCards), []);
});

test('a missing required field is reported with the card', () => {
  assert.deepEqual(checkCards(fixtureGame, without('kind')), ['card "f1" (Hammer): required field "kind" is missing']);
  assert.deepEqual(checkCards(fixtureGame, without('name')), ['card "f1": required field "name" is missing']);
  assert.deepEqual(checkCards(fixtureGame, without('size')), [], 'an optional field may be left out');
});

test('a misspelt icon token is reported', () => {
  assert.deepEqual(checkCards(fixtureGame, withCard({ text: 'Pay 1 [coyn].' })), [
    'card "f1" (Hammer): "text" uses the unknown icon [coyn]',
  ]);
});

test('wrong types and values are reported', () => {
  const problems = (change: Record<string, unknown>) => checkCards(fixtureGame, withCard(change));
  assert.match(problems({ kind: 'weapon' })[0]!, /"kind" is "weapon", not one of tool, toy, treat/);
  assert.match(problems({ size: '5' })[0]!, /"size" must be a number, not "5"/);
  assert.match(problems({ size: 12 })[0]!, /"size" is 12, above 9/);
  assert.match(problems({ tags: 'loud' })[0]!, /"tags" must be a list/);
  assert.match(problems({ tags: ['loud', 'shiny'] })[0]!, /"tags" has "shiny"/);
  assert.match(problems({ tags: ['loud', 'loud'] })[0]!, /lists a value twice/);
  assert.match(problems({ rare: false })[0]!, /"rare" must be true or left out/);
  assert.match(problems({ name: '' })[0]!, /"name" must be a non-empty text/);
  assert.match(problems({ note: null })[0]!, /"note" must be a non-empty text, not null/);
  assert.match(problems({ picture: '../secret.png' })[0]!, /"picture" must be a file name/);
  assert.match(problems({ colour: 'red' })[0]!, /unknown field "colour"/);
});

test('ids must be unique', () => {
  assert.deepEqual(checkCards(fixtureGame, [...fixtureCards, { ...first }]), [
    'card "f1" (Hammer): the id is also used by card #1',
  ]);
});

test('cards with the same name get different addresses', () => {
  const twins = [...fixtureCards, { ...first, id: 'f1b' }];
  assert.deepEqual(checkCards(fixtureGame, twins), []);
  const slugs = cardSlugs(twins);
  assert.equal(slugs.get('f1'), 'hammer-f1');
  assert.equal(slugs.get('f1b'), 'hammer-f1b');
  assert.equal(slugs.get('f3'), 'creme-brulee');
});

test('the data must be a list of objects', () => {
  assert.deepEqual(checkCards(fixtureGame, { cards: [] }), ['the card data must be a list of cards']);
  assert.deepEqual(checkCards(fixtureGame, ['x']), ['card #1 is not an object']);
});

test('the id snapshot notices a card that went, came or changed its name', () => {
  const cards = [
    { id: 'a', name: 'Anvil' },
    { id: 'c', name: 'Cart' },
  ];
  assert.deepEqual(checkSnapshot(cards, { a: 'Anvil', c: 'Cart' }), []);
  assert.deepEqual(checkSnapshot(cards, { a: 'Anvil', b: 'Bell', c: 'Kart' }), [
    'id "b" (Bell) is gone',
    'id "c" was "Kart" and is now "Cart"',
  ]);
  assert.deepEqual(checkSnapshot(cards, { a: 'Anvil' }), ['id "c" (Cart) is new']);
});

test('translations may only translate text fields of known cards', () => {
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { f1: { name: 'Kladivo', text: 'Zaplať 1 [coin].' } }), []);
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { zz: { name: 'x' } }), ['translation for unknown card "zz"']);
  assert.match(checkTranslations(fixtureGame, fixtureCards, { f1: { kind: 'toy' } })[0]!, /"kind" is not a text field/);
  assert.match(checkTranslations(fixtureGame, fixtureCards, { f1: { text: '[koin]' } })[0]!, /unknown icon \[koin\]/);
});

test('a broken config is reported', () => {
  const broken = (change: Partial<AnyGame>) => checkGame({ ...fixtureGame, ...change });
  assert.match(broken({ site: { ...fixtureGame.site, basePath: 'fixture' } })[0]!, /basePath/);
  assert.match(broken({ site: { ...fixtureGame.site, origin: 'https://example.org/' } })[0]!, /origin/);
  assert.match(
    broken({ filters: [{ id: 'find', kind: 'toggle', field: 'rare' }] }).join('\n'),
    /filter "find": this id is taken by the kit/,
  );
  // Names that visit counting reads from the address as words typed into a search box. `q` is one of
  // them, and was the kit's own name for the search text: an address from then is still read.
  for (const id of ['q', 's', 'search', 'query', 'keyword']) {
    assert.match(
      broken({ filters: [{ id, kind: 'toggle', field: 'rare' }] }).join('\n'),
      new RegExp(`filter "${id}": visit counting reads a parameter of this name as a search term`),
    );
  }
  assert.doesNotMatch(broken({ filters: [{ id: 'searched', kind: 'toggle', field: 'rare' }] }).join('\n'), /search term/, 'a name that only begins so is free');
  assert.match(
    broken({ filters: [{ id: 'size', kind: 'range', field: 'kind' }] }).join('\n'),
    /a range filter cannot use the oneOf field "kind"/,
  );
  assert.match(broken({ filters: [{ id: 'x', kind: 'toggle', field: 'gone' }] }).join('\n'), /no field "gone"/);
  assert.match(broken({ texts: { en: {} } }).join('\n'), /texts\.en has no "filter\.kind"/);
  assert.match(broken({ languages: ['en', 'de'] }).join('\n'), /language "de" has no table/);
  assert.match(broken({ analytics: { provider: 'ga4', id: 'UA-1' } }).join('\n'), /measurement id/);
  assert.match(broken({ grid: { minCardWidth: 320, cardHeight: 300 } }).join('\n'), /minCardWidth/);
  assert.match(broken({ icons: { 'bad token': { alt: 'x' } } }).join('\n'), /icon "bad token"/);
  // An icon may name its file in public/icons/: a picture's name, no folder.
  assert.deepEqual(broken({ icons: { coin: { alt: 'coin', file: 'coin-mark.webp' } } }), []);
  for (const file of ['../art/coin.svg', 'marks/coin.svg', 'coin', 'coin.txt', '', 7]) {
    assert.match(broken({ icons: { coin: { alt: 'coin', file: file as string } } }).join('\n'), /icon "coin": file is .*the name of a picture in public\/icons\//, String(file));
  }
});

test('the settings a game may leave out are checked when it sets them', () => {
  const broken = (change: Partial<AnyGame>) => checkGame({ ...fixtureGame, ...change }).join('\n');
  const analytics = { provider: 'ga4', id: 'G-TEST123' } as const;
  assert.equal(broken({ analytics: { ...analytics, askAgainAfterDays: 180, oldAnswer: () => null } }), '');
  assert.match(broken({ analytics: { ...analytics, askAgainAfterDays: 0 } }), /askAgainAfterDays is 0/);
  assert.match(broken({ analytics: { ...analytics, askAgainAfterDays: Number.NaN } }), /askAgainAfterDays/);
  assert.match(broken({ analytics: { ...analytics, oldAnswer: 'granted' as never } }), /oldAnswer must be a function/);

  assert.equal(broken({ site: { ...fixtureGame.site, links: [{ name: 'Report a wrong card', url: 'https://example.org/report' }] } }), '');
  assert.match(broken({ site: { ...fixtureGame.site, links: 'https://example.org' as never } }), /site\.links is "https:\/\/example\.org": a list/);
  assert.match(broken({ site: { ...fixtureGame.site, links: [{ name: 'Rules', url: '/rules.pdf' }] } }), /site\.links: .* must be \{ name: 'words', url: 'https:\/\/…' \}/);
  assert.match(broken({ site: { ...fixtureGame.site, links: [{ name: '', url: 'https://example.org' }] } }), /site\.links/);

  assert.equal(broken({ filterGroups: [{ id: 'more', filters: ['tag', 'rare'] }, { id: 'sizes', filters: ['size'], open: false }], texts: { en: { ...fixtureGame.texts.en!, 'group.more': 'More', 'group.sizes': 'Sizes' } } }), '');
  assert.match(broken({ filterGroups: [{ id: 'more', filters: ['tag'] }] }), /texts\.en has no "group\.more"/);
  const groups = (filterGroups: unknown) => broken({ filterGroups: filterGroups as never, texts: { en: { ...fixtureGame.texts.en!, 'group.more': 'More', 'group.rest': 'Rest' } } });
  assert.match(groups({ id: 'more' }), /filterGroups is \[object Object\]: a list/);
  assert.match(groups([{ id: 'More filters', filters: ['tag'] }]), /filterGroups: the id "More filters" must be lower-case letters and digits/);
  assert.match(groups([{ id: 'more', filters: ['tag'] }, { id: 'more', filters: ['rare'] }]), /two groups are called "more"/);
  assert.match(groups([{ id: 'more', filters: ['colour'] }]), /filterGroups "more": no filter "colour"/);
  assert.match(groups([{ id: 'more', filters: [] }]), /filterGroups "more": filters must be a list of filter ids, with one at the least/);
  assert.match(groups([{ id: 'more', filters: ['tag'] }, { id: 'rest', filters: ['rare', 'tag'] }]), /filterGroups "rest": the filter "tag" is in "more" already/);
  assert.match(groups([{ id: 'more', filters: ['tag'], open: 'yes' }]), /filterGroups "more": open is "yes"/);

  assert.equal(broken({ site: { ...fixtureGame.site, idShown: false } }), '');
  assert.match(broken({ site: { ...fixtureGame.site, idShown: 'no' as never } }), /site\.idShown is "no"/);

  assert.equal(broken({ deploy: { branch: 'release/site', onPush: true } }), '');
  assert.match(broken({ deploy: { branch: '', onPush: false } }), /deploy\.branch is ""/);
  assert.match(broken({ deploy: { branch: 'refs/heads/main..x y', onPush: false } }), /deploy\.branch/);
  assert.match(broken({ deploy: { branch: 'main', onPush: 'yes' as never } }), /deploy\.onPush is "yes"/);

  assert.equal(broken({ robots: { disallow: [] } }), '');
  assert.equal(broken({ robots: { disallow: ['ExampleBot', 'Another-Bot_2'] } }), '');
  assert.match(broken({ robots: { disallow: ['*'] } }), /"\*" is not a crawler's name/);
  assert.match(broken({ robots: { disallow: ['Example Bot'] } }), /"Example Bot" is not a crawler's name/);
  assert.match(broken({ robots: { disallow: ['ExampleBot\nDisallow: /'] } }), /is not a crawler's name/, 'nothing reaches the file as a line of its own');
  assert.match(broken({ robots: { disallow: ['ExampleBot', 'examplebot'] } }), /names a crawler twice/);
});

test('the JSON Schema says what the config says', () => {
  const schema = cardsSchema(fixtureGame) as {
    properties: { cards: { items: { required: string[]; properties: Record<string, Record<string, unknown>>; additionalProperties: boolean } } };
  };
  const card = schema.properties.cards.items;
  assert.deepEqual(card.required, ['id', 'name', 'kind', 'tags', 'text']);
  assert.deepEqual(card.properties.kind, { enum: ['tool', 'toy', 'treat'] });
  assert.deepEqual(card.properties.size, { type: 'number', minimum: 0, maximum: 9 });
  assert.deepEqual(card.properties.tags, { type: 'array', items: { enum: ['red', 'round', 'loud', 'soft'] }, uniqueItems: true });
  assert.equal(card.properties.rare!.const, true);
  assert.equal(card.additionalProperties, false);
  assert.match(String(card.properties.text!.description), /\[coin\] \[star\]/);
});
