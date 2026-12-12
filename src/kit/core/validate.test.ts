import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANALYTICS_GONE, type AnyGame } from './define.ts';
import { fixtureCards, fixtureGame, sectionedGame, spokenGame } from './fixture.ts';
import { cardsSchema } from './schema.ts';
import { cardSlugs } from './slugs.ts';
import { parseView, viewQuery } from './url.ts';
import { checkCards, checkGame, checkSnapshot, checkTranslations, checkWhole } from './validate.ts';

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

test('a config that still names `analytics` is refused: the setting left the kit with 0.11.0, and the line is to be taken out', () => {
  // The kit counts without cookies alone (`count`). A site from before has the line, set or `null`:
  // it does not pass in silence, whatever the line holds.
  const named = (line: unknown) => checkGame({ ...fixtureGame, analytics: line } as unknown as AnyGame).join('\n');
  const gone = /`analytics` is no setting of the kit since 0\.11\.0[^\n]*take the line out of src\/game\/config\.ts/;
  // The last is the one thing the type lets the line hold: the sentence itself, which `tsc` prints.
  for (const line of [null, { provider: 'ga4', id: 'an id' }, {}, false, undefined, ANALYTICS_GONE]) assert.match(named(line), gone, JSON.stringify(line));
  assert.match(ANALYTICS_GONE, gone, 'the type check and the config check say one sentence');
  // Said once, and nothing is said of what the line held: there is no form of it that passes.
  assert.equal(named({ provider: 'ga4', id: 'an id' }).split('\n').length, 1);
  // A config without the line is not told of it.
  assert.equal('analytics' in fixtureGame, false);
  assert.deepEqual(checkGame(fixtureGame), []);
});

test('a broken config is reported', () => {
  const broken = (change: Partial<AnyGame>) => checkGame({ ...fixtureGame, ...change });
  assert.match(broken({ site: { ...fixtureGame.site, basePath: 'fixture' } })[0]!, /basePath/);
  assert.match(broken({ site: { ...fixtureGame.site, origin: 'https://example.org/' } })[0]!, /origin/);
  // The names the kit reads from an address itself. `q` was its own name for the search text: an
  // address from then is still read, so a filter of that name would be read as a search.
  for (const id of ['find', 'sort', 'lang', 'q']) {
    assert.match(broken({ filters: [{ id, kind: 'toggle', field: 'rare' }] }).join('\n'), new RegExp(`filter "${id}": this id is taken by the kit`));
  }
  // Every other name is the site's to give: nothing reads an address but the kit.
  for (const id of ['s', 'search', 'query', 'keyword', 'finder']) {
    const named: AnyGame = {
      ...fixtureGame,
      filters: fixtureGame.filters.map((filter) => (filter.id === 'rare' ? { ...filter, id } : filter)),
      texts: { en: { ...fixtureGame.texts.en, [`filter.${id}`]: 'Rare' } },
    };
    assert.deepEqual(checkGame(named), [], id);
    // And it is the filter's parameter in the address, beside a search text that keeps its own.
    const view = parseView(named, `?find=hammer&${id}=1`);
    assert.equal(view.q, 'hammer', id);
    assert.equal(viewQuery(named, view), `?find=hammer&${id}=1`, id);
  }
  assert.match(
    broken({ filters: [{ id: 'size', kind: 'range', field: 'kind' }] }).join('\n'),
    /a range filter cannot use the oneOf field "kind"/,
  );
  assert.match(broken({ filters: [{ id: 'x', kind: 'toggle', field: 'gone' }] }).join('\n'), /no field "gone"/);
  assert.match(broken({ texts: { en: {} } }).join('\n'), /texts\.en has no "filter\.kind"/);
  assert.match(broken({ languages: ['en', 'de'] }).join('\n'), /language "de" has no table/);
  assert.match(broken({ grid: { minCardWidth: 320, cardHeight: 300 } }).join('\n'), /minCardWidth/);
  assert.match(broken({ icons: { 'bad token': { alt: 'x' } } }).join('\n'), /icon "bad token"/);
  // An icon may name its file in public/icons/: a picture's name, no folder.
  assert.deepEqual(broken({ icons: { coin: { alt: 'coin', file: 'coin-mark.webp' } } }), []);
  for (const file of ['../art/coin.svg', 'marks/coin.svg', 'coin', 'coin.txt', '', 7]) {
    assert.match(broken({ icons: { coin: { alt: 'coin', file: file as string } } }).join('\n'), /icon "coin": file is .*the name of a picture in public\/icons\//, String(file));
  }
  // An icon may be a word in place of a picture, or a picture drawn in the colour of the text.
  assert.deepEqual(broken({ icons: { coin: { alt: 'coin', word: '4+' }, star: { alt: 'to', word: '→' } } }), []);
  assert.deepEqual(broken({ icons: { coin: { alt: 'coin', ink: true }, star: { alt: 'star', file: 'star-mark.svg', ink: false } } }), []);
  for (const word of ['', ' ', ' open', 'a word that is far too long', 'two\nlines', 7, null]) {
    assert.match(broken({ icons: { coin: { alt: 'coin', word: word as string } } }).join('\n'), /icon "coin": word is [\s\S]*a letter, a number or a short word/, String(word));
  }
  assert.match(broken({ icons: { coin: { alt: 'coin', word: 'C', file: 'coin.svg' } } }).join('\n'), /icon "coin": an icon is a word or a picture/);
  assert.match(broken({ icons: { coin: { alt: 'coin', word: 'C', ink: true } } }).join('\n'), /icon "coin": an icon is a word or a picture/);
  assert.match(broken({ icons: { coin: { alt: 'coin', ink: 'yes' as never } } }).join('\n'), /icon "coin": ink is "yes"/);
  assert.match(broken({ icons: { coin: { alt: ' ', word: 'C' } } }).join('\n'), /icon "coin" has no text alternative/, 'a word still says what it stands for');
});

test('the address of the list the browser tests work on (e2e.whole) turns filters on and nothing else, is written as the site writes it, and shows every card', () => {
  const withWhole = (whole: unknown, change: Partial<AnyGame> = {}) =>
    checkWhole({ ...fixtureGame, ...change, e2e: { ...fixtureGame.e2e, filter: { id: 'tag', value: 'loud' }, ...change.e2e, whole: whole as string } }, fixtureCards).join('\n');
  // A game that names none has nothing to check, whatever else it sets.
  assert.deepEqual(checkWhole(fixtureGame, fixtureCards), []);
  assert.deepEqual(checkWhole(sectionedGame, fixtureCards), []);
  assert.deepEqual(checkWhole(spokenGame, fixtureCards), []);
  // The list with every kind chosen is the whole list: every card has a kind.
  assert.equal(withWhole('?kind=tool,toy,treat'), '');
  // A query, and no more than one.
  for (const whole of ['', '?', 'kind=tool,toy,treat', '/fixture/?kind=tool,toy,treat', '?kind=tool,toy,treat#cards', '?kind=tool?kind=toy', 7, null]) {
    assert.match(withWhole(whole), /^e2e\.whole is .*: the address of the whole list as a query/, String(whole));
  }
  // Filters and nothing else: no search, no sort order, no language, nothing the game does not know.
  for (const [whole, name] of [['?find=hammer', 'find'], ['?kind=tool,toy,treat&sort=size', 'sort'], ['?kind=tool,toy,treat&lang=en', 'lang'], ['?kind=tool,toy,treat&from=a+friend', 'from']] as const) {
    assert.match(withWhole(whole), new RegExp(`e2e\\.whole: "${name}" is no filter of the game`), whole);
  }
  assert.match(withWhole('?kind=tool&kind=toy,treat'), /e2e\.whole: "kind" stands in it more than once/);
  // As the site writes it: the values in the order of the field, the filters in the order of the config.
  assert.match(withWhole('?kind=toy,tool,treat'), /e2e\.whole is "\?kind=toy,tool,treat", and the site writes that view as "\?kind=tool,toy,treat"/);
  assert.match(withWhole('?kind=tool,toy,treat,gone'), /the site writes that view as "\?kind=tool,toy,treat"/, 'a value the field does not have');
  assert.match(withWhole('?size=1..6&kind=tool,toy,treat'), /the site writes that view as "\?kind=tool,toy,treat&size=1\.\.6"/);
  // A range is read as the page reads it, with what the cards hold: one that leaves no card out is no
  // filter there, and the page writes no parameter for it. The tests would compare with an address
  // that the page never has.
  const sized = fixtureCards.filter((card) => typeof card.size === 'number');
  for (const range of ['0..6', '0..9']) {
    const named = checkWhole({ ...fixtureGame, e2e: { ...fixtureGame.e2e, filter: { id: 'tag', value: 'loud' }, whole: `?kind=tool,toy,treat&size=${range}` } }, sized).join('\n');
    assert.match(named, /the site writes that view as "\?kind=tool,toy,treat"/, `a range over every card (${range})`);
  }
  // Every card: a list that leaves some out is not the one the tests count on.
  assert.match(withWhole('?kind=tool,toy'), /e2e\.whole shows 6 of 7 cards/);
  assert.match(withWhole('?kind=tool,toy,treat&size=1..6'), /e2e\.whole shows 5 of 7 cards/, 'a card without a size, and one below the range');
  // The filter of the fixtures is turned on and off by itself: not one of the address's own.
  assert.match(withWhole('?kind=tool,toy,treat', { e2e: { ...fixtureGame.e2e, filter: { id: 'kind', value: 'toy' } } }), /e2e\.filter is "kind", which e2e\.whole turns on/);
  // Not with sections.
  assert.match(checkWhole({ ...sectionedGame, e2e: { ...fixtureGame.e2e, whole: '?tag=loud' } }, fixtureCards).join('\n'), /e2e\.whole is not for a game with sections/);
  // A game in more than one language may name one: the tests of the languages open the list by it.
  assert.deepEqual(checkWhole({ ...spokenGame, e2e: { ...fixtureGame.e2e, filter: { id: 'tag', value: 'loud' }, whole: '?kind=tool,toy,treat' } }, fixtureCards), []);
});

test('the settings a game may leave out are checked when it sets them', () => {
  const broken = (change: Partial<AnyGame>) => checkGame({ ...fixtureGame, ...change }).join('\n');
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

  // The site icon: a picture in public/, false for none, or nothing said.
  for (const icon of ['mark.png', 'favicon.ico', 'site/icon-192.webp', false] as const) assert.equal(broken({ site: { ...fixtureGame.site, icon } }), '', String(icon));
  for (const icon of ['', 'mark', 'mark.txt', '/mark.png', '../mark.png', 'https://example.org/mark.png', true, null]) {
    assert.match(broken({ site: { ...fixtureGame.site, icon: icon as never } }), /site\.icon is .*: a picture in public\//, String(icon));
  }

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
  // A note is a text, and it has a group to stand above.
  assert.equal(broken({ robots: { disallow: ['ExampleBot'], note: 'Crawlers that gather text.\n\nUser-agent: * is no rule here.' } }), '');
  for (const note of ['', '  \n', 7, null]) assert.match(broken({ robots: { disallow: ['ExampleBot'], note: note as string } }), /robots\.note is .*a text for whoever reads robots\.txt/s, String(note));
  assert.match(broken({ robots: { disallow: [], note: 'Nobody is asked to stay out.' } }), /robots\.note stands above the group .* there is no group/);
});

test('the switch for the files on a ground says yes or no, and nothing else', () => {
  // The game as the scripts read it: the config with the settings of src/game/build.ts.
  const withSwitch = (ground: unknown) => checkGame({ ...fixtureGame, ground } as AnyGame);
  assert.deepEqual(withSwitch({ show: true }), []);
  assert.deepEqual(withSwitch({ show: false }), []);
  assert.deepEqual(withSwitch(undefined), [], 'a site without such a file names none');
  // A switch that is read as "shown" because it does not say "false" would show what the owner took off.
  for (const wrong of [{ show: 'false' }, { show: 0 }, {}, { hide: true }, { show: false, files: ['public/art/quay.webp'] }, false, null, 'off', [false]]) {
    assert.deepEqual(
      withSwitch(wrong),
      [`ground is ${JSON.stringify(wrong)}: { show: true } shows the files that stand on a ground, { show: false } takes every one of them off the site`],
      JSON.stringify(wrong),
    );
  }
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

test('a game in more than one language names each: its code, its own name, what the first language calls it, what is said of it', () => {
  assert.deepEqual(checkGame(spokenGame), []);
  const spoken = (change: Partial<AnyGame>): AnyGame => ({ ...spokenGame, ...change });
  const found = (game: AnyGame, words: RegExp) => assert.ok(checkGame(game).some((problem) => words.test(problem)), `${String(words)} in\n${checkGame(game).join('\n')}`);
  // The code stands in the address and in `<html lang>`.
  found(spoken({ languages: ['en', 'de_AT'], texts: { ...spokenGame.texts, de_AT: { 'language.de_AT': 'x' } } }), /language "de_AT": a language is named by its code/);
  found(spoken({ languages: ['en', 'qaa', 'QAA'] }), /language "QAA" is in languages twice/);
  // The choice of languages shows two names for each.
  found(spoken({ texts: { ...spokenGame.texts, qab: {} } }), /texts\.qab has no "language\.qab": the language's own name/);
  found(spoken({ texts: { ...spokenGame.texts, en: { ...spokenGame.texts.en, 'language.qab': '' } } }), /texts\.en has no "language\.qab": what the first language calls it/);
  // English names itself in the kit's own table, wherever it stands in the list.
  assert.deepEqual(checkGame(spoken({ languages: ['qaa', 'en'], languageSettings: {}, texts: { qaa: { ...spokenGame.texts.en, 'language.qaa': 'Longishaeno' }, en: {} } })), []);
  // A game in one language needs none of it.
  assert.deepEqual(checkGame(fixtureGame), []);
  // What is said of a language.
  const settings = (languageSettings: unknown) => spoken({ languageSettings: languageSettings as AnyGame['languageSettings'] });
  found(settings({ xx: { dir: 'rtl' } }), /languageSettings: "xx" is not in languages/);
  found(settings({ qab: { dir: 'right' } }), /languageSettings\.qab: dir is "right"/);
  found(settings({ qab: { locale: 'en GB' } }), /languageSettings\.qab: locale is "en GB"/);
  found(settings({ qab: { fromBrowser: 'yes' } }), /languageSettings\.qab: fromBrowser is "yes"/);
  found(settings({ en: { fromBrowser: true } }), /languageSettings\.en: fromBrowser .* the first needs no saying/);
  found(settings({ qab: { partial: 1 } }), /languageSettings\.qab: partial is 1/);
  found(settings({ qab: { rtl: true } }), /languageSettings\.qab: "rtl" is no setting of a language/);
  found(settings(['qab']), /languageSettings is /);
  assert.deepEqual(checkGame(settings({ en: { locale: 'en-GB' }, qab: { dir: 'rtl', partial: true }, qaa: { fromBrowser: true } })), []);
  // The mark on the button is an icon of the game.
  assert.deepEqual(checkGame(spoken({ marks: { language: 'coin' } })), []);
  found(spoken({ marks: { language: 'globe' } }), /marks\.language: "globe" is no icon of this game/);
  // So is the mark on the button of the note. Another place has none.
  assert.deepEqual(checkGame(spoken({ marks: { language: 'coin', note: 'coin' } })), []);
  found(spoken({ marks: { note: 'info' } }), /marks\.note: "info" is no icon of this game/);
  found(spoken({ marks: { card: 'coin' } as AnyGame['marks'] }), /marks: "card" is no place for a mark \(there are: language, note\)/);
});

test('what a site says of the note: the words that mean the printed edition, and the repository a correction goes to', () => {
  const noted = (note: unknown): AnyGame => ({ ...spokenGame, note: note as AnyGame['note'] });
  const found = (note: unknown, words: RegExp) => assert.ok(checkGame(noted(note)).some((problem) => words.test(problem)), `${String(words)} in\n${checkGame(noted(note)).join('\n')}`);
  for (const note of [{}, { printed: ['printed'] }, { printed: [] }, { corrections: { repository: 'someone/some-search' } }, { printed: ['printed', 'box'], corrections: { repository: 'someone/some-search', template: 'wording.yml' } }]) {
    assert.deepEqual(checkGame(noted(note)), [], JSON.stringify(note));
  }
  found('printed', /^note is "printed"/);
  found(['printed'], /^note is /);
  found({ printed: 'printed' }, /note\.printed is "printed": the words of the language files/);
  found({ printed: ['printed', ''] }, /note\.printed is /);
  found({ printed: ['printed', 7] }, /note\.printed is /);
  found({ machine: ['machine'] }, /note: "machine" is no setting of the note \(there are: printed, corrections\)/);
  found({ corrections: 'someone/some-search' }, /note\.corrections is "someone\/some-search": \{ repository/);
  found({ corrections: {} }, /note\.corrections\.repository is undefined/);
  // The repository alone: an address, a folder of it or a name without its owner is none.
  for (const repository of ['https://github.com/someone/some-search', 'some-search', 'someone/some-search/issues', 'someone/some search', 'someone/x?template=other.yml', '']) {
    found({ corrections: { repository } }, /note\.corrections\.repository is .*: the site's repository on GitHub as "<owner>\/<name>"/);
  }
  for (const template of ['translation', '../translation.yml', 'forms/translation.yml', 'translation.yml&title=x', 7]) {
    found({ corrections: { repository: 'someone/some-search', template } }, /note\.corrections\.template is .*: the file of the issue form/);
  }
  found({ corrections: { repository: 'someone/some-search', label: 'translation' } }, /note\.corrections: "label" is no setting of it/);
});

test('a site that takes the note words each source its language files name, but for the printed edition', () => {
  const file = { f1: { name: 'Kladivo', text: 'Zaplať 1 [coin].', $from: { text: 'machine', name: 'printed' } }, f2: { name: 'Vlk', $from: { name: 'players' } }, f3: { text: 'Tah.', $from: { text: 'machine' } } };
  const labels = { 'field.name': 'Name', 'field.text': 'Card text' };
  const noted = (note: AnyGame['note'], texts: Record<string, string> = {}): AnyGame => ({ ...fixtureGame, note, texts: { en: { ...fixtureGame.texts.en, ...labels, ...texts } } });
  // A site that says nothing of the note has a part of its own for it, or none: the words are its own to show.
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, file), []);
  assert.deepEqual(checkTranslations(noted({ printed: ['printed'] }), fixtureCards, file), [
    '"$from" says "machine" of 2 texts, and the note has no words for it: add "note.from.machine" to texts.en (what the note says such a text is), or name the word in note.printed',
    '"$from" says "players" of 1 text, and the note has no words for it: add "note.from.players" to texts.en (what the note says such a text is), or name the word in note.printed',
  ]);
  // With no word for the printed edition, that one is a source like the others.
  assert.equal(checkTranslations(noted({}), fixtureCards, file).length, 3);
  assert.deepEqual(checkTranslations(noted({ printed: ['printed'] }, { 'note.from.machine': 'machine translation', 'note.from.players': 'translated by players' }), fixtureCards, file), []);
  assert.deepEqual(checkTranslations(noted({ printed: ['printed', 'players'] }, { 'note.from.machine': 'machine translation' }), fixtureCards, file), []);
  // An empty text is none.
  assert.equal(checkTranslations(noted({ printed: ['printed', 'players'] }, { 'note.from.machine': '' }), fixtureCards, file).length, 1);
  // A row of the note begins with the label of its text: each field the note may name has one. A field
  // whose texts are all the printed edition's is never named, and needs none.
  const worded = { 'note.from.machine': 'machine translation', 'note.from.players': 'translated by players' };
  assert.deepEqual(checkTranslations(noted({ printed: ['printed'] }, { ...worded, 'field.text': '' }), fixtureCards, file), ['the note names the text "text", and it has no label: add "field.text" to texts.en']);
  assert.deepEqual(checkTranslations(noted({ printed: ['printed'] }, { ...worded, 'field.name': '' }), fixtureCards, file), ['the note names the text "name", and it has no label: add "field.name" to texts.en']);
  assert.deepEqual(checkTranslations(noted({ printed: ['printed', 'players'] }, { ...worded, 'field.name': '' }), fixtureCards, file), []);
  // A text the file says nothing of is named by the note too.
  assert.deepEqual(checkTranslations(noted({ printed: ['printed'] }, { 'field.name': '' }), fixtureCards, { f1: { name: 'Kladivo' } }), ['the note names the text "name", and it has no label: add "field.name" to texts.en']);
});

test('a file of card texts may say what each of its texts is from, and of no other text', () => {
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { f1: { name: 'Kladivo', text: 'Zaplať 1 [coin].', $from: { text: 'machine', name: 'printed' } } }), []);
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { f1: { name: 'Kladivo', $from: { text: 'machine' } } }), [
    'translation of "f1": "$from" speaks of "text", which this entry does not translate',
  ]);
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { f1: { name: 'Kladivo', $from: 'machine' } }), [
    'translation of "f1": "$from" is "machine": an object of text field → what the text is from',
  ]);
  assert.deepEqual(checkTranslations(fixtureGame, fixtureCards, { f1: { name: 'Kladivo', $from: { name: '' } } }), [
    'translation of "f1": "$from.name" is "": a word of the site\'s own for where the text is from',
  ]);
});

test('the count without cookies: an address a browser can be sent to, on another host, and no text of it emptied', () => {
  const counted = (count: unknown, change: Partial<AnyGame> = {}) => checkGame({ ...fixtureGame, ...change, count: count as AnyGame['count'] }).join('\n');
  const visits = 'https://fixture.counter.example/count';
  const views = 'https://shared.counter.example/count';
  // What a site may write.
  assert.equal(counted({ visits }), '');
  assert.equal(counted({ visits, views: '' }), '');
  assert.equal(counted({ visits, views }), '');
  assert.equal(counted({ visits: '' }), '', 'an empty address is a count switched off');
  assert.equal(counted({ visits: '', views: '' }), '');
  assert.equal(counted({ visits: '', views }), '', 'the second address may wait for the first');
  assert.equal(counted(undefined), '');
  // The setting is an object with the two addresses and nothing else.
  assert.match(counted(visits), /count is "https:\/\/fixture\.counter\.example\/count": \{ visits: /);
  assert.match(counted(null), /count is null: \{ visits: /);
  assert.match(counted([visits]), /count is a list/);
  assert.match(counted({ visits, id: 'an-id' }), /count: "id" is no setting of the count \(there are: visits, views, uses\)/);
  assert.match(counted({ views }), /count\.visits is undefined: a count address is like/);
  // An address is one a request can be sent to as it stands.
  const wrong: [string, RegExp][] = [
    ['fixture.counter.example/count', /a count address is like 'https:\/\/<code>\.goatcounter\.com\/count';/],
    ['http://fixture.counter.example/count', /it begins with https:\/\//],
    ['https://name:word@fixture.counter.example/count', /it holds no name and no password/],
    ['https://fixture.counter.example/count?p=/', /nothing follows \/count/],
    ['https://fixture.counter.example/count?', /nothing follows \/count/],
    ['https://fixture.counter.example/count#top', /nothing follows \/count/],
    ['https://fixture.counter.example', /it ends in \/count/],
    ['https://fixture.counter.example/', /it ends in \/count/],
    ['https://fixture.counter.example/count/', /it ends in \/count/],
    ['https://fixture.counter.example/count.js', /it ends in \/count/],
    ['https://Fixture.Counter.example/count', /write it as a browser does, "https:\/\/fixture\.counter\.example\/count"/],
    ['https://fixture.counter.example:443/count', /write it as a browser does/],
    [' https://fixture.counter.example/count', /write it as a browser does/],
    ['https://example.org/count', /on another host than the site itself/],
  ];
  for (const [address, problem] of wrong) {
    assert.match(counted({ visits: address }), problem, address);
    assert.match(counted({ visits, views: address }), new RegExp(`count\\.views is .*${problem.source}`), address);
  }
  assert.match(counted({ visits: 'fixture.counter.example/count' }), /count\.visits is "fixture\.counter\.example\/count": a count address is like .*; an empty address counts nothing/);
  assert.match(counted({ visits: 7 }), /count\.visits is 7: a count address/);
  assert.match(counted({ visits, views: null }), /count\.views is null: .*left out or empty, no page view is counted/);
  // Page views are counted somewhere else than visits.
  assert.match(counted({ visits, views: visits }), /count\.views is the address of count\.visits/);
  // What the page says of the count may be worded anew, and not emptied, while the site counts.
  const texts = (table: Record<string, string>) => ({ texts: { en: { ...fixtureGame.texts.en, ...table } } });
  assert.equal(counted({ visits }, texts({ 'count.said': 'Visits are counted by GoatCounter, without cookies.' })), '');
  assert.match(counted({ visits }, texts({ 'count.said': ' ' })), /texts\.en: "count\.said" is empty: a site whose visits are counted says so on the page/);
  assert.match(counted({ visits }, texts({ 'count.said.uses': '' })), /texts\.en: "count\.said\.uses" is empty/);
  assert.equal(counted({ visits: '' }, texts({ 'count.said': '' })), '', 'a site that counts nothing says nothing');
  assert.equal(counted(undefined, texts({ 'count.said': '' })), '');
});
