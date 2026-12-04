#!/usr/bin/env node
// Serves the built site the way GitHub Pages will: under the base path, with
// 404.html for unknown addresses.
//   node scripts/serve.mjs [folder] [--port 4173]
import path from 'node:path';
import { hasFile, loadGame, root } from './lib/game.mjs';
import { startServer } from './lib/static-server.mjs';

const args = process.argv.slice(2);
let port = Number(process.env.KIT_PORT) || 4173;
let folder = 'dist';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = Number(args[++i]);
  else folder = args[i];
}

if (folder === 'dist' && !hasFile('dist/index.html')) {
  console.error('dist/ is missing: run "npm run build" first');
  process.exit(1);
}
const game = await loadGame();
await startServer({ dir: path.resolve(root, folder), basePath: game.site.basePath, port });
console.log(`http://127.0.0.1:${port}${game.site.basePath}`);
