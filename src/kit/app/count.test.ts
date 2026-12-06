// The count without cookies (count.ts): what it sends, where to, when, and what the page says
// about it. The sender is run here with a stand-in for the browser, whose `fetch` sends nothing.
// The same in a real browser, with a stand-in for the counter, is e2e/count.spec.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { countAddresses, type AnyGame } from '../core/define.ts';
import { fixtureGame } from '../core/fixture.ts';
import { count as texts } from '../i18n/count.ts';
import { en } from '../i18n/en.ts';
import { PAGE_KINDS, countEvent, countName, countSaid, countView, countVisit, counting, type CountWindow } from './count.ts';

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

/** A browser, played: a page load in a browser that is as described. Its `fetch` writes down what it is given. */
function browser({ host = PUBLISHED, referrer = '', visible = true, webdriver = false, framed = false, fetchDoes = 'resolves' as 'resolves' | 'rejects' | 'throws' } = {}) {
  const sent: Request[] = [];
  const listeners: (() => void)[] = [];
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
  };
  win.parent = framed ? {} : win;
  const becomes = (state: 'visible' | 'hidden') => {
    document.visibilityState = state;
    listeners.slice().forEach((listener) => listener());
  };
  return { win: win satisfies CountWindow, sent, listeners, becomes };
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

test('while the second address is empty or left out, nothing at all is sent for a view or an event', () => {
  for (const count of [{ visits: VISITS, views: '' }, { visits: VISITS }]) {
    const { win, sent } = browser();
    countVisit(game(count), 'list', win);
    countView(game(count), 'list', win);
    countEvent(game(count), 'something-done', win);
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

test("a later view and an event go to the second address, each under the site's name, and none carries `ns`", () => {
  const { win, sent } = browser();
  countVisit(both, 'card', win);
  countView(both, 'credits', win);
  countEvent(both, 'something-done', win);
  assert.deepEqual(sent.map(to), [VISITS, VIEWS, VIEWS, VIEWS]);
  assert.deepEqual(sent.slice(1).map(fields), [
    { p: 'fixture-view-card', e: 'true' },
    { p: 'fixture-view-credits', e: 'true' },
    { p: 'fixture-something-done', e: 'true' },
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
    countEvent(both, 'something-done', win);
    assert.equal(sent.length, 0, host);
    assert.deepEqual(counting(both, win), { visits: false, views: false }, host);
    assert.equal(countSaid(both, win), null, host);
  }
});

test('inside a frame nothing is sent', () => {
  const { win, sent } = browser({ framed: true });
  countVisit(both, 'list', win);
  countView(both, 'list', win);
  countEvent(both, 'something-done', win);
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
    countEvent(site, 'something-done', win);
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
  const now = Date.now;
  let clock = 1_000_000;
  Date.now = () => clock;
  try {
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
  } finally {
    Date.now = now;
  }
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

test('each sentence is one line of at most 25 words, and only the one for page views names a page view', () => {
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
  for (const key of ['count.said', 'count.said.views'] as const) assert.doesNotMatch(texts[key], /\bonly\b|nothing else|no other|nothing is sent/i);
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
  // Of the browser it reads what `CountWindow` names and no more: the page is given as that.
  assert.deepEqual(uses('win'), ['document', 'fetch', 'location', 'navigator', 'parent']);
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
