// The count without cookies (count.ts): what it sends, where to, when, and what the page says
// about it. The sender is run here with a stand-in for the browser, whose `fetch` sends nothing.
// The same in a real browser, with a stand-in for the counter, is e2e/count.spec.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { countAddresses, type AnyGame, type CountUses } from '../core/define.ts';
import { fixtureCards, fixtureGame, spokenGame } from '../core/fixture.ts';
import { count as texts } from '../i18n/count.ts';
import { en } from '../i18n/en.ts';
import { PAGE_KINDS, countDrawn, countEvent, countList, countName, countSaid, countTyped, countUses, countView, countVisit, counting, countingUses, type CountWindow } from './count.ts';

// Made-up count addresses, on a name that is nobody's.
const VISITS = 'https://fixture.counter.example/count';
const VIEWS = 'https://shared.counter.example/count';
const PUBLISHED = 'example.org';
// A word that stands wherever a visitor's own words can stand.
const WORD = 'zzsecret';

/** The fixture game as a site of a host with a sister site on it, counting at `visits` and `views`. */
function game(count: AnyGame['count'] | null = { visits: VISITS }, site: Partial<AnyGame['site']> = {}): AnyGame {
  const { count: _none, ...rest } = fixtureGame as AnyGame;
  const counted: AnyGame = {
    ...rest,
    site: {
      ...fixtureGame.site,
      otherSites: [
        { name: 'Sister Search', url: `https://${PUBLISHED}/sister/` },
        { name: 'On another host', url: 'https://elsewhere.example/other/' },
      ],
      ...site,
    },
  };
  return count === null ? counted : { ...counted, count };
}
const both = game({ visits: VISITS, views: VIEWS });

interface Request {
  readonly address: string;
  readonly init: RequestInit;
}

// The time, as the sender reads it (`Date.now`): it stands still unless a test moves it on.
let clock = 1_000_000;
Date.now = () => clock;

/**
 * A browser, played: a page load in a browser that is as described. Its `fetch` writes down what
 * it is given. What the sender asks it to call later is kept, and called when the test moves the
 * time on (`later`); `fails` plays an error that the page's script did not catch.
 */
function browser({ host = PUBLISHED, referrer = '', visible = true, webdriver = false, framed = false, fetchDoes = 'resolves' as 'resolves' | 'rejects' | 'throws' } = {}) {
  const sent: Request[] = [];
  const listeners: (() => void)[] = [];
  const failures: ((event?: unknown) => void)[] = [];
  const timers: { readonly run: () => void; readonly at: number }[] = [];
  const document = {
    referrer,
    visibilityState: visible ? 'visible' : 'hidden',
    addEventListener: (_type: string, listener: () => void) => void listeners.push(listener),
    removeEventListener: (_type: string, listener: () => void) => {
      if (listeners.includes(listener)) listeners.splice(listeners.indexOf(listener), 1);
    },
  };
  const win = {
    location: { hostname: host, origin: `https://${host}` },
    parent: null as unknown,
    navigator: { webdriver },
    document,
    fetch(address: string, init: RequestInit): Promise<unknown> {
      if (fetchDoes === 'throws') throw new TypeError('fetch is not for you');
      sent.push({ address, init });
      return fetchDoes === 'rejects' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve();
    },
    addEventListener: (_type: string, listener: (event?: unknown) => void) => void failures.push(listener),
    setTimeout: (run: () => void, after: number) => void timers.push({ run, at: clock + after }),
  };
  win.parent = framed ? {} : win;
  const becomes = (state: 'visible' | 'hidden') => {
    document.visibilityState = state;
    listeners.slice().forEach((listener) => listener());
  };
  /** Moves the time on, and calls what the sender asked to have called by then, each at its own time. */
  const later = (milliseconds: number) => {
    const until = clock + milliseconds;
    for (;;) {
      const next = timers.filter((timer) => timer.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      timers.splice(timers.indexOf(next), 1);
      clock = Math.max(clock, next.at);
      next.run();
    }
    clock = until;
  };
  /** An error the page's script did not catch, as the browser tells the page of it: with what it said. */
  const fails = (message: string) => failures.slice().forEach((listener) => listener({ message, error: new Error(message), reason: message, filename: `https://${host}/${message}.js` }));
  return { win: win satisfies CountWindow, sent, listeners, becomes, later, fails, timers };
}
const to = (request: Request) => request.address.split('?')[0];
const fields = (request: Request) => Object.fromEntries(new URL(request.address).searchParams);

const unhandled: string[] = [];
process.on('unhandledRejection', (error) => unhandled.push(String(error)));

// ---- What is sent

test('a page load of the published site sends the visit: one request, built from fixed words', () => {
  const { win, sent, listeners } = browser();
  countVisit(game(), 'list', win);
  assert.deepEqual(sent, [
    {
      address: `${VISITS}?p=%2F`,
      // No cookie is sent and none is kept, the page's address does not travel as a referrer, and
      // the request has no body and no headers of its own.
      init: { method: 'POST', mode: 'no-cors', keepalive: true, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' },
    },
  ]);
  assert.equal(listeners.length, 0, 'no listener is left behind');
});

test('while the second address is empty or left out, nothing at all is sent for a view', () => {
  for (const count of [{ visits: VISITS, views: '' }, { visits: VISITS }]) {
    const { win, sent } = browser();
    countVisit(game(count), 'list', win);
    countView(game(count), 'list', win);
    assert.deepEqual(sent.map(to), [VISITS], 'the visit alone');
    assert.deepEqual(sent.map(fields), [{ p: '/' }]);
  }
});

test("with the second address set, the first view goes with the visit, to that address, under the site's name", () => {
  const { win, sent } = browser();
  countVisit(both, 'list', win);
  // The visit to the visits address, the view to the views address, and nothing to any other.
  assert.deepEqual(sent.map(to), [VISITS, VIEWS]);
  assert.deepEqual(sent.map(fields), [{ p: '/' }, { p: 'fixture-view-list', e: 'true' }]);
  assert.deepEqual(sent[1]!.init, sent[0]!.init);
});

test("a later view goes to the second address under the site's name, and none carries `ns`", () => {
  const { win, sent } = browser();
  countVisit(both, 'card', win);
  countView(both, 'credits', win);
  assert.deepEqual(sent.map(to), [VISITS, VIEWS, VIEWS]);
  assert.deepEqual(sent.slice(1).map(fields), [
    { p: 'fixture-view-card', e: 'true' },
    { p: 'fixture-view-credits', e: 'true' },
  ]);
  for (const request of sent) {
    assert.ok(!('ns' in fields(request)), request.address);
    assert.doesNotMatch(request.address, /[?&]ns=/);
  }
});

test('a second call in the same page load sends nothing more, and another page load counts again', () => {
  const first = browser();
  countVisit(both, 'list', first.win);
  countVisit(both, 'list', first.win);
  assert.equal(first.sent.length, 2);
  const second = browser();
  countVisit(both, 'list', second.win);
  assert.equal(second.sent.length, 2);
});

test('of the page a visitor came from, the host alone is passed on', () => {
  const cases: [string, string | undefined][] = [
    ['', undefined],
    ['not an address', undefined],
    ['https://www.search.example/', 'https://www.search.example'],
    [`https://forum.example/thread/123?x=${WORD}#${WORD}`, 'https://forum.example'],
    [`https://forum.example:8443/${WORD}`, 'https://forum.example:8443'],
    ['android-app://com.example.app/', 'android-app://com.example.app'],
    // A sister site is on this site's host: by its name, without its view.
    [`https://${PUBLISHED}/sister/?find=${WORD}`, `https://${PUBLISHED}/sister/`],
    [`https://${PUBLISHED}/sister`, `https://${PUBLISHED}/sister/`],
    // This site itself, where the browser names the page: a link followed from an address without a view.
    [`https://${PUBLISHED}/fixture/?find=${WORD}`, undefined],
    [`https://${PUBLISHED}/fixture/card/${WORD}/`, undefined],
    // The host's first page, and a page of the host that is no sister site: the host. The first page is
    // also all that a page of this site is told of this site where the page before named its host alone
    // (a page of the kit while its address holds a view): a card opened in a new tab from such a list.
    [`https://${PUBLISHED}/`, `https://${PUBLISHED}`],
    [`https://${PUBLISHED}/${WORD}/page?find=${WORD}`, `https://${PUBLISHED}`],
    // A site the footer links to on another host is no sister site of this host.
    [`https://${PUBLISHED}/other/?find=${WORD}`, `https://${PUBLISHED}`],
  ];
  for (const [referrer, host] of cases) {
    const { win, sent } = browser({ referrer });
    countVisit(game(), 'list', win);
    assert.deepEqual(fields(sent[0]!), host === undefined ? { p: '/' } : { p: '/', r: host }, `from ${JSON.stringify(referrer)}`);
    assert.ok(!sent[0]!.address.includes(WORD), `the word is not sent, from ${JSON.stringify(referrer)}`);
  }
});

test('a site with a host of its own is itself on every page of that host, and is named by the host', () => {
  const own = game({ visits: VISITS, views: VIEWS }, { origin: 'https://cards.example', basePath: '/', otherSites: [] });
  assert.equal(countName(own), 'cards.example');
  for (const referrer of ['https://cards.example/', `https://cards.example/card/${WORD}/?find=${WORD}`, 'https://cards.example/credits/']) {
    const { win, sent } = browser({ host: 'cards.example', referrer });
    countVisit(own, 'card', win);
    assert.deepEqual(sent.map(fields), [{ p: '/' }, { p: 'cards.example-view-card', e: 'true' }], referrer);
  }
  const from = browser({ host: 'cards.example', referrer: `https://forum.example/${WORD}` });
  countVisit(own, 'list', from.win);
  assert.deepEqual(fields(from.sent[0]!), { p: '/', r: 'https://forum.example' });
  // A site in a folder is named by the folder.
  assert.equal(countName(game()), 'fixture');
});

test("an automated browser says that it is one, and a visitor's browser says nothing of the kind", () => {
  const automated = browser({ webdriver: true });
  countVisit(both, 'list', automated.win);
  assert.deepEqual(automated.sent.map(fields), [{ p: '/', b: '153' }, { p: 'fixture-view-list', e: 'true', b: '153' }]);
  const visitor = browser();
  countVisit(both, 'list', visitor.win);
  assert.deepEqual(visitor.sent.map(fields), [{ p: '/' }, { p: 'fixture-view-list', e: 'true' }]);
});

// ---- When, and where from

test('a hidden page sends nothing until it is seen, and then once', () => {
  const { win, sent, listeners, becomes } = browser({ visible: false });
  countVisit(both, 'list', win);
  assert.deepEqual([sent.length, listeners.length], [0, 1]);
  becomes('visible');
  assert.deepEqual([sent.length, listeners.length], [2, 0]);
  becomes('hidden');
  becomes('visible');
  assert.equal(sent.length, 2, 'hidden and seen again');
});

test('only the published site counts: a local build, a preview and a copy on another host send nothing', () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'someone.example', `${PUBLISHED}.example`, `www.${PUBLISHED}`]) {
    const { win, sent } = browser({ host });
    countVisit(both, 'list', win);
    countView(both, 'list', win);
    assert.equal(sent.length, 0, host);
    assert.deepEqual(counting(both, win), { visits: false, views: false }, host);
    assert.equal(countSaid(both, win), null, host);
  }
});

test('inside a frame nothing is sent', () => {
  const { win, sent } = browser({ framed: true });
  countVisit(both, 'list', win);
  countView(both, 'list', win);
  assert.equal(sent.length, 0);
  assert.deepEqual(counting(both, win), { visits: false, views: false });
});

test('without a count address nothing is sent, and a second address alone counts nothing', () => {
  const none: (AnyGame['count'] | null)[] = [null, { visits: '' }, { visits: '', views: VIEWS }, { views: VIEWS } as unknown as AnyGame['count']];
  for (const count of none) {
    const site = game(count);
    const { win, sent } = browser();
    countVisit(site, 'list', win);
    countView(site, 'list', win);
    assert.equal(sent.length, 0, JSON.stringify(count));
    assert.deepEqual(counting(site, win), { visits: false, views: false });
    assert.deepEqual(countAddresses(site), { visits: '', views: '' });
  }
  assert.deepEqual(countAddresses(both), { visits: VISITS, views: VIEWS });
  assert.deepEqual(countAddresses(game()), { visits: VISITS, views: '' });
});

test('a counter that cannot be reached, and a browser that cannot send, change nothing for the page', async () => {
  const unreachable = browser({ fetchDoes: 'rejects' });
  countVisit(both, 'list', unreachable.win);
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(unreachable.sent.length, 2, 'each is tried once');
  assert.deepEqual(unhandled, []);

  const cannot = browser({ fetchDoes: 'throws' });
  assert.doesNotThrow(() => countVisit(both, 'list', cannot.win));
  assert.equal(cannot.sent.length, 0);
});

test('one page sends the counter no more in a second than it takes', () => {
  const { win, sent } = browser();
  countVisit(both, 'list', win);
  for (let i = 0; i < 6; i++) countView(both, 'list', win);
  assert.equal(sent.length, 4, 'the visit, its view, and two more views');
  clock += 999;
  countView(both, 'list', win);
  assert.equal(sent.length, 4, 'still inside the second');
  clock += 1;
  for (let i = 0; i < 6; i++) countView(both, 'list', win);
  assert.equal(sent.length, 8, 'the next second');
});

// ---- What the page says

test('the page says what is counted where a count is sent, and nothing of a count where none is', () => {
  const says = (site: AnyGame, described: Parameters<typeof browser>[0] = {}) => {
    const { win } = browser(described);
    return [counting(site, win), countSaid(site, win)];
  };
  assert.deepEqual(says(game()), [{ visits: true, views: false }, 'count.said']);
  assert.deepEqual(says(game({ visits: VISITS, views: '' })), [{ visits: true, views: false }, 'count.said']);
  assert.deepEqual(says(both), [{ visits: true, views: true }, 'count.said.views']);
  const nothing = [{ visits: false, views: false }, null];
  assert.deepEqual(says(game(null)), nothing);
  assert.deepEqual(says(game({ visits: '', views: VIEWS })), nothing);
  assert.deepEqual(says(both, { host: 'localhost' }), nothing);
  assert.deepEqual(says(both, { host: 'someone.example' }), nothing);
  assert.deepEqual(says(both, { framed: true }), nothing);
});

test('each sentence of a site without a list is one line of at most 25 words, and only the one for page views names a page view', () => {
  for (const key of ['count.said', 'count.said.views'] as const) assert.ok(texts[key].split(' ').length <= 25, texts[key]);
  assert.equal(
    texts['count.said'],
    'Every visit is counted without cookies by GoatCounter, with the site you came from and your country. That count stores nothing in your browser.',
  );
  assert.match(texts['count.said.views'], /a page view/);
  assert.doesNotMatch(texts['count.said'], /page view/);
  // Where every visit is counted anyway, the question asks for Google Analytics by name, and "too".
  assert.equal(texts['count.consent.title'], 'May Google Analytics count your visit too?');
  // The rest of the question is the kit's sentence, as a site without a count has it.
  assert.equal(texts['count.consent'], en['consent.text'].replace(/^[^?]*\? /, ''));
  assert.notEqual(texts['count.consent'], en['consent.text']);
  // None of them promises more than is held: no "only", "nothing else", "no other", "nothing is sent" about the count.
  for (const key of ['count.said', 'count.said.views', 'count.said.uses', 'count.said.views.uses'] as const) assert.doesNotMatch(texts[key], /\bonly\b|nothing else|no other|nothing is sent/i);
  // The sentences of a site without a list are the ones of the owner's other card searches, letter for letter.
  assert.equal(
    texts['count.said.views'],
    'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.',
  );
});

test('the kind of page is one of four fixed words', () => {
  assert.deepEqual(PAGE_KINDS, { grid: 'list', card: 'card', credits: 'credits', notFound: 'notfound' });
});

// ---- The sender's own text

test("the sender reads nothing of a visitor's own: no address, no title, no cookie, no storage", () => {
  const source = readFileSync(new URL('./count.ts', import.meta.url), 'utf8');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const uses = (thing: string) => [...new Set([...code.matchAll(new RegExp(`\\b${thing}\\s*\\.(\\w+)`, 'g'))].map((match) => match[1]))].sort();
  // Of the page's address: the host name, and the origin to tell a sister site from another host.
  assert.deepEqual(uses('location'), ['hostname', 'origin']);
  assert.deepEqual(uses('document'), ['addEventListener', 'referrer', 'removeEventListener', 'visibilityState']);
  assert.deepEqual(uses('navigator'), ['webdriver']);
  // Of the browser it reads what `CountWindow` names and no more: the page is given as that. For
  // the names of use it hears of an error, and has itself called a moment later.
  assert.deepEqual(uses('win'), ['addEventListener', 'document', 'fetch', 'location', 'navigator', 'parent', 'setTimeout']);
  // It hears that the page's script failed, by a listener that takes nothing of the error.
  assert.deepEqual([...code.matchAll(/win\.addEventListener\('(\w+)', (\w+)\)/g)].map((match) => `${match[1]}: ${match[2]}`), ['error: failed', 'unhandledrejection: failed']);
  assert.match(code, /const failed = \(\) => \{/);
  assert.doesNotMatch(code, /\bwindow\./, 'the window is the one it is given');
  assert.doesNotMatch(code, /cookie|Storage|indexedDB|caches\b|sendBeacon|new Image|\.title\b|\.search\b|\.hash\b|\.href\b|history\b/);
  // No parameter of the counter's but the stable ones: the path, the referrer, the mark of an
  // event and the mark of an automated browser.
  assert.doesNotMatch(code, /\b(ns|q|t|s|rnd)\s*:/);
  const lettersOf = (pattern: RegExp) => [...new Set([...code.matchAll(pattern)].map((match) => match[1]))].sort();
  assert.deepEqual(lettersOf(/[{,]\s*([a-z])\s*[:,}]/g), ['e', 'p', 'r'], 'the fields of a request');
  assert.deepEqual(lettersOf(/query\.set\('(\w+)'/g), ['b'], 'the one field that is added');
  assert.deepEqual(lettersOf(/\bnew URLSearchParams\((\w+)\)/g), ['fields'], 'and nothing else is put into the query');
});

// ---- The names of use (`count.uses`)

const EVERY: CountUses = { filters: 'every', sorts: 'every', cards: 'every', languages: 'every', sites: 'every', own: ['deck-opened'] };
/** The fixture game with every line of the list, with and without the second address. */
const listed = game({ visits: VISITS, views: VIEWS, uses: EVERY });
const listedAlone = game({ visits: VISITS, uses: EVERY });

/** The kit's fixed names, written out: a name the kit gets has its line here before it is sent. */
const KIT_FIXED = [
  'search-typed', 'search-cleared', 'filters-opened', 'filter-group-opened', 'filter-reset', 'sort-changed', 'card-opened', 'card-step', 'card-link-copied',
  'view-list', 'view-card', 'view-credits', 'view-notfound', 'list-empty', 'error-app', 'language-opened', 'note-opened', 'note-original', 'note-correction', 'privacy-opened',
];
/** The fixed names the fixture's list adds: its five filters, each by its id, and the one name of its own. */
const SITE_FIXED = ['filter-kind', 'filter-tag', 'filter-only', 'filter-size', 'filter-rare', 'deck-opened'];
const family = (key: string, prefix: string, members: readonly string[]): [key: string, member: string, name: string][] => members.map((member) => [key, member, `${prefix}-${member}`]);
/** Every family of the fixture game: what the door is handed, a member as the config or the data has it, the name it is sent under. */
const FAMILIES: [key: string, member: string, name: string][] = [
  ...family('search-typed', 'search-typed', ['text', 'nothing']),
  ...family('theme', 'theme', ['system', 'light', 'dark']),
  ...family('link-out', 'link-out', ['source', 'licence', 'site', 'notice', 'credit', 'credit-licence', 'record']),
  ...family('filter-kind', 'filter-kind', ['tool', 'toy', 'treat']),
  ...family('filter-tag', 'filter-tag', ['red', 'round', 'loud', 'soft']),
  ...family('filter-only', 'filter-only', ['tool', 'toy', 'treat']),
  ...family('sort-changed', 'sort', ['name', 'size', 'kind']),
  ...family('view-card', 'view-card', ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7']),
  ['language-shown', 'en', 'language-shown-en'],
  ['language-picked', 'en', 'language-picked-en'],
  ['link-more-search', `https://${PUBLISHED}/sister/`, 'link-more-search-sister'],
  ['link-more-search', 'https://elsewhere.example/other/', 'link-more-search-other'],
];

/**
 * A page of a site, seen: the list is named and the visit is sent, as the page's start does it.
 * `names` is every name of use it has sent since, in the order they left: what went to the site's
 * own address as an event.
 */
function page(site: AnyGame = listed, described: Parameters<typeof browser>[0] = {}) {
  const played = browser(described);
  countUses(site, fixtureCards, played.win);
  countVisit(site, 'list', played.win);
  const names = () => played.sent.filter((request) => to(request) === VISITS && fields(request).e === 'true').map((request) => fields(request).p!);
  return { ...played, names };
}

/** Uses everything the fixture's list can send, a little at a time, so that nothing finds the lists full. */
function everythingUsed(played: ReturnType<typeof page>): void {
  for (const name of [...KIT_FIXED, ...SITE_FIXED]) {
    countEvent(name);
    played.later(600);
  }
  for (const [key, member] of FAMILIES) {
    countEvent(key, member);
    played.later(600);
  }
  played.later(5000);
}

test("every fixed name of the kit and every member of every family is sent through the door: to the site's own address, bare, with e=true", () => {
  const played = page();
  everythingUsed(played);
  const expected = [...KIT_FIXED, ...SITE_FIXED, ...FAMILIES.map(([, , name]) => name)];
  assert.deepEqual(played.names().sort(), [...expected].sort());
  assert.equal(new Set(expected).size, expected.length);
  // The visit and its view, and then names alone: each to the site's own address, with the name
  // and the mark of an event and no other field, in a request that is the visit's otherwise.
  assert.deepEqual(played.sent.slice(0, 2).map((request) => [to(request), fields(request)]), [[VISITS, { p: '/' }], [VIEWS, { p: 'fixture-view-list', e: 'true' }]]);
  for (const request of played.sent.slice(2)) {
    assert.equal(to(request), VISITS, request.address);
    assert.deepEqual(Object.keys(fields(request)), ['p', 'e'], request.address);
    assert.equal(fields(request).e, 'true');
    assert.match(fields(request).p!, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.deepEqual(request.init, played.sent[0]!.init);
  }
  // Nothing new goes to the address the sites share: the page view of the visit, as before.
  assert.deepEqual(played.sent.filter((request) => to(request) === VIEWS).map(fields), [{ p: 'fixture-view-list', e: 'true' }]);
  // An automated browser says so with a name of use as with the visit.
  const automated = page(listedAlone, { webdriver: true });
  countEvent('filters-opened');
  assert.deepEqual(automated.sent.map(fields), [{ p: '/', b: '153' }, { p: 'filters-opened', e: 'true', b: '153' }]);
});

test('what is not in the list sends nothing: a made-up word, a name of another kind, an id the data does not have, a code no language has', () => {
  const played = page();
  const nothing: [name: unknown, member?: unknown][] = [
    [WORD],
    [`filter-${WORD}`],
    [`filter-${WORD}`, 'tool'],
    [`deck-opened-${WORD}`],
    // A member's name is no fixed name, and a family that has no name of its own is none either.
    ['filter-kind-tool'],
    ['view-card-f1'],
    ['sort-name'],
    ['theme-dark'],
    ['language-shown-en'],
    ['theme'],
    ['link-out'],
    ['language-shown'],
    ['language-picked'],
    ['link-more-search'],
    // A member the family does not have.
    ['theme', WORD],
    ['theme', 'Dark'],
    ['link-out', WORD],
    ['link-out', `https://${PUBLISHED}/${WORD}/`],
    ['language-shown', 'de'],
    ['language-shown', WORD],
    ['language-picked', 'xx'],
    ['link-more-search', `https://${PUBLISHED}/${WORD}/`],
    ['link-more-search', 'sister'],
    ['link-more-search', `https://${PUBLISHED}/sister/?find=${WORD}`],
    // What every record has, and what is no string at all.
    ['__proto__'],
    ['constructor'],
    ['toString'],
    ['theme', '__proto__'],
    [42],
    [null],
    [undefined],
    [{ toString: () => 'filters-opened' }],
    [['filters-opened']],
    ['theme', 7],
    ['theme', { toString: () => 'dark' }],
  ];
  for (const [name, member] of nothing) {
    countEvent(name as string, member as string);
    played.later(2000);
    assert.deepEqual(played.names(), [], JSON.stringify([name, member]));
  }
  // A family that has a name of its own is counted by it, and not by a member it does not have.
  const own: [string, string][] = [
    ['filter-kind', WORD],
    ['filter-kind', 'dragon'],
    ['filter-kind', 'red'],
    ['filter-size', '3'],
    ['sort-changed', 'speed'],
    ['sort-changed', WORD],
    ['view-card', 'f99'],
    ['view-card', WORD],
    ['view-card', 'F1'],
    ['search-typed', WORD],
  ];
  for (const [name, member] of own) {
    countEvent(name, member);
    played.later(2000);
  }
  assert.deepEqual(played.names(), ['filter-kind', 'filter-size', 'sort-changed', 'view-card', 'search-typed']);
  for (const request of played.sent) assert.ok(!request.address.includes(WORD), request.address);
});

test('a name is sent once for a page load, however often its thing is used, and another page load counts it again', () => {
  const first = page();
  for (let use = 0; use < 5; use++) {
    countEvent('filters-opened');
    countEvent('filter-kind', 'toy');
    countDrawn('card', 'f1', 'en');
    first.later(3000);
  }
  // The fixed names go first, then the names that say which one it was.
  assert.deepEqual(first.names(), ['filters-opened', 'filter-kind', 'view-card', 'filter-kind-toy', 'view-card-f1', 'language-shown-en']);
  const second = page();
  countEvent('filters-opened');
  second.later(3000);
  assert.deepEqual(second.names(), ['filters-opened']);
  assert.equal(first.names().length, 6, 'and the first page has sent no more');
});

test('no name is sent before the page was seen and its visit has gone: what was drawn meanwhile is told then, the fixed names first', () => {
  const { win, sent, becomes, later } = browser({ visible: false });
  countUses(listed, fixtureCards, win);
  countDrawn('card', 'f1', 'en');
  countVisit(listed, 'card', win);
  countEvent('filters-opened');
  later(10_000);
  assert.equal(sent.length, 0, 'a hidden page sends nothing');
  becomes('visible');
  later(10_000);
  assert.deepEqual(
    sent.map((request) => fields(request).p),
    ['/', 'fixture-view-card', 'view-card', 'filters-opened', 'view-card-f1', 'language-shown-en'],
  );
  // A name handed over before the visit is asked for at all waits for it the same way.
  const early = browser();
  countUses(listedAlone, fixtureCards, early.win);
  countEvent('filters-opened');
  early.later(10_000);
  assert.equal(early.sent.length, 0);
  countVisit(listedAlone, 'list', early.win);
  assert.deepEqual(early.sent.map((request) => fields(request).p), ['/', 'filters-opened']);
});

/** Everything the door and its helpers can be told, in one go. */
function someUsed(played: ReturnType<typeof page>): void {
  countEvent('filters-opened');
  countEvent('filter-kind', 'toy');
  countEvent('deck-opened');
  countTyped(true);
  countList(0, true);
  countDrawn('card', 'f1', 'en');
  played.fails(WORD);
  played.later(10_000);
}

test('no name of use where no visit is counted: another host name, a frame, no count address, a second address alone', () => {
  const nowhere: [AnyGame, Parameters<typeof browser>[0]][] = [
    [listed, { host: 'localhost' }],
    [listed, { host: '127.0.0.1' }],
    [listed, { host: 'someone.example' }],
    [listed, { host: `www.${PUBLISHED}` }],
    [listed, { framed: true }],
    [game({ visits: '', uses: EVERY }), {}],
    [game({ visits: '', views: VIEWS, uses: EVERY }), {}],
    [game({ views: VIEWS, uses: EVERY } as unknown as AnyGame['count']), {}],
    [game(null), {}],
  ];
  for (const [site, described] of nowhere) {
    const played = page(site, described);
    someUsed(played);
    const where = `${JSON.stringify(site.count)} ${JSON.stringify(described)}`;
    assert.deepEqual(played.sent, [], where);
    assert.equal(countingUses(site, played.win), false, where);
    assert.equal(countSaid(site, played.win), null, where);
    assert.equal(played.timers.length, 0, `nothing is left to be called later: ${where}`);
  }
});

test('the three states of a site: no address, an address without a list, an address with a list, and what each says beside what it sends', () => {
  const state = (site: AnyGame) => {
    const played = page(site);
    someUsed(played);
    return { sent: played.sent.map((request) => [to(request), fields(request)]), said: countSaid(site, played.win), uses: countingUses(site, played.win) };
  };
  // No address: nothing is sent and nothing is said.
  assert.deepEqual(state(game(null)), { sent: [], said: null, uses: false });
  // An address and no list: the visit, and the page view where there is a second address, as
  // before the kit knew a name of use, and the sentences of then.
  const visit = [VISITS, { p: '/' }];
  const view = [VIEWS, { p: 'fixture-view-list', e: 'true' }];
  assert.deepEqual(state(game({ visits: VISITS })), { sent: [visit], said: 'count.said', uses: false });
  assert.deepEqual(state(both), { sent: [visit, view], said: 'count.said.views', uses: false });
  // An address and a list: the same first, then the names of use, to the site's own address; and
  // the page says so.
  const names = ['filters-opened', 'filter-kind', 'deck-opened', 'search-typed', 'view-card', 'error-app', 'list-empty', 'filter-kind-toy', 'view-card-f1', 'language-shown-en', 'search-typed-nothing'];
  const alone = state(listedAlone);
  assert.equal(alone.said, 'count.said.uses');
  assert.equal(alone.uses, true);
  assert.deepEqual(alone.sent[0], visit);
  assert.deepEqual(alone.sent.slice(1).map(([address]) => address), names.map(() => VISITS));
  assert.deepEqual(alone.sent.slice(1).map(([, sent]) => (sent as Record<string, string>).p).sort(), [...names].sort());
  const withViews = state(listed);
  assert.equal(withViews.said, 'count.said.views.uses');
  assert.deepEqual(withViews.sent.slice(0, 2), [visit, view]);
  assert.deepEqual(withViews.sent.slice(2).map(([address]) => address), names.map(() => VISITS));
  // An empty list: the kit's own names, and none of the site's.
  const empty = state(game({ visits: VISITS, uses: {} }));
  assert.equal(empty.said, 'count.said.uses');
  assert.deepEqual(empty.sent.slice(1).map(([, sent]) => (sent as Record<string, string>).p).sort(), ['error-app', 'filters-opened', 'list-empty', 'search-typed', 'search-typed-nothing', 'view-card'].sort());
  // A list that is no list is none.
  for (const uses of ['every', ['filters'], null, 7]) {
    assert.deepEqual(state(game({ visits: VISITS, uses } as unknown as AnyGame['count'])), { sent: [visit], said: 'count.said', uses: false }, JSON.stringify(uses));
  }
});

test('no more than four requests leave in a second and a tenth: what waits is sent in turns, the fixed names first, sixteen of each at the most', () => {
  const played = page(listedAlone);
  const left: number[] = [];
  const fetch = played.win.fetch;
  played.win.fetch = (address, init) => {
    left.push(clock);
    return fetch(address, init);
  };
  const start = clock;
  const fixed = [...KIT_FIXED, ...SITE_FIXED];
  const members = FAMILIES.filter(([key]) => !['filter-kind', 'filter-tag', 'filter-only'].includes(key));
  // Everything at once: twenty-six fixed names, and thirty members whose families were named already.
  for (const name of fixed) countEvent(name);
  for (const [key, member] of members) countEvent(key, member);
  assert.equal(fixed.length, 26);
  assert.equal(members.length, 26);
  // The visit left at the start: three names go with it, and no more inside the second and a tenth.
  assert.deepEqual(played.names(), fixed.slice(0, 3));
  played.later(1099);
  assert.deepEqual(played.names(), fixed.slice(0, 3));
  played.later(1);
  assert.deepEqual(played.names(), fixed.slice(0, 7));
  played.later(60_000);
  // Sixteen fixed names waited and were sent in their order, then sixteen members in theirs. What
  // found no room was dropped: seven fixed names and ten members.
  assert.deepEqual(played.names(), [...fixed.slice(0, 19), ...members.slice(0, 16).map(([, , name]) => name)]);
  // Never more than four in any second and a tenth, the visit among them.
  left.unshift(start);
  for (const at of left) assert.ok(left.filter((other) => other >= at && other < at + 1100).length <= 4, `${left.map((time) => time - start).join(' ')}`);
  assert.equal(played.timers.length, 0, 'nothing is left to be called later');
  // A name that found no room is not held against it: its next use is counted.
  countEvent(fixed[25]!);
  countEvent(members[25]![0], members[25]![1]);
  played.later(5000);
  assert.deepEqual(played.names().slice(-2), [fixed[25], members[25]![2]]);
});

test('a typed search is told by the name of the field, and once the list has stood by what it came to: never by a word', () => {
  // The helpers are handed no word: a yes or a no, and a number of cards. Nothing typed can be
  // passed on through them, and a word handed to one all the same tells nothing.
  assert.equal(countTyped.length, 1);
  assert.equal(countList.length, 2);
  const handed = page(listedAlone);
  countTyped(WORD as never);
  countTyped(1 as never);
  countList(3, true);
  handed.later(5000);
  assert.deepEqual(handed.names(), []);
  const typing = page(listedAlone);
  countTyped(true);
  countList(12, true);
  typing.later(500);
  countTyped(true);
  countList(3, true);
  typing.later(999);
  assert.deepEqual(typing.names(), ['search-typed'], 'while the typing goes on');
  typing.later(1);
  assert.deepEqual(typing.names(), ['search-typed', 'search-typed-text']);
  // The next search comes to nothing, and the list is empty.
  countTyped(true);
  countList(0, true);
  typing.later(1000);
  assert.deepEqual(typing.names(), ['search-typed', 'search-typed-text', 'search-typed-nothing', 'list-empty']);
  // A list that a filter or an address left empty, with nothing typed: it is empty, and no search came to anything.
  const filtered = page(listedAlone);
  countList(0, false);
  filtered.later(1000);
  assert.deepEqual(filtered.names(), ['list-empty']);
  // A search that an address brought was not typed here.
  const linked = page(listedAlone);
  countList(5, true);
  countList(5, true);
  linked.later(5000);
  assert.deepEqual(linked.names(), []);
  // Typed, and emptied again before the list stood: no search came to anything.
  const emptied = page(listedAlone);
  countTyped(true);
  countList(2, true);
  emptied.later(300);
  countList(60, false);
  emptied.later(5000);
  assert.deepEqual(emptied.names(), ['search-typed']);
  // A box that is emptied is no typed search: not by the keys, where the address had brought the
  // search, and not by the button, which tells its own name and nothing of typing.
  const brought = page(listedAlone);
  countList(5, true);
  brought.later(2000);
  countTyped(false);
  countList(60, false);
  brought.later(5000);
  assert.deepEqual(brought.names(), []);
  const button = page(listedAlone);
  countList(5, true);
  button.later(2000);
  countEvent('search-cleared');
  countList(60, false);
  button.later(5000);
  assert.deepEqual(button.names(), ['search-cleared']);
});

test('what is drawn is counted without a press: the screen by its kind, a card by its id as the data has it, the language by its code', () => {
  const site: AnyGame = { ...spokenGame, site: listedAlone.site, count: { visits: VISITS, uses: { cards: 'every', languages: ['en', 'qaa'] } } };
  const played = browser();
  countUses(site, fixtureCards, played.win);
  countVisit(site, 'list', played.win);
  const names = () => played.sent.slice(1).map((request) => fields(request).p);
  const drawn = (kind: string, card: string | undefined, language: string) => {
    countDrawn(kind, card, language);
    played.later(3000);
  };
  drawn('list', undefined, 'en');
  drawn('card', 'f2', 'en');
  drawn('card', 'f3', 'qaa');
  drawn('credits', undefined, 'qaa');
  assert.deepEqual(names(), ['view-list', 'language-shown-en', 'view-card', 'view-card-f2', 'view-card-f3', 'language-shown-qaa', 'view-credits']);
  // A card the site does not have is "not found", as the page shows it; a language the list does
  // not name is not counted, and neither is a kind or a code that nothing has.
  drawn('card', undefined, 'qab');
  drawn('notfound', undefined, 'qab');
  drawn('card', WORD, WORD);
  drawn(WORD, undefined, 'xx');
  assert.deepEqual(names().slice(7), ['view-notfound']);
  for (const request of played.sent) assert.ok(!request.address.includes(WORD), request.address);
});

test("an error the page's script did not catch is counted by a fixed name, once, with nothing of the error", () => {
  const played = page(listedAlone);
  played.fails(`${WORD} is not defined`);
  played.fails(`${WORD} again`);
  played.later(3000);
  assert.deepEqual(played.names(), ['error-app']);
  assert.deepEqual(played.sent.map(fields), [{ p: '/' }, { p: 'error-app', e: 'true' }]);
  for (const request of played.sent) assert.ok(!request.address.includes(WORD), request.address);
  // The page whose list was named last is the one that counts: an older page's error tells nothing.
  const next = page(listedAlone);
  played.fails(WORD);
  next.later(3000);
  assert.deepEqual(next.names(), []);
});

test('the sentence of a site with a list is read against everything the list can send: each name is of a kind the sentence has a word for', () => {
  // The kinds of name, each with the word the sentences have for it. A name that no line here
  // takes fails this test: its kind gets a word in the sentences first, and a line here.
  const KINDS: [RegExp, string][] = [
    [/^search-/, 'search'],
    [/^(filters-opened|filter-)/, 'filters'],
    [/^sort-/, 'sorting'],
    [/^(theme-|card-step$|card-link-copied$|language-opened$|privacy-opened$|note-|deck-opened$)/, 'buttons'],
    [/^link-/, 'links'],
    // A page that was drawn, one that showed no card, and one whose script failed.
    [/^(view-list|view-credits|view-notfound|list-empty|error-app)$/, 'pages'],
    [/^(card-opened$|view-card(-|$))/, 'cards'],
    [/^language-(shown|picked)-/, 'language'],
  ];
  const played = page();
  everythingUsed(played);
  const names = played.names();
  assert.equal(names.length, KIT_FIXED.length + SITE_FIXED.length + FAMILIES.length);
  const words = new Set<string>();
  for (const name of names) {
    const kinds = KINDS.filter(([pattern]) => pattern.test(name));
    assert.equal(kinds.length, 1, `${name}: of one kind that the sentence names`);
    words.add(kinds[0]![1]);
  }
  assert.deepEqual([...words].sort(), KINDS.map(([, word]) => word).sort(), 'every kind was sent');
  for (const key of ['count.said.uses', 'count.said.views.uses'] as const) {
    // Where a page view is counted as well, the sentence names the pages by it, once.
    for (const word of words) assert.match(texts[key], word === 'pages' && key === 'count.said.views.uses' ? /\ba page view\b/ : new RegExp(`\\b${word}\\b`), `${key} names "${word}"`);
    // What the visit itself carries is said as before, and that nothing typed is sent.
    for (const part of ['Every visit is counted without cookies by GoatCounter', 'the site you came from', 'your country', 'never what you type', 'stores nothing in your browser.']) assert.ok(texts[key].includes(part), `${key}: ${part}`);
  }
  assert.doesNotMatch(texts['count.said.uses'], /page view/);
  // The sentences of a site without a list name no use: they are true of a site that sends none.
  for (const key of ['count.said', 'count.said.views'] as const) for (const word of words) assert.doesNotMatch(texts[key], new RegExp(`\\b${word}\\b`), `${key} and "${word}"`);
  // The page says the sentence of what it sends.
  assert.equal(countSaid(listed, played.win), 'count.said.views.uses');
  assert.equal(countSaid(listedAlone, played.win), 'count.said.uses');
});
