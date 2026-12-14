// A site never edits the kit's files: fixes are made once, in cardsearch-kit.
// In a site this compares every kit file with kit.json; in the kit's own
// repository there is no kit.json and the comparison is skipped.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { root } from '../scripts/lib/game.mjs';
import { HANDED_OVER, MANIFEST, checkSite, hashFile, kitAddress, kitFiles, readManifest, sitePackage } from '../scripts/lib/kit-files.mjs';
import { everyFile, linesOnPurpose, namedIn } from './googles-counter.mjs';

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

test("no file names Google's counter: none of its hosts, no word of its tag, no id of its form", () => {
  // The kit counts without cookies alone. In the kit this reads every file of the repository: the
  // source, the template, the tools, the tests and the documents. The change log keeps what it said
  // of the versions so far. In a site it reads the kit's files; the site's own are the site's to hold.
  const named = manifest ? namedIn(root, Object.keys(manifest.files)) : namedIn(root, everyFile(root), { 'CHANGELOG.md': /^## 0\.10\.0$/ });
  assert.deepEqual(named, [], "lines that name Google's counter");
  // Two lines name it on purpose, and each is there: the search above, and the line the browser
  // tests word their own sentence from. A second such line would be passed over unseen.
  assert.deepEqual(linesOnPurpose(root), { 'test/googles-counter.mjs': 1, 'e2e/fixtures.ts': 1 });
});

test("every browser context the kit's browser tests open themselves is cut off from every host but this machine's: by `prepareContext`, but for the one context that keeps the browser's own cache", () => {
  // Rule 10 of docs/KIT.md, held for the kit's own specs: `prepareContext` on the context, right after it is opened.
  const specs = manifest ? Object.keys(manifest.files).filter((file) => /^e2e\/[^/]+\.spec\.ts$/.test(file)) : readdirSync(path.join(root, 'e2e')).filter((name) => name.endsWith('.spec.ts')).map((name) => `e2e/${name}`);
  assert.ok(specs.includes('e2e/site.spec.ts'), 'the specs are found');
  let found = 0;
  for (const spec of specs) {
    const lines = readFileSync(path.join(root, spec), 'utf8').split('\n');
    const opened = lines.flatMap((line, at) => {
      const name = /const (\w+) = await browser\.newContext\(/.exec(line)?.[1];
      return name ? [{ name, at }] : [];
    });
    assert.equal(opened.length, lines.filter((line) => line.includes('.newContext(')).length, `${spec}: every context is one this test can read`);
    for (const { name, at } of opened) {
      const next = lines.slice(at + 1, at + 3).join('\n');
      assert.ok(next.includes(`prepareContext(${name})`), `${spec}:${at + 1}: the context "${name}" is opened and no other host is cut off in it`);
    }
    found += opened.length;
  }
  assert.ok(found > 0, 'the contexts are found');

  // The one exception, and the rule says why: a route on a context switches the browser's own cache
  // off, and `prepareContext` cuts off by routes. The fixtures open one context without a route, for
  // a test of what the site's worker does with that cache, and cut it off in two other ways.
  const code = readFileSync(path.join(root, 'e2e/fixtures.ts'), 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\*|\/\/)/.test(line))
    .join('\n');
  const helper = /\nexport async function openWithBrowserCache\([\s\S]*?\n}\n/.exec(code)?.[0] ?? '';
  const count = (text, part) => text.split(part).length - 1;
  assert.equal(count(code, '.newContext('), 1, 'e2e/fixtures.ts opens one context itself');
  assert.equal(count(helper, '.newContext('), 1, 'and that one is the context of openWithBrowserCache');
  assert.equal(count(helper, '.route('), 0, "the context of openWithBrowserCache has no route: one would switch the browser's own cache off");
  assert.equal(count(helper, "launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] })"), 1, 'its browser is started so that it finds no host but 127.0.0.1');
  assert.ok(/context\.on\('request', [\s\S]*?expect\.soft\([^\n]*toAnotherHost\(/.test(helper), 'a listener on its requests fails the test on one to another host');
});

test("every tool of the kit that opens the built site in a browser stops every request to another host than this machine's: nothing it does is counted as a visit", async () => {
  // The screenshot for link previews, the measurement and the visual comparison open the site on this
  // machine, where its own count sends nothing. A page may hold more than the kit's count (a part of
  // the site's own), so each stops what the browser tests stop: a request to any other host.
  // The tools are found by what they do: every script of the kit that starts a browser. A script a
  // site adds beside them is the site's to hold, and a tool that a kit no longer has is not looked for.
  const scripts = (manifest ? Object.keys(manifest.files) : kitFiles(root)).filter((file) => /^scripts\/[^/]+\.mjs$/.test(file) && !file.endsWith('.test.mjs'));
  const tools = scripts.filter((file) => existsSync(path.join(root, file)) && readFileSync(path.join(root, file), 'utf8').includes('chromium.launch('));
  assert.ok(tools.length > 0, 'the scripts that start a browser are found');
  for (const file of tools) {
    const code = readFileSync(path.join(root, file), 'utf8');
    const opened = code.split('.newContext(').length - 1;
    // A context that is given a page of the site has the cut-off; the one that compares two pictures loads none.
    const cut = code.split('.route(anotherHost, (route) => route.abort())').length - 1;
    assert.ok(cut >= 1 && cut >= opened - (file === 'scripts/visual-diff.mjs' ? 1 : 0), `${file}: ${opened} contexts, ${cut} with every other host cut off`);
  }
  // The hosts: a counter's, the one its script is served from, a count address of a site's own, and
  // any other that is not this machine's, also one whose name only begins like it.
  const { anotherHost } = await import('../scripts/lib/game.mjs');
  const is = (address) => anotherHost(new URL(address));
  // No address here is asked: each is a text for the rule to read. The one under GoatCounter's host
  // has a code that no site there can have.
  for (const address of [
    'https://no.such-site.goatcounter.com/count?p=%2F',
    'https://goatcounter.com/',
    'https://gc.zgo.at/count.js',
    'https://stats.example/count?p=%2F',
    'https://example.org/',
    'http://127.0.0.1.example/site/',
    'http://localhost.example:4173/site/',
    'wss://example.org/socket',
  ]) {
    assert.equal(is(address), true, address);
  }
  // This machine's server, and what is no request to a host at all.
  for (const address of ['http://127.0.0.1:4173/site/', 'http://localhost:4173/site/', 'http://[::1]:4173/site/', 'data:text/plain,a', 'about:blank']) assert.equal(is(address), false, address);
});

test('the service worker takes no request but a GET for a file of the site: a count goes out as the page sends it', async () => {
  // A site with `offline: true` has a worker between its pages and the network, and the browser
  // tests keep it blocked. It answers what it has saved. A request to another host and a request
  // that is no GET it leaves to the browser, and the count without cookies is both: one POST to the
  // counter, which the worker neither answers in its place nor sends a second time.
  const code = readFileSync(path.join(root, 'scripts/lib/sw-template.js'), 'utf8').replace("'__BASE__'", "'/site/'").replace("'__VERSION__'", "'v'").replace('__PRECACHE__', '[]');
  const listeners = {};
  const sent = [];
  runInNewContext(code, {
    URL,
    self: { addEventListener: (name, listener) => (listeners[name] = listener), location: { origin: 'https://cards.example' } },
    caches: { open: async () => ({ match: async () => 'saved' }) },
    fetch: async (request) => (sent.push(request.url), 'fetched'),
  });
  const taken = async (method, url, mode = 'no-cors') => {
    let answer;
    listeners.fetch({ request: { method, url, mode }, respondWith: (given) => (answer = given) });
    return answer === undefined ? 'left to the browser' : await answer;
  };
  assert.equal(await taken('POST', 'https://code.counter.example/count?p=%2F'), 'left to the browser', 'a count');
  assert.equal(await taken('POST', 'https://cards.example/site/count?p=%2F'), 'left to the browser', 'a POST to the site itself');
  assert.equal(await taken('GET', 'https://code.counter.example/count?p=%2F'), 'left to the browser', 'a GET to another host');
  assert.equal(await taken('GET', 'https://cards.example/other/app.js'), 'left to the browser', 'another folder of the host');
  assert.deepEqual(sent, [], 'the worker sent nothing itself');
  // Control: a file of the site is the worker's to answer, and a page of it the worker's to ask for.
  assert.equal(await taken('GET', 'https://cards.example/site/app/main.js'), 'saved');
  assert.equal(await taken('GET', 'https://cards.example/site/', 'navigate'), 'fetched');
  assert.deepEqual(sent, ['https://cards.example/site/']);
});

test("the service worker asks the host for a file its version has not saved, past the browser's own cache, and saves what the host answers: never a copy the host was not asked for", async () => {
  // A file outside the worker's list is saved when it is first asked for. The browser may hold a copy
  // of its own, of the version before: with the option `no-cache` the browser asks the host all the
  // same, naming what it holds. Where the host cannot be reached, the browser's copy is the answer,
  // as it was before the worker asked so, and nothing is saved from it.
  const code = readFileSync(path.join(root, 'scripts/lib/sw-template.js'), 'utf8').replace("'__BASE__'", "'/site/'").replace("'__VERSION__'", "'v'").replace('__PRECACHE__', '[]');
  const listeners = {};
  const sent = [];
  const saved = new Map();
  let host = 'answers';
  let browserHolds = true;
  const response = (from, ok = true) => ({ from, ok, clone: () => `a copy of ${from}` });
  runInNewContext(code, {
    URL,
    self: { addEventListener: (name, listener) => (listeners[name] = listener), location: { origin: 'https://cards.example' } },
    caches: {
      open: async () => ({ match: async (request) => saved.get(request.url), put: (request, copy) => saved.set(request.url, copy) }),
      match: async () => 'the saved front page',
    },
    // The browser: with the option it asks the host; without, it may answer from what it holds.
    fetch: async (request, options) => {
      const how = options === undefined ? 'as the browser likes' : JSON.stringify(options);
      sent.push(`${new URL(request.url).pathname} ${how}`);
      if (host === 'answers') return response(how === 'as the browser likes' ? 'the host or the browser' : 'the host', host !== 'has no such file');
      if (host === 'has no such file') return response('the host', false);
      if (options === undefined && browserHolds) return response("the browser's own copy");
      throw new TypeError('Failed to fetch');
    },
  });
  const asked = async (url, mode = 'no-cors') => {
    sent.length = 0;
    let answer;
    listeners.fetch({ request: { method: 'GET', url: `https://cards.example${url}`, mode }, respondWith: (given) => (answer = given) });
    return answer.then((given) => given?.from ?? given, () => 'no answer');
  };

  // A file the version has not saved: one request, with the option, and what the host answered is saved.
  assert.equal(await asked('/site/art/one.webp'), 'the host');
  assert.deepEqual(sent, ['/site/art/one.webp {"cache":"no-cache"}']);
  assert.equal(saved.get('https://cards.example/site/art/one.webp'), 'a copy of the host');
  // Asked again, it is the saved one: the host is not asked.
  assert.equal(await asked('/site/art/one.webp'), 'a copy of the host');
  assert.deepEqual(sent, []);
  // A page is asked for as it was: no option on a navigation.
  assert.equal(await asked('/site/card/one/', 'navigate'), 'the host or the browser');
  assert.deepEqual(sent, ['/site/card/one/ as the browser likes']);

  // The host cannot be reached: the browser's own copy is the answer, asked for without the option, and it is not saved.
  host = 'cannot be reached';
  assert.equal(await asked('/site/art/two.webp'), "the browser's own copy");
  assert.deepEqual(sent, ['/site/art/two.webp {"cache":"no-cache"}', '/site/art/two.webp as the browser likes']);
  assert.equal(saved.has('https://cards.example/site/art/two.webp'), false, 'a copy that the host was not asked for is saved');
  // Where the browser holds none either, there is no answer, as before.
  browserHolds = false;
  assert.equal(await asked('/site/art/three.webp'), 'no answer');
  assert.equal(saved.has('https://cards.example/site/art/three.webp'), false);
  // An answer of the host that is no file (a 404) is passed on and not saved, as before.
  host = 'has no such file';
  assert.equal(await asked('/site/art/four.webp'), 'the host');
  assert.equal(saved.has('https://cards.example/site/art/four.webp'), false);
});

test('the design notes say how long the service worker is', { skip: manifest ? 'only in the kit itself' : false }, () => {
  // docs/DESIGN.md gives the worker's length as its reason for writing it by hand: the number is the template's.
  const lines = readFileSync(path.join(root, 'scripts/lib/sw-template.js'), 'utf8').trimEnd().split('\n').length;
  const said = /\*\*Offline by a hand-written service worker\*\* \((\d+) lines\)/.exec(readFileSync(path.join(root, 'docs/DESIGN.md'), 'utf8'))?.[1];
  assert.equal(Number(said), lines, 'the lines of scripts/lib/sw-template.js, as docs/DESIGN.md says them');
});

test('the inherited browser tests open the list through the door a site may set (e2e.whole)', () => {
  // A site whose plain address shows a first visit a part of its cards names the address of its whole
  // list, and the tests work on that one: `openList` and `listQuery` of the fixtures. A test that
  // opened the plain address itself would run on another list there, and pass or fail by what that
  // list happens to hold. The tests of sections are about the plain address: a game with sections
  // names no such address. The tests of a site in more than one language open the list the same way:
  // such a site may name the address too.
  const lines = readFileSync(path.join(root, 'e2e/site.spec.ts'), 'utf8').split('\n');
  const from = lines.findIndex((line) => line.startsWith("test.describe('sections'"));
  const to = lines.findIndex((line, at) => at > from && line.startsWith('test.describe('));
  assert.ok(from > 0 && to > from, 'the tests of sections are found');
  // The forms such a line is written in: the plain address by itself, with options, or with a query
  // written straight after it. An address put together in a variable first is not seen: this catches a slip.
  const plain = /\bopenGrid\(|\.goto\(\s*basePath\s*[),]|\.goto\(\s*basePath\s*\+\s*['"`]\?|\.goto\(\s*`\$\{basePath\}(\?|`)/;
  const direct = lines.flatMap((line, at) => ((at < from || at >= to) && plain.test(line) ? [`e2e/site.spec.ts:${at + 1}: ${line.trim()}`] : []));
  const spoken = readFileSync(path.join(root, 'e2e/languages.spec.ts'), 'utf8').split('\n');
  direct.push(...spoken.flatMap((line, at) => (plain.test(line) ? [`e2e/languages.spec.ts:${at + 1}: ${line.trim()}`] : [])));
  assert.deepEqual(direct, [], 'the plain address opened by a test: open the list with openList(page), or with listQuery() in the address');
  assert.ok(lines.filter((line) => line.includes('await openList(page')).length > 20, 'the tests that open the list are found');
  assert.ok(spoken.filter((line) => line.includes('await openList(page')).length > 10, 'the tests of the languages that open the list are found');
  // The control: each form is caught.
  for (const line of ['await openGrid(page);', 'await page.goto(basePath);', "await sent.goto(basePath + '?find=x');", 'await page.goto(`${basePath}?lang=${other}`);']) assert.match(line, plain);
  for (const line of ['await page.goto(basePath + listQuery());', 'await page.goto(`${basePath}credits/?lang=${other}`);', 'await openList(page);']) assert.doesNotMatch(line, plain);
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
