// The stand-ins a site without a count address is built from (uncounted.ts): each has the names
// of its module, imports nothing, and does what the module does where nothing is counted.
// That the build hands them over, and to such a site alone, is tried with a real build
// (scripts/new-site.test.mjs, in the kit's own repository).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as sender from '../app/count.ts';
import type { AnyGame } from './define.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import { UNCOUNTED } from './uncounted.ts';

const root = new URL('../../../', import.meta.url);
const FILES = ['src/kit/app/count.ts', 'src/kit/i18n/count.ts', 'src/kit/ui/Count.tsx'];

/** A stand-in as the build reads it: a module of its own. */
const load = (file: string): Promise<Record<string, unknown>> => import(`data:text/javascript,${encodeURIComponent(UNCOUNTED[file]!)}`);

/** The names a module's file exports as values: what another module can import and use. */
function exported(file: string): string[] {
  const source = readFileSync(new URL(file, root), 'utf8');
  return [...source.matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)].map((match) => match[1]!).sort();
}

test("every module of the count has its stand-in, with the module's names and no other", async () => {
  assert.deepEqual(Object.keys(UNCOUNTED).sort(), [...FILES].sort());
  for (const file of FILES) {
    assert.ok(existsSync(new URL(file, root)), file);
    const names = exported(file);
    assert.ok(names.length > 0, `${file}: its exports are found`);
    assert.deepEqual(Object.keys(await load(file)).sort(), names, file);
  }
  // The control: the names are read from the file, and one that is not there is told.
  assert.ok(exported('src/kit/app/count.ts').includes('countVisit'));
  assert.ok(!exported('src/kit/app/count.ts').includes('CountWindow'), 'a type is no name of the built module');
});

test('a stand-in imports nothing: the build meets no module through it', () => {
  for (const [file, code] of Object.entries(UNCOUNTED)) assert.doesNotMatch(code, /\bimport\b|\brequire\s*\(|\bfrom\s+['"]/, file);
});

test('where nothing is counted, the stand-in of the sender answers as the sender does, and sends nothing', async () => {
  const standIn = (await load('src/kit/app/count.ts')) as unknown as typeof sender;
  const { count: _none, ...bare } = fixtureGame as AnyGame;
  const games: AnyGame[] = [
    bare,
    { ...bare, count: { visits: '' } },
    { ...bare, count: { visits: '', views: 'https://shared.counter.example/count' } },
    // A list of what is used without an address to send it to.
    { ...bare, count: { visits: '', uses: { filters: 'every', cards: 'every' } } },
    // A site with a host of its own, and one whose address is no address.
    { ...bare, site: { ...bare.site, origin: 'https://cards.example', basePath: '/' } },
    { ...bare, site: { ...bare.site, origin: 'not an address', basePath: '/' } },
  ];
  for (const game of games) {
    const sent: string[] = [];
    const win = {
      location: { hostname: new URL(fixtureGame.site.origin).hostname, origin: fixtureGame.site.origin },
      parent: null as unknown,
      navigator: { webdriver: false },
      document: { referrer: 'https://forum.example/thread', visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} },
      fetch: (address: string) => {
        sent.push(address);
        return Promise.resolve();
      },
      addEventListener: () => {
        sent.push('a listener for errors');
      },
      setTimeout: () => {
        sent.push('something to call later');
      },
    };
    win.parent = win;
    const where = `${game.site.origin}${game.site.basePath} with ${JSON.stringify(game.count)}`;
    for (const [name, counts] of [['the sender', sender], ['its stand-in', standIn]] as const) {
      assert.deepEqual(counts.counting(game, win), { visits: false, views: false }, `${name}: ${where}`);
      assert.equal(counts.countingUses(game, win), false, `${name}: ${where}`);
      assert.equal(counts.countSaid(game, win), null, `${name}: ${where}`);
      // The page's start, a control of the kit and a part of the site's own, as each calls it.
      assert.equal(counts.countUses(game, fixtureCards, win), undefined);
      assert.equal(counts.countDrawn('list', undefined, 'en'), undefined);
      assert.equal(counts.countVisit(game, 'list', win), undefined);
      assert.equal(counts.countView(game, 'card', win), undefined);
      assert.equal(counts.countEvent('filters-opened'), undefined);
      assert.equal(counts.countEvent('filter-kind', 'toy'), undefined);
      assert.equal(counts.countTyped(true), undefined);
      assert.equal(counts.countList(0, true), undefined);
    }
    assert.deepEqual(sent, [], where);
    assert.equal(standIn.countName(game), sender.countName(game), where);
  }
  assert.deepEqual(standIn.PAGE_KINDS, sender.PAGE_KINDS);
});

test('the stand-ins of the texts and of the two components hold no sentence and draw nothing', async () => {
  assert.deepEqual((await load('src/kit/i18n/count.ts')).count, {});
  const { CountLine, QuestionWords, told } = (await load('src/kit/ui/Count.tsx')) as Record<string, (...given: unknown[]) => unknown>;
  assert.equal(CountLine!(), null);
  assert.equal(QuestionWords!(), null);
  // A link that leads away is given nothing: no press of it is told to anyone.
  assert.deepEqual(told!('link-out', 'source'), {});
  // No word of the count is in what such a site is built from.
  for (const [file, code] of Object.entries(UNCOUNTED)) assert.doesNotMatch(code, /GoatCounter|cookie|Google|webdriver|fetch/i, file);
});
