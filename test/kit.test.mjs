// A site never edits the kit's files: fixes are made once, in cardsearch-kit.
// In a site this compares every kit file with kit.json; in the kit's own
// repository there is no kit.json and the comparison is skipped.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { root } from '../scripts/lib/game.mjs';
import { HANDED_OVER, MANIFEST, checkSite, hashFile, kitAddress, kitFiles, readManifest, sitePackage } from '../scripts/lib/kit-files.mjs';

const manifest = readManifest(root);

test('no kit file was edited in this site', { skip: manifest ? false : `no ${MANIFEST}: this is the kit itself` }, () => {
  const problems = checkSite(root, manifest);
  assert.equal(
    problems.length,
    0,
    `\n${problems.join('\n')}\nUndo the change here and make the fix in cardsearch-kit (see docs/KIT.md).`,
  );
});

test('the kit knows its own files', { skip: manifest ? 'only in the kit itself' : false }, () => {
  const files = kitFiles(root);
  for (const needed of ['src/kit/main.tsx', 'scripts/kit.mjs', 'test/data.test.mjs', 'index.html', 'vite.config.ts']) {
    assert.ok(files.includes(needed), `${needed} should be a kit file`);
  }
  assert.ok(!files.includes('scripts/new-site.mjs'), 'new-site stays in the kit');
  assert.ok(!files.some((file) => file.startsWith('src/game/')), 'the game is never a kit file');
  assert.ok(!files.some((file) => file.startsWith('.github/')), "the workflow is the site's own file");
  for (const [file, start] of Object.entries(HANDED_OVER)) {
    assert.ok(!files.includes(file), `${file} was handed over to the sites`);
    assert.ok(existsSync(path.join(root, start)), `${start}, the starting copy of ${file}, is missing`);
  }
});

/** The jobs of a workflow, each with its lines. (No YAML reader here: the files keep to two spaces a level.) */
function jobsOf(workflow) {
  const jobs = new Map();
  let name = null;
  let inJobs = false;
  for (const line of workflow.split('\n')) {
    if (/^\S/.test(line)) inJobs = line.startsWith('jobs:');
    else if (inJobs && /^ {2}[A-Za-z0-9_-]+:\s*$/.test(line)) jobs.set((name = line.trim().slice(0, -1)), []);
    else if (inJobs && name) jobs.get(name).push(line);
  }
  return jobs;
}

test('the workflow a new site starts with: a limit on every job, no system packages, publishing decided by the config', { skip: manifest ? 'only in the kit itself' : false }, () => {
  const start = readFileSync(path.join(root, 'template/.github/workflows/site.yml'), 'utf8');
  const jobs = jobsOf(start);
  assert.deepEqual([...jobs.keys()], ['build', 'deploy']);
  for (const [job, lines] of jobs) {
    assert.ok(lines.some((line) => /^ {4}timeout-minutes: \d+$/.test(line)), `the job "${job}" has no timeout-minutes`);
  }
  // Nothing is installed through the system's package manager: that step hung for minutes when a mirror was slow.
  const system = start.split('\n').filter((line) => /--with-deps|install-deps|apt-get|\bapt\b/.test(line) && !/^\s*(#|echo )/.test(line));
  assert.deepEqual(system, []);
  // No branch is written into the file: every branch is built, and the config says which one is published.
  assert.match(start, /\n {2}push:\n {4}branches:\n {6}- "\*\*"\n/);
  // Every pull request is built too, as the merge it would make: the push alone builds the branch as it
  // is, and says nothing about the branch it goes into, which may have moved on. So the build has no condition.
  assert.match(start, /\n {2}pull_request:\n/);
  assert.deepEqual(jobs.get('build').filter((line) => /^ {4}if:/.test(line)), [], 'the build job runs for every push and every pull request');
  assert.match(start, /id: publish\n\s+run: node scripts\/publish\.mjs\n/);
  assert.match(start, /name: Upload the site\n\s+if: steps\.publish\.outputs\.publish == 'true'\n/);
  assert.match(jobs.get('deploy').join('\n'), /^ {4}if: needs\.build\.outputs\.publish == 'true'$/m);
  assert.doesNotMatch(start, /\{\{[A-Za-z|]+\}\}/, 'the file is copied as it is, with nothing for new-site to fill in');

  // The kit's own workflow is that file with one step more, so what the kit runs is what a site gets.
  const own = readFileSync(path.join(root, '.github/workflows/site.yml'), 'utf8');
  const kitOnly = / {6}# kit-only: begin\n[\s\S]*? {6}# kit-only: end\n\n/;
  assert.match(own, kitOnly);
  assert.match(kitOnly.exec(own)[0], /run: npm run test:new-site\n/);
  assert.equal(own.replace(kitOnly, ''), start);
});

test('KIT_WORKERS sets how many browsers run the tests side by side', async () => {
  const config = pathToFileURL(path.join(root, 'playwright.config.ts')).href;
  const before = process.env.KIT_WORKERS;
  const workersWith = async (value) => {
    if (value === undefined) delete process.env.KIT_WORKERS;
    else process.env.KIT_WORKERS = value;
    return (await import(`${config}?workers=${value ?? 'left-out'}`)).default.workers;
  };
  try {
    assert.equal(await workersWith('3'), 3);
    assert.equal(await workersWith(undefined), undefined, "left out: Playwright's own choice");
    assert.equal(await workersWith(''), undefined);
    await assert.rejects(workersWith('many'), /KIT_WORKERS is "many"/, 'a slip must not end in every processor being used');
    await assert.rejects(workersWith('0'), /KIT_WORKERS is "0"/);
  } finally {
    if (before === undefined) delete process.env.KIT_WORKERS;
    else process.env.KIT_WORKERS = before;
  }
});

test("every browser context the kit's browser tests open themselves has Google's hosts cut off", () => {
  // Rule 10 of docs/KIT.md, held for the kit's own spec: `prepareContext` on the context, or (the one
  // context that shows what the helper is for) the cut-off written out.
  const lines = readFileSync(path.join(root, 'e2e/site.spec.ts'), 'utf8').split('\n');
  const opened = lines.flatMap((line, at) => {
    const name = /const (\w+) = await browser\.newContext\(/.exec(line)?.[1];
    return name ? [{ name, at }] : [];
  });
  assert.ok(opened.length > 0, 'the contexts are found');
  assert.equal(opened.length, lines.filter((line) => line.includes('.newContext(')).length, 'every context is one this test can read');
  for (const { name, at } of opened) {
    const next = lines.slice(at + 1, at + 3).join('\n');
    assert.ok(
      next.includes(`prepareContext(${name}`) || next.includes(`${name}.route(ANALYTICS, (route) => route.abort())`),
      `e2e/site.spec.ts:${at + 1}: the context "${name}" is opened and Google's hosts are not cut off in it`,
    );
  }
});

test('the inherited browser tests open the list through the door a site may set (e2e.whole)', () => {
  // A site whose plain address shows a first visit a part of its cards names the address of its whole
  // list, and the tests work on that one: `openList` and `listQuery` of the fixtures. A test that
  // opened the plain address itself would run on another list there, and pass or fail by what that
  // list happens to hold. The tests of sections are about the plain address: a game with sections
  // names no such address.
  const lines = readFileSync(path.join(root, 'e2e/site.spec.ts'), 'utf8').split('\n');
  const from = lines.findIndex((line) => line.startsWith("test.describe('sections'"));
  const to = lines.findIndex((line, at) => at > from && line.startsWith('test.describe('));
  assert.ok(from > 0 && to > from, 'the tests of sections are found');
  // The forms such a line is written in: the plain address by itself, with options, or with a query
  // written straight after it. An address put together in a variable first is not seen: this catches a slip.
  const plain = /\bopenGrid\(|\.goto\(\s*basePath\s*[),]|\.goto\(\s*basePath\s*\+\s*['"`]\?|\.goto\(\s*`\$\{basePath\}(\?|`)/;
  const direct = lines.flatMap((line, at) => ((at < from || at >= to) && plain.test(line) ? [`e2e/site.spec.ts:${at + 1}: ${line.trim()}`] : []));
  assert.deepEqual(direct, [], 'the plain address opened by a test: open the list with openList(page), or with listQuery() in the address');
  assert.ok(lines.filter((line) => line.includes('await openList(page')).length > 20, 'the tests that open the list are found');
});

test("a site's package.json and its links to the kit", () => {
  const kit = { name: 'cardsearch-kit', version: '9.9.9', scripts: { test: 'npm run lint && npm run test:new-site', 'new-site': 'x' } };
  // A kit that is not public has no address, and nothing links to it.
  assert.equal(kitAddress(kit), null);
  for (const [named, address] of [
    ['github:example/kit', 'https://github.com/example/kit'],
    ['git+https://github.com/example/kit.git', 'https://github.com/example/kit'],
    ['https://codeberg.org/example/kit/', 'https://codeberg.org/example/kit'],
  ]) {
    assert.equal(kitAddress({ ...kit, repository: named }), address);
    assert.equal(kitAddress({ ...kit, repository: { type: 'git', url: named } }), address);
  }
  assert.throws(() => kitAddress({ ...kit, repository: 'somewhere else' }), /not an https address/);
  // Where the kit is kept is not where the site is kept.
  const own = sitePackage({ ...kit, repository: 'github:example/kit', homepage: 'https://example.org', bugs: {} }, { name: 'site' });
  assert.deepEqual(Object.keys(own).sort(), ['name', 'scripts', 'version']);
  assert.deepEqual(own.scripts, { test: 'npm run lint' });
});

test('line endings are not an edit: a kit file checked out with CRLF has the same hash', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'kit-hash-'));
  try {
    const text = 'export const one = 1;\n// a second line\n';
    writeFileSync(path.join(dir, 'lf.ts'), text);
    writeFileSync(path.join(dir, 'crlf.ts'), text.replace(/\n/g, '\r\n'));
    writeFileSync(path.join(dir, 'other.ts'), text.replace('1', '2'));
    assert.equal(hashFile(path.join(dir, 'crlf.ts')), hashFile(path.join(dir, 'lf.ts')));
    assert.notEqual(hashFile(path.join(dir, 'other.ts')), hashFile(path.join(dir, 'lf.ts')), 'a real edit still shows');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('measure can tell a busy machine: the longest wait for a processor between two readings', async () => {
  const { longestWait, waitSnapshot } = await import('../scripts/lib/processor-wait.mjs');
  const thread = (name, ms) => ({ name, ms });
  const before = new Map([['10/10', thread('CrRendererMain', 5)], ['10/11', thread('Compositor', 40)], ['10/12', thread('ThreadPoolForeg', 0)]]);
  const after = new Map([
    ['10/10', thread('CrRendererMain', 9)],
    ['10/11', thread('Compositor', 160)],
    ['10/12', thread('ThreadPoolForeg', 900)],
    ['12/12', thread('CrGpuMain', 30)],
  ]);
  assert.equal(longestWait(before, after), 120, 'the compositor waited 120 ms; a helper thread that no frame passes through does not count');
  assert.equal(longestWait(before, before), 0);
  assert.equal(longestWait(before, after, ['ThreadPoolForeg']), 900);
  assert.equal(longestWait(null, after), null, 'nothing to compare where /proc cannot be read');
  assert.equal(longestWait(before, after, ['NoSuchThread']), null, 'none of the threads is there');
  // On Linux a child process shows up with its threads; elsewhere the reading is null.
  const { spawn } = await import('node:child_process');
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], { stdio: 'ignore' });
  try {
    await new Promise((done) => setTimeout(done, 200));
    const reading = waitSnapshot();
    if (process.platform === 'linux') {
      const own = [...(reading ?? [])].filter(([id]) => id.startsWith(`${child.pid}/`));
      assert.ok(own.length > 0, 'the child process is in the reading');
      assert.ok(own.every(([, value]) => typeof value.name === 'string' && value.ms >= 0));
    } else {
      assert.ok(reading === null || reading instanceof Map);
    }
  } finally {
    child.kill();
  }
});

/** The packages of a lock file that come from somewhere else than the public npm registry. */
function strangers(lock) {
  return Object.entries(lock.packages ?? {})
    .filter(([, entry]) => /^https?:/.test(entry.resolved ?? '') && !entry.resolved.startsWith('https://registry.npmjs.org/'))
    .map(([name, entry]) => `${name.replace(/^.*node_modules\//, '')} comes from ${new URL(entry.resolved).host}`);
}

test('the lock files take every package from the public npm registry', () => {
  // A machine set up for another registry writes that registry's address into the lock file. Such a site
  // cannot be installed where it is built and deployed, and the address of a private registry is given away.
  const found = [];
  for (const file of ['package-lock.json', 'bench/package-lock.json']) {
    if (!existsSync(path.join(root, file))) continue;
    found.push(...strangers(JSON.parse(readFileSync(path.join(root, file), 'utf8'))).map((line) => `${file}: ${line}`));
  }
  assert.deepEqual(
    found.slice(0, 5),
    [],
    `${found.length} packages are not taken from https://registry.npmjs.org/. In the lock file, put that address in place of the other one (the path of each package stays the same).`,
  );
  // The check itself: it sees a stranger, and lets a package without an address pass.
  const sample = {
    packages: {
      '': { name: 'site' },
      'node_modules/a': { resolved: 'https://registry.npmjs.org/a/-/a-1.0.0.tgz' },
      'node_modules/@b/c': { resolved: 'https://packages.example.test/npm/b/c/-/c-1.0.0.tgz' },
      'node_modules/d': { link: true },
    },
  };
  assert.deepEqual(strangers(sample), ['@b/c comes from packages.example.test']);
});
