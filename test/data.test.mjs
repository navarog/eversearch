// The data contract: the game's config is sound and the cards keep to it.
// Everything is read from src/game/config.ts and data/, so every site made
// from the kit runs this file unchanged.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadBuild, loadCards, loadCore, loadGame, readJson, root } from '../scripts/lib/game.mjs';

const game = await loadGame();
const core = await loadCore();
const cards = loadCards();

const noProblems = (problems, hint = '') =>
  assert.equal(problems.length, 0, `\n${problems.join('\n')}${hint ? `\n${hint}` : ''}`);

test("the game's config is sound", () => {
  noProblems(core.checkGame(game));
});

/** Every file under a folder of the repository, as paths from its root. */
function filesUnder(folder) {
  return readdirSync(path.join(root, folder)).flatMap((name) => (statSync(path.join(root, folder, name)).isDirectory() ? filesUnder(`${folder}/${name}`) : [`${folder}/${name}`]));
}

/**
 * The way from one source file to another along what a file imports (`from '…'`, `import '…'`,
 * `import('…')`, `import.meta.glob('…')`, each with a path that begins with a dot), as the list of
 * files on it; null when there is none.
 */
function importsOnTheWay(from, to) {
  const all = filesUnder('src');
  const imported = (file) => {
    // Comment lines are left out, line by line: a pattern such as './*.ts' is no comment's beginning.
    const text = readFileSync(path.join(root, file), 'utf8').replace(/^\s*(\/\/|\/\*|\*).*$/gm, '');
    const named = [...text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*(['"])(\.[^'"]*)\1/g)].map((match) => match[2]);
    const globbed = [...text.matchAll(/import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|'[^']*'|"[^"]*")/g)].flatMap((match) => [...match[1].matchAll(/(['"])(\.[^'"]*)\1/g)].map((one) => one[2]));
    return [...named, ...globbed].flatMap((specifier) => {
      const target = path.posix.join(path.posix.dirname(file), specifier);
      if (target.includes('*')) {
        // "**/" is any folders, "*" any name: enough for the patterns a site writes.
        const pattern = new RegExp(`^${target.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '(?:.+/)?').replace(/\*/g, '[^/]*')}$`);
        return all.filter((other) => pattern.test(other));
      }
      return [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`, `${target}/index.tsx`].filter((candidate) => all.includes(candidate)).slice(0, 1);
    });
  };
  const cameFrom = new Map([[from, null]]);
  const queue = [from];
  while (queue.length > 0) {
    const file = queue.shift();
    if (file === to) {
      const way = [];
      for (let at = file; at !== null; at = cameFrom.get(at)) way.unshift(at);
      return way;
    }
    for (const next of imported(file)) {
      if (!cameFrom.has(next)) {
        cameFrom.set(next, file);
        queue.push(next);
      }
    }
  }
  return null;
}

test('what only the build reads is no part of the page: nothing the page loads imports src/game/build.ts', async () => {
  // The page starts at src/kit/main.tsx (index.html names it). What it imports, and what that imports, is
  // the script a visitor is sent; the settings of the build file are for the build and the workflow.
  assert.match(readFileSync(path.join(root, 'index.html'), 'utf8'), /<script type="module" src="\/src\/kit\/main\.tsx"><\/script>/);
  assert.deepEqual(importsOnTheWay('src/kit/main.tsx', 'src/game/config.ts'), ['src/kit/main.tsx', 'src/game/config.ts'], 'the way from the page to the config is found');
  const build = await loadBuild();
  if (!existsSync(path.join(root, 'src/game/build.ts'))) return;
  assert.ok(build && typeof build === 'object', 'src/game/build.ts exports `build`');
  const way = importsOnTheWay('src/kit/main.tsx', 'src/game/build.ts');
  assert.equal(way, null, `src/game/build.ts is part of the page's script: ${way?.join(' imports ')}. Its settings are sent to every visitor; read them in a script or a test, not in the page`);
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

test('the list the browser tests work on is the whole one, where the site names its address (e2e.whole)', () => {
  // A site whose plain address shows a first visit a part of its cards names the address that shows
  // them all; the tests open that one. A site that names none has nothing to check here.
  noProblems(core.checkWhole(game, cards));
});

test('the list of what the count is told of use names cards the data has (count.uses)', () => {
  // The config's part of the list is checked with the config, above. A site that hands the count
  // no list has nothing to check here.
  noProblems(core.checkUses(game, cards));
});
