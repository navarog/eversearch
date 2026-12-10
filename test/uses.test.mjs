// What the count without cookies is told of what is used (`count.uses` in src/game/config.ts;
// docs/KIT.md, "count what is used"): the list of the names, what it comes to, who may tell a name
// and what a call may hand over. The kit checks the list's form and sends a name of the list alone;
// this holds what is the site's: which things the list names, that an entry's name is its id of the
// data and nothing else, that every name of the site's own controls has a control that tells it,
// and that a call in src/game/ hands the door a name written out at the call and nothing a visitor
// typed, no address and nothing the browser keeps. e2e/uses.spec.ts holds the same on the built
// page: what each control sends.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, root } from '../scripts/lib/game.mjs';
import { USES } from '../src/game/config.ts';
import { BOXES, COLOURS, GAMES, KINDS, TRAITS } from '../src/game/transform.ts';
import { countAddresses } from '../src/kit/core/define.ts';
import { KIT_NAMES, LINK_KINDS, SEARCH_KINDS, THEME_CHOICES, everyName, usesOf, usesProblems } from '../src/kit/core/uses.ts';

const game = await loadGame();
const cards = loadCards();
const read = (file) => readFileSync(path.join(root, file), 'utf8');
/** The site with its list, whether its `count` line is in the config or out: what the list comes to is held either way. */
const listed = { ...game, count: { visits: 'https://counter.example/count', uses: USES } };
/** A value of the data as a name says it: small letters, digits and hyphens. */
const inName = (value) => value.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The names of the site's own controls, each with a word of what it stands for: the list of the config, written out once more. */
const OWN = [
  'info-opened',
  'missing-opened',
  'credits-documents',
  'credits-players',
  'card-related',
  'card-with-list',
  'link-card-page',
  'link-card-source',
  'link-rulebook',
  'link-document',
  'link-players-list',
  'link-say-so',
];

test('the list of what the count is told: every filter with its values but "works with" by its name alone, every order, entry, language and sister site, and the names of the site\'s own controls', () => {
  assert.deepEqual(
    USES,
    { filters: { game: 'every', box: 'every', kind: 'every', colour: 'every', trait: 'every', with: [] }, sorts: 'every', cards: 'every', languages: 'every', sites: 'every', own: OWN },
    'USES in src/game/config.ts: a change of the list is made here too, and in what README.md and CLAUDE.md ("Publishing") say of the names',
  );
  // The list is the one the `count` line hands over, where that line hands one over: whether it does
  // is the setting, which test/publish.test.mjs holds. No name of use is sent where no visit is: a
  // list beside no count address is a slip.
  if (game.count?.uses !== undefined) {
    assert.deepEqual(game.count.uses, USES, 'count.uses in src/game/config.ts is the list');
    assert.notEqual(countAddresses(game).visits, '', 'a list of what is used in a site that counts no visit');
  }
  assert.deepEqual(usesProblems(listed), [], 'the kit\'s check of the list');

  // What the list comes to, written out from the site's own data and not by the kit's function: the
  // kit's fixed names, a name for each filter and for each control of the site's own, and for each
  // family its members as the config and the data have them.
  const sorts = game.sorts.map((sort) => sort.id);
  const sisters = game.site.otherSites.map((other) => new URL(other.url).pathname.split('/').filter(Boolean)[0]);
  const expected = [
    ...KIT_NAMES,
    ...['game', 'box', 'kind', 'colour', 'trait', 'with'].map((id) => `filter-${id}`),
    ...OWN,
    ...SEARCH_KINDS.map((kind) => `search-typed-${kind}`),
    ...THEME_CHOICES.map((choice) => `theme-${choice}`),
    ...LINK_KINDS.map((kind) => `link-out-${kind}`),
    ...GAMES.map((id) => `filter-game-${inName(id)}`),
    ...BOXES.map((box) => `filter-box-${inName(box)}`),
    ...KINDS.map((kind) => `filter-kind-${inName(kind)}`),
    ...COLOURS.map((colour) => `filter-colour-${inName(colour)}`),
    ...TRAITS.map((trait) => `filter-trait-${inName(trait)}`),
    ...sorts.map((id) => `sort-${id}`),
    ...cards.map((card) => `view-card-${inName(card.id)}`),
    ...game.languages.flatMap((code) => [`language-shown-${inName(code)}`, `language-picked-${inName(code)}`]),
    ...sisters.map((folder) => `link-more-search-${folder}`),
  ];
  const names = everyName(usesOf(listed, cards));
  assert.equal(new Set(names).size, names.length, 'a name twice in the list');
  assert.deepEqual(names.toSorted(), expected.toSorted(), 'the names the list comes to');
  for (const name of names) assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${name}: a name is small letters, digits and hyphens`);
  // The values the test's reckoning stands on are the config's: a filter of another field would not be seen above.
  assert.deepEqual(game.filters.map((filter) => [filter.id, filter.field]), [['game', 'game'], ['box', 'box'], ['kind', 'kind'], ['colour', 'colour'], ['trait', 'traits'], ['with', 'with']]);
  assert.deepEqual(sorts, ['kind', 'name', 'box', 'points']);
  assert.equal(sisters.length, 4);

  // "Works with" is told by the filter's name alone: no name says what was picked.
  const uses = usesOf(listed, cards);
  assert.ok(uses.fixed.has('filter-with'));
  assert.equal(uses.members.get('filter-with'), undefined, 'a name for what "works with" was set to');
  assert.deepEqual(names.filter((name) => name.startsWith('filter-with-')), []);
});

test('an entry is named by its id of the data and by nothing else', () => {
  const byId = usesOf(listed, cards).members.get('view-card');
  assert.equal(byId.size, cards.length, 'a name for every entry, and for nothing else');
  const names = new Set();
  for (const card of cards) {
    // The id as it is, with its colon as a hyphen: `base:farm` is `view-card-base-farm`.
    assert.match(card.id, /^[a-z0-9-]+:[a-z0-9-]+$/, `${card.id}: an id of another form`);
    assert.equal(byId.get(card.id), `view-card-${card.id.replace(':', '-')}`, card.id);
    names.add(byId.get(card.id));
  }
  assert.equal(names.size, cards.length, 'two entries that would be counted as one');
  // Nothing else of an entry is a key of the family: not its name, and not the piece of its address.
  for (const card of cards.slice(0, 50)) {
    assert.equal(byId.get(card.name), undefined, `${card.name}: an entry told by its name`);
    assert.equal(byId.get(card.id.replace(':', '-')), undefined, `${card.id}: an entry told by a piece of an address`);
  }
});

/** The files of src/game/ that the page is built from: the code of the site's own controls. */
const code = readdirSync(path.join(root, 'src/game'), { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts'))
  .map((entry) => `src/game/${entry.name}`);
const DOOR = 'src/game/tell.ts';
/** The kit's names that a control of the site's own tells, because it does what the kit's control does. */
const KIT_TOLD = ['filter-reset', 'filter-with'];

/**
 * What is wrong with the calls of the door in one file, and the names it tells. A call hands over a
 * name written out at the call (`tell('info-opened')`, `telling('link-document')`, `tells="link-say-so"`
 * on the footer's line, which is typed as a name of the list), or the game of the switch's own loop
 * (`tellGame(id)`). Anything else could be a word of the visitor's or of the page.
 */
function calls(file, text) {
  const problems = [];
  const names = [];
  if (file !== DOOR) {
    if (/\bcount(Event|Typed|List|Drawn|View|Visit|Uses)\b|kit\/app\/count/.test(text)) problems.push(`${file}: the kit's door is called past ${DOOR}`);
    for (const [, callee, handed] of text.matchAll(/\b(tell|telling)\(([^()]*)\)/g)) {
      const name = /^'([a-z0-9-]+)'$/.exec(handed.trim())?.[1];
      if (name !== undefined) names.push(name);
      else if (!(callee === 'telling' && handed === 'tells' && /\btells: OwnUse\b/.test(text))) problems.push(`${file}: ${callee}(${handed}) hands the door something that is no name written out at the call`);
    }
    for (const [, name] of text.matchAll(/\btells="([^"]*)"/g)) names.push(name);
    for (const [, handed] of text.matchAll(/\btellGame\(([^()]*)\)/g)) {
      if (handed !== 'id' || !text.includes('{GAMES.map((id) => {')) problems.push(`${file}: tellGame(${handed}) hands the door something that is no game of the switch's own loop`);
    }
    if (/\btell(ing|Game)?\((?![^()]*\))/.test(text)) problems.push(`${file}: a call of the door that this test cannot read: what it hands over is written in one pair of brackets`);
  }
  for (const name of names) if (![...OWN, ...KIT_TOLD].includes(name)) problems.push(`${file}: "${name}" is no name of the site's own controls (USES.own in src/game/config.ts) and none of ${KIT_TOLD.join(', ')}`);
  return { problems, names };
}

test('every name of the site\'s own has a control that tells it, and a call hands the door a name written out at the call and nothing else', () => {
  const told = new Set();
  for (const file of code) {
    const { problems, names } = calls(file, read(file));
    assert.deepEqual(problems, []);
    for (const name of names) told.add(name);
  }
  assert.deepEqual(OWN.filter((name) => !told.has(name)), [], 'names of the list that no control tells');
  assert.deepEqual(KIT_TOLD.filter((name) => !told.has(name)), [], 'the kit\'s names that "Reset" and "works with" tell');
  assert.match(read('src/game/Site.tsx'), /\n {12}tellGame\(id\);\n/, 'the switch between the games tells the game that was pressed');

  // The door itself: it hands the kit a name of its typed list, and for the games the filter's name
  // with a game of the config. The kit looks both up, and what is not in the list is not sent.
  const door = read(DOOR);
  assert.deepEqual(door.match(/\bcountEvent\([^()]*\)/g), ['countEvent(name)', "countEvent('filter-game', game)"], `${DOOR}: what it hands the kit`);
  assert.match(door, /\nexport function tell\(name: OwnUse \| KitUse\): void \{\n/);
  assert.match(door, /\nexport function tellGame\(game: GameId\): void \{\n/);
  assert.match(door, /\nexport type OwnUse = \(typeof USES\.own\)\[number\];\n/);
  assert.match(door, /\ntype KitUse = 'filter-reset' \| 'filter-with';\n/);
  assert.doesNotMatch(door, /\b(location|document|window|history|navigator|localStorage|sessionStorage|cookie)\b/, `${DOOR} reads something of the page or of the browser`);

  // The rule fails for a call that hands over what was typed, puts a name together, tells a name that
  // is not in the list, or goes past the door.
  const site = read('src/game/Site.tsx');
  const broken = (change) => {
    const changed = change(site);
    assert.notEqual(changed, site);
    return calls('src/game/Site.tsx', changed).problems.join('\n');
  };
  assert.match(broken((text) => text.replace("tell('filter-with');", 'tell(event.target.value);')), /tell\(event\.target\.value\) hands the door something that is no name/);
  assert.match(broken((text) => text.replace("telling('link-document')", 'telling(`link-${doc.id}`)')), /hands the door something that is no name/);
  assert.match(broken((text) => text.replace("tell('filter-reset');", "tell('reset-pressed');")), /"reset-pressed" is no name of the site's own controls/);
  assert.match(broken((text) => text.replace('tellGame(id);', 'tellGame(chosen);')), /tellGame\(chosen\) hands the door something that is no game/);
  assert.match(broken((text) => text.replace('tellGame(id);', 'tellGame(currentView().q);')), /cannot read/);
  assert.match(broken((text) => text.replace("tell('filter-reset');", "countEvent('filter-reset');")), /the kit's door is called past src\/game\/tell\.ts/);
  assert.match(broken((text) => text.replace("tell('filter-reset');", 'tell(nameOf(view));')), /cannot read/);
});

test('README.md names the names of the site\'s own controls, and the config says what each stands for', () => {
  // Without the list in the `count` line, or without that line, the README does not name the names
  // (test/publish.test.mjs holds what it says to the setting).
  if (game.count?.uses === undefined) return;
  const readme = read('README.md').replace(/\s+/g, ' ');
  const from = readme.indexOf('the names of this site\'s own controls');
  const to = readme.indexOf('A link is named by its kind, never by its address.');
  assert.ok(from > 0 && to > from, 'README.md, "Publishing": the sentence that names the site\'s own controls');
  const named = [...readme.slice(from, to).matchAll(/`([a-z0-9-]+)`/g)].map(([, name]) => name).filter((name) => name !== 'own');
  assert.deepEqual(named, OWN, 'README.md, "Publishing": the names of the site\'s own controls, as the list has them');
  // And each example of a name in that point is a name the site can send.
  const names = new Set(everyName(usesOf(listed, cards)));
  const point = readme.slice(readme.indexOf('- **What is used.**'), readme.indexOf('- **What is not.**'));
  const examples = [...point.matchAll(/`((?:search|filter|filters|sort|card|view|list|error|theme|language|link|info|missing|credits)-[a-z0-9-]+)`/g)].map(([, name]) => name);
  assert.ok(examples.length > 30, `only ${examples.length} names found in README.md: the pattern does not fit the point`);
  assert.deepEqual(examples.filter((name) => !names.has(name)), [], 'README.md, "Publishing": names that the site cannot send');
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  const inNotes = [...notes.slice(notes.indexOf('- After the visit, `visits` is sent a name'), notes.indexOf('- Of the address the sender reads the host name')).matchAll(/`((?:search|filter|sort|view|language|link|note)-[a-z0-9-]+)`/g)].map(([, name]) => name);
  assert.ok(inNotes.length > 10, `only ${inNotes.length} names found in CLAUDE.md: the pattern does not fit the point`);
  assert.deepEqual(inNotes.filter((name) => !names.has(name)), [], 'CLAUDE.md, "Publishing": names that the site cannot send');
  // The comment over the list says what each name of the site's own stands for.
  const config = read('src/game/config.ts');
  for (const name of OWN) assert.match(config, new RegExp(`\\n \\* {3}${name} {2,}\\S`), `src/game/config.ts: what "${name}" stands for, in the comment over USES`);
});
