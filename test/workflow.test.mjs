// The workflow in .github/workflows/ is the site's own file: no kit file, and the kit's tests of the
// copy a site starts with do not run in a site. What it must keep to, whatever else the site makes of it:
// nothing hands the site over or puts it out but on the answer of scripts/publish.mjs, which reads
// `deploy` in src/game/config.ts. A site that has no workflow publishes nothing this way, and passes.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { root } from '../scripts/lib/game.mjs';
import { PUBLISH_HOW, publishProblems } from '../src/kit/core/workflow.ts';

/** The problems of every workflow under a folder: a site's own, and in the kit the copy a new site starts with. */
function problemsUnder(folder) {
  const problems = [];
  for (const workflows of ['.github/workflows', 'template/.github/workflows']) {
    const dir = path.join(folder, workflows);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      if (!/\.ya?ml$/.test(name)) continue;
      problems.push(...publishProblems(readFileSync(path.join(dir, name), 'utf8'), `${workflows}/${name}`));
    }
  }
  return problems;
}

test('every workflow hands the site over and puts it out only on the answer of scripts/publish.mjs', () => {
  const problems = problemsUnder(root);
  assert.equal(problems.length, 0, `\n${problems.join('\n')}\n${PUBLISH_HOW}`);
});

test('a folder with no workflow passes, and one whose workflow publishes unasked does not', () => {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'kit-workflow-'));
  try {
    assert.deepEqual(problemsUnder(folder), [], 'no .github at all');
    const dir = path.join(folder, '.github/workflows');
    mkdirSync(dir, { recursive: true });
    assert.deepEqual(problemsUnder(folder), [], 'an empty folder of workflows');
    writeFileSync(path.join(dir, 'notes.txt'), 'uses: actions/deploy-pages@v5\n');
    assert.deepEqual(problemsUnder(folder), [], 'a file that is no workflow');
    const unasked = 'on: push\njobs:\n  out:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/deploy-pages@v5\n';
    writeFileSync(path.join(dir, 'tests.yml'), 'on: push\njobs:\n  tests:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n');
    writeFileSync(path.join(dir, 'out.yaml'), unasked);
    assert.deepEqual(problemsUnder(folder), ['.github/workflows/out.yaml, line 6: deploy-pages in the job "out" does not wait for scripts/publish.mjs']);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
