#!/usr/bin/env node
// Data chores:
//   node scripts/data.mjs check    the config and the cards against the contract
//   node scripts/data.mjs schema   write data/cards.schema.json from the config
//   node scripts/data.mjs accept   accept today's ids and names as the snapshot
//   node scripts/data.mjs names    every name of use the count may be sent (count.uses), as a table
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { hasFile, loadCards, loadCore, loadGame, readJson, root } from './lib/game.mjs';

const command = process.argv[2];
const game = await loadGame();
const core = await loadCore();
const write = (relative, value) => writeFileSync(path.join(root, relative), `${JSON.stringify(value, null, 2)}\n`);

if (command === 'schema') {
  write('data/cards.schema.json', core.cardsSchema(game));
  console.log('wrote data/cards.schema.json');
} else if (command === 'accept') {
  const cards = loadCards();
  const problems = core.checkCards(game, cards);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error('\nFix the data first; the snapshot was not changed.');
    process.exit(1);
  }
  write('data/ids.snapshot.json', Object.fromEntries(cards.map((card) => [card.id, card.name])));
  console.log(`wrote data/ids.snapshot.json (${cards.length} cards)`);
} else if (command === 'check') {
  const cards = loadCards();
  const problems = [...core.checkGame(game), ...core.checkCards(game, cards)];
  if (problems.length === 0) problems.push(...core.checkUses(game, cards));
  if (problems.length === 0 && hasFile('data/ids.snapshot.json')) {
    problems.push(...core.checkSnapshot(cards, readJson('data/ids.snapshot.json')).map((p) => `${p} (npm run data:accept, if meant)`));
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`${cards.length} cards, no problems`);
} else if (command === 'names') {
  // The names of use, as the page looks them up: the name, what it is, and for a member of a
  // family the thing of the site's own it stands for. Tab-separated, for a sheet or for `grep`.
  const cards = loadCards();
  const problems = [...core.checkGame(game), ...core.checkCards(game, cards)];
  if (problems.length === 0) problems.push(...core.checkUses(game, cards));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}: the list was not read`);
    process.exit(1);
  }
  if (!core.listsUses(game)) {
    console.error('the site hands the count no list of what is used (count.uses in src/game/config.ts, beside a count address): no name of use is sent');
    process.exit(0);
  }
  const uses = core.usesOf(game, cards);
  const kit = new Set(core.KIT_NAMES);
  const rows = [['name', 'kind', 'family', 'member']];
  for (const name of uses.fixed) rows.push([name, kit.has(name) ? 'fixed, the kit\'s' : name.startsWith('filter-') ? 'fixed, a filter of the site' : 'fixed, the site\'s own', '', '']);
  for (const [family, members] of uses.members) for (const [member, name] of members) rows.push([name, 'member', family, member]);
  console.log(rows.map((row) => row.join('\t')).join('\n'));
  console.error(`\n${rows.length - 1} names: ${uses.fixed.size} fixed, ${rows.length - 1 - uses.fixed.size} that say which one it was`);
} else {
  console.error('usage: node scripts/data.mjs check | schema | accept | names');
  process.exit(2);
}
