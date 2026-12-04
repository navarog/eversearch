#!/usr/bin/env node
// Turns a CSV export of a spreadsheet into data/cards.json.
//   npm run data:import -- <file.csv>
// The header row names the fields of src/game/config.ts. Lists are separated
// by ";", flags are true/yes/1, an empty cell leaves the field out. The result
// is checked against the data contract; nothing is written if the CSV is unreadable.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadCore, loadGame, root } from './lib/game.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: npm run data:import -- <file.csv>');
  process.exit(2);
}
const game = await loadGame();
const core = await loadCore();
const { parseCsv, rowsToCards } = await import(path.join(root, 'src/kit/core/csv.ts'));

const rows = parseCsv(readFileSync(path.resolve(file), 'utf8'));
if (rows.length < 2) {
  console.error(`${file}: no rows below the header`);
  process.exit(1);
}
const { cards, problems } = rowsToCards(game.fields, rows);
for (const problem of problems) console.warn(problem);

writeFileSync(path.join(root, 'data/cards.json'), `${JSON.stringify({ $schema: './cards.schema.json', cards }, null, 2)}\n`);
console.log(`wrote data/cards.json (${cards.length} cards)`);

const broken = core.checkCards(game, cards);
if (broken.length > 0) {
  console.error(`\n${broken.join('\n')}\n\n${broken.length} problem${broken.length === 1 ? '' : 's'}: fix the CSV (or the fields) and import again`);
  process.exit(1);
}
console.log('the data keeps to the contract; if ids or names changed, run "npm run data:accept"');
