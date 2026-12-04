// The data contract: the game's config is sound and the cards keep to it.
// Everything is read from src/game/config.ts and data/, so every site made
// from the kit runs this file unchanged.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasFile, loadCards, loadCore, loadGame, readJson } from '../scripts/lib/game.mjs';

const game = await loadGame();
const core = await loadCore();
const cards = loadCards();

const noProblems = (problems, hint = '') =>
  assert.equal(problems.length, 0, `\n${problems.join('\n')}${hint ? `\n${hint}` : ''}`);

test("the game's config is sound", () => {
  noProblems(core.checkGame(game));
});

test('every card keeps to the declared fields (required fields, types, allowed values, known icons)', () => {
  assert.ok(Array.isArray(cards) && cards.length > 0, 'data/cards.json has no cards');
  noProblems(core.checkCards(game, cards));
});

test('ids are stable: they match the accepted id → name snapshot', () => {
  assert.ok(hasFile('data/ids.snapshot.json'), 'data/ids.snapshot.json is missing: npm run data:accept');
  noProblems(
    core.checkSnapshot(cards, readJson('data/ids.snapshot.json')),
    'If this change is meant, accept it with: npm run data:accept',
  );
});

test('data/cards.schema.json is the schema of the config', () => {
  assert.deepEqual(
    readJson('data/cards.schema.json'),
    JSON.parse(JSON.stringify(core.cardsSchema(game))),
    'the schema is stale: npm run data:schema',
  );
});

test('card translations, where a language has them, fit the cards', () => {
  for (const language of game.languages.slice(1)) {
    const file = `data/cards.${language}.json`;
    if (hasFile(file)) noProblems(core.checkTranslations(game, cards, readJson(file)));
  }
});

test('what the browser tests look for exists in the data', () => {
  const prepared = core.prepare(game, cards);
  const first = (q) => core.runView(prepared, { ...core.EMPTY_VIEW, q }).cards[0]?.id;
  const { e2e } = game;

  assert.equal(first(e2e.search.query), e2e.search.id, `e2e.search: "${e2e.search.query}" should put ${e2e.search.id} first`);
  assert.equal(first(e2e.typo.query), e2e.typo.id, `e2e.typo: "${e2e.typo.query}" should put ${e2e.typo.id} first`);
  assert.equal(first(e2e.nonsense), undefined, `e2e.nonsense: "${e2e.nonsense}" should find nothing`);

  // The browser tests open the plain address: for a game with sections that is the first of them, with
  // the filters and the cards that section has.
  const section = core.defaultSection(game);
  const here = prepared.sections[section];
  const where = game.sections ? ` in the section the site opens with ("${section}")` : '';
  const filter = here.filters.find((f) => f.id === e2e.filter.id && !f.hidden);
  assert.ok(filter && filter.kind === 'chips', `e2e.filter: no chips filter "${e2e.filter.id}"${where}`);
  const narrowed = core.runView(prepared, { ...core.EMPTY_VIEW, chips: { [filter.id]: [e2e.filter.value] } }).cards.length;
  assert.ok(narrowed > 0 && narrowed < here.total, `e2e.filter: ${narrowed} of ${here.total} cards${where}; it should narrow, not empty`);

  const iconCard = cards.find((card) => card.id === e2e.iconCard);
  assert.ok(iconCard, `e2e.iconCard: no card "${e2e.iconCard}"`);
  const tokens = Object.entries(game.fields)
    .filter(([, def]) => def.kind === 'text' && def.icons)
    .flatMap(([key]) => core.iconTokens(String(iconCard[key] ?? '')));
  assert.ok(tokens.length > 0, `e2e.iconCard: card "${e2e.iconCard}" has no icon in its text`);
});
