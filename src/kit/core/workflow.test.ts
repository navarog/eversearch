import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishProblems } from './workflow.ts';

// A workflow as a site starts with it, cut down to what the rule reads.
const START = `name: Build, test and publish
on:
  push:
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      publish: \${{ steps.publish.outputs.publish }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v7

      - name: Decide whether this run publishes the site
        id: publish
        run: node scripts/publish.mjs

      - name: Build
        run: npm run build

      - name: Upload the site
        if: steps.publish.outputs.publish == 'true'
        uses: actions/upload-pages-artifact@v5
        with:
          path: ./dist

  deploy:
    if: needs.build.outputs.publish == 'true'
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v5
`;

/** The workflow with one piece of it written another way. The piece must be there. */
function changed(from: string, to: string, workflow = START): string {
  assert.ok(workflow.includes(from), `the workflow of this test has no "${from}"`);
  return workflow.replace(from, to);
}

test('a workflow that uploads and deploys on the answer of scripts/publish.mjs has no problem', () => {
  assert.deepEqual(publishProblems(START), []);
  assert.deepEqual(publishProblems(''), [], 'an empty file');
  assert.deepEqual(publishProblems(changed('jobs:', 'tasks:')), [
    'the workflow, line 24: upload-pages-artifact is named where this check reads no step of a job',
    'the workflow, line 35: deploy-pages is named where this check reads no step of a job',
  ]);
  const tests = START.slice(0, START.indexOf('      - name: Upload the site')).replace(/\n {4}outputs:\n.*\n/, '\n');
  assert.ok(!tests.includes('upload-pages-artifact') && tests.includes('npm run build'));
  assert.deepEqual(publishProblems(tests), [], 'a workflow that only builds and tests');
});

test('a step that hands the site over without the answer is named, with its line', () => {
  assert.deepEqual(publishProblems(changed("        if: steps.publish.outputs.publish == 'true'\n", ''), 'site.yml'), [
    'site.yml, line 23: upload-pages-artifact in the job "build" does not wait for scripts/publish.mjs',
  ]);
  for (const [condition, why] of [
    ["github.event_name != 'pull_request'", 'another question'],
    ["steps.publish.outputs.publish != 'false'", 'an answer that was never given is no yes'],
    ["steps.publish.outputs.publish == 'true' || github.event_name == 'workflow_dispatch'", 'one or the other'],
    ["github.ref == 'refs/heads/main' || (steps.publish.outputs.publish == 'true' && success())", 'one or the other, in brackets'],
    ["steps.build.outputs.publish == 'true'", 'the output of a step that does not ask the script'],
    ["steps.publish.outputs.published == 'true'", 'another output of the step'],
    ["${{ steps.publish.outputs.publish }} == 'true'", 'a text that is never empty: always yes'],
    ['steps.publish.outputs.publish', 'the text "false" is not empty either'],
  ] as const) {
    const problems = publishProblems(changed("steps.publish.outputs.publish == 'true'", condition));
    assert.equal(problems.length, 1, `${why}: ${condition}`);
    assert.match(problems[0]!, /line 24: upload-pages-artifact/);
  }
});

test('more may be asked beside the answer, in any of the ways a condition is written', () => {
  for (const condition of [
    "success() && steps.publish.outputs.publish == 'true'",
    "steps.publish.outputs.publish == 'true' && github.repository_owner != 'someone-else'",
    "${{ steps.publish.outputs.publish == 'true' }}",
    "${{ !cancelled() && (steps.publish.outputs.publish == 'true') }}",
    "(steps.publish.outputs.publish=='true' && (github.actor != 'a-bot' || github.event_name == 'push'))",
    "\"steps.publish.outputs.publish == 'true'\"",
    ">-\n          steps.publish.outputs.publish == 'true'\n          && success()",
  ]) {
    assert.deepEqual(publishProblems(changed("steps.publish.outputs.publish == 'true'", condition)), [], condition);
  }
});

test('the step that is waited for is the one that runs the script, before the step that publishes', () => {
  /** The jobs whose publishing step is named as a problem. */
  const jobs = (workflow: string) => publishProblems(workflow).map((problem) => /in the job "([\w-]+)" does not wait/.exec(problem)?.[1]);
  // With no step that asks, nothing is an answer: the upload is named, and the deploy that waits for that job's output.
  assert.deepEqual(jobs(changed('run: node scripts/publish.mjs', 'run: echo "publish=true" >> "$GITHUB_OUTPUT"')), ['build', 'deploy'], 'a step that answers by itself');
  assert.deepEqual(jobs(changed('run: node scripts/publish.mjs', 'run: cat scripts/publish.mjs')), ['build', 'deploy'], 'the script read, not run');
  assert.deepEqual(jobs(changed('run: node scripts/publish.mjs', 'run: npm test # node scripts/publish.mjs')), ['build', 'deploy'], 'the script in a comment');
  assert.deepEqual(jobs(changed('        id: publish\n        run: node', '        run: node')), ['build', 'deploy'], 'the step has no id');
  assert.deepEqual(jobs(changed('        id: publish\n        run: node', '        id: decide\n        run: node')), ['build', 'deploy'], 'the id of another step');
  const asked = '      - name: Decide whether this run publishes the site\n        id: publish\n        run: node scripts/publish.mjs\n\n';
  const late = changed('\n  deploy:\n', `\n${asked}  deploy:\n`, changed(asked, ''));
  assert.deepEqual(jobs(late), ['build'], 'the script is asked after the site was handed over');
  // The script may be one line of several, and the step's keys in any order.
  const block = changed('        id: publish\n        run: node scripts/publish.mjs\n', '        run: |\n          echo "asking"\n          node ./scripts/publish.mjs\n        id: publish\n');
  assert.deepEqual(jobs(block), []);
});

test('a job that puts the site out waits for the answer handed on by a job it needs', () => {
  const deploy = (said: string, workflow: string, line = 35) => {
    assert.deepEqual(publishProblems(workflow), [`the workflow, line ${line}: deploy-pages in the job "deploy" does not wait for scripts/publish.mjs`], said);
  };
  deploy('no condition', changed("    if: needs.build.outputs.publish == 'true'\n", ''), 34);
  deploy('the job does not need the one it asks', changed('    needs: build\n', '    needs: tests\n'));
  deploy('an output that is not the answer', changed('publish: ${{ steps.publish.outputs.publish }}', 'publish: ${{ steps.build.outputs.done }}'));
  deploy('an output of another name', changed("needs.build.outputs.publish == 'true'", "needs.build.outputs.tested == 'true'"));
  deploy('the result of the job, not its answer', changed("needs.build.outputs.publish == 'true'", "needs.build.result == 'success'"));
  deploy('one or the other', changed("needs.build.outputs.publish == 'true'", "needs.build.outputs.publish == 'true' || github.event_name == 'workflow_dispatch'"));
  // The condition may stand on the step, the job may need more than one, and the output may have its own name.
  const onStep = changed("    if: needs.build.outputs.publish == 'true'\n", '').replace('        id: deployment\n', "        id: deployment\n        if: needs.build.outputs.publish == 'true'\n");
  assert.deepEqual(publishProblems(onStep), []);
  assert.deepEqual(publishProblems(changed('    needs: build\n', '    needs: [lint, build]\n')), []);
  assert.deepEqual(publishProblems(changed('    needs: build\n', '    needs:\n      - lint\n      - build\n')), []);
  const renamed = changed('publish: ${{ steps.publish.outputs.publish }}', 'goes-out: ${{ steps.publish.outputs.publish }}');
  assert.deepEqual(publishProblems(changed("needs.build.outputs.publish == 'true'", "needs.build.outputs.goes-out == 'true'", renamed)), []);
});

test('the answer may pass through a job in between, and only through jobs that need one another', () => {
  const between = `
  checks:
    needs: build
    runs-on: ubuntu-latest
    outputs:
      publish: \${{ needs.build.outputs.publish }}
    steps:
      - run: echo "checked"
`;
  const chain = changed('\n  deploy:\n', `${between}\n  deploy:\n`)
    .replace("    if: needs.build.outputs.publish == 'true'\n    needs: build\n", "    if: needs.checks.outputs.publish == 'true'\n    needs: checks\n");
  assert.deepEqual(publishProblems(chain), []);
  const broken = publishProblems(changed('    needs: build\n    runs-on: ubuntu-latest\n    outputs:', '    runs-on: ubuntu-latest\n    outputs:', chain));
  assert.equal(broken.length, 1, 'the job in between does not need the one that asked');
  assert.match(broken[0]!, /deploy-pages in the job "deploy"/);
  const circle = publishProblems(changed('publish: ${{ needs.build.outputs.publish }}', 'publish: ${{ needs.checks.outputs.publish }}', chain).replace('    needs: build\n    runs-on: ubuntu-latest\n    outputs:', '    needs: checks\n    runs-on: ubuntu-latest\n    outputs:'));
  assert.equal(circle.length, 1, 'an output that names itself is no answer');
});

test('a workflow written with other spaces, quotes and comments is read the same', () => {
  const other = `on: push
jobs:
    "build":
        runs-on: ubuntu-latest
        outputs:
            publish: "\${{ steps.ask.outputs.publish }}"   # the answer
        steps:
        - uses: actions/checkout@v7
        - id: ask
          run: node scripts/publish.mjs   # yes or no
        # - uses: actions/upload-pages-artifact@v5
        - uses: 'actions/upload-pages-artifact@v5'
          with:
              path: ./dist
          if: \${{ steps.ask.outputs.publish == 'true' }} # only on a yes
    deploy:
        needs: [ "build" ]
        if: needs.build.outputs.publish == 'true'
        runs-on: ubuntu-latest
        steps:
        - uses: actions/deploy-pages@v5
env:
    NOTE: "nothing here"
`;
  assert.deepEqual(publishProblems(other), []);
  assert.deepEqual(publishProblems(changed('        # - uses: actions/upload-pages-artifact@v5\n', '        - uses: actions/upload-pages-artifact@v5\n', other), 'other.yml'), [
    'other.yml, line 11: upload-pages-artifact in the job "build" does not wait for scripts/publish.mjs',
  ]);
  assert.equal(publishProblems(changed("        if: needs.build.outputs.publish == 'true'\n", '', other)).length, 1);
  assert.equal(publishProblems(changed('\r\n', '\r\n', other.replaceAll('\n', '\r\n'))).length, 0, 'Windows line ends');
});

test('a use that is not read as a step of a job fails: nothing passes unread', () => {
  const flow = changed(
    "      - name: Deploy to GitHub Pages\n        id: deployment\n        uses: actions/deploy-pages@v5\n",
    '      [{ name: Deploy to GitHub Pages, uses: actions/deploy-pages@v5 }]\n',
  );
  assert.deepEqual(publishProblems(flow), ['the workflow, line 33: deploy-pages is named where this check reads no step of a job']);
  const fork = publishProblems(changed('uses: actions/deploy-pages@v5', 'uses: someone-else/deploy-pages@main').replace("    if: needs.build.outputs.publish == 'true'\n", ''));
  assert.equal(fork.length, 1, 'the action under another owner is the same step');
  assert.match(fork[0]!, /deploy-pages in the job "deploy" does not wait/);
});
