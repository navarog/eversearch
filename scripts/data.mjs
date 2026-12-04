#!/usr/bin/env node
// Data chores:
//   node scripts/data.mjs check    the config and the cards against the contract
//   node scripts/data.mjs schema   write data/cards.schema.json from the config
//   node scripts/data.mjs accept   accept today's ids and names as the snapshot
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
  if (problems.length === 0 && hasFile('data/ids.snapshot.json')) {
    problems.push(...core.checkSnapshot(cards, readJson('data/ids.snapshot.json')).map((p) => `${p} (npm run data:accept, if meant)`));
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`${cards.length} cards, no problems`);
} else {
  console.error('usage: node scripts/data.mjs check | schema | accept');
  process.exit(2);
}
