#!/usr/bin/env node
// Says whether this run of the workflow publishes the site, and why. The
// workflow in .github/workflows/ is the site's own file; it asks here, and
// the answer comes from `deploy` in src/game/build.ts (in src/game/config.ts
// for a site that keeps it there):
//
//   deploy: { branch: 'main', onPush: false }
//
// A push to that branch publishes when `onPush` is true. A run started by
// hand on that branch always publishes. Nothing else does.
//
// In a workflow the answer is written to the step's outputs as
// `publish=true` or `publish=false`; anywhere else it is only printed.
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { loadBuild, loadGame, root } from './lib/game.mjs';

const { deployOf, publishes } = await import(path.join(root, 'src/kit/core/deploy.ts'));
const game = await loadGame();
const build = await loadBuild();
// Where the reason sends the owner: the file the setting is in, or the one it belongs in.
const file = build === undefined || (game.deploy && !build.deploy) ? 'src/game/config.ts' : 'src/game/build.ts';
const event = process.env.GITHUB_EVENT_NAME ?? '';
const ref = process.env.GITHUB_REF ?? '';
const { publish, why } = publishes(deployOf(game), event, ref, file);

console.log(`${publish ? 'This run publishes the site' : 'This run does not publish the site'}: ${why}.`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `publish=${publish}\n`);
