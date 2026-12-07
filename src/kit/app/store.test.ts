import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame } from '../core/define.ts';
import { fixtureCards, fixtureGame, sectionedGame, spokenGame } from '../core/fixture.ts';
import { placeHref } from '../core/url.ts';
import { EMPTY_VIEW, sectionFacts } from '../core/view.ts';
import { consentNow, consentState, readConsent, storeConsent } from './consent.ts';
import { createStore, rememberSection } from './store.ts';

/** An event as the fake window sends it: what the store asks of one. */
interface FakeEvent {
  persisted?: boolean;
  stopImmediatePropagation(): void;
}

/** What a tab keeps over a reload: its history and its session storage; and what the browser keeps for every tab. */
interface FakeTab {
  entries: { url: string; state: unknown }[];
  at: number;
  storage: Map<string, string>;
  /** Local storage: one for the host, whichever tab asks. Left out: a browser that gives none. */
  local?: Map<string, string>;
  /** The languages the browser asks for. Left out: English. */
  asks?: readonly string[];
}

/**
 * Just enough of a browser window: a history stack, session storage, a clock and frames that run when told
 * to, and a page that may hold the list of cards somewhere down from its top.
 */
function fakeWindow(start: string, tab: FakeTab = { entries: [{ url: start, state: null }], at: 0, storage: new Map() }) {
  const entries = tab.entries;
  let at = tab.at;
  const listeners: Record<string, { listener: (event: FakeEvent) => void; capture: boolean }[]> = {};
  /** Tells everyone who listens, in the browser's order: the capturing listeners first, each kind in the order it was added. */
  const fire = (type: string, more: object = {}) => {
    let stopped = false;
    const event: FakeEvent = { ...more, stopImmediatePropagation: () => void (stopped = true) };
    const all = listeners[type] ?? [];
    for (const { listener } of [...all.filter((one) => one.capture), ...all.filter((one) => !one.capture)]) {
      if (stopped) break;
      listener(event);
    }
  };
  /** The browser will not change the address: it throws, as Safari does past its limit, or says nothing. */
  let refusing: 'throws' | 'drops' | null = null;
  /** How far down the page can stand; null for a page that is as long as anyone asks. */
  let pageEnd: number | null = null;
  /** Who looks at the size of the page (a ResizeObserver). */
  const observers: (() => void)[] = [];
  const timers = new Map<number, () => void>();
  let nextTimer = 1;
  /** What waits for the next frame. */
  let waiting: (() => void)[] = [];
  /** Where the list begins, from the top of the page; null on a page without it. */
  let listTop: number | null = null;
  /** Whether the browser says that the visitor points with a finger. */
  let coarse = false;
  const location = {
    protocol: 'https:',
    hostname: 'example.org',
    port: '8443',
    get pathname() {
      return entries[at]!.url.split('#')[0]!.split('?')[0]!;
    },
    get search() {
      const query = entries[at]!.url.split('#')[0]!.split('?')[1];
      return query ? `?${query}` : '';
    },
    get hash() {
      const place = entries[at]!.url.split('#')[1];
      return place ? `#${place}` : '';
    },
  };
  const history = {
    get state() {
      return entries[at]!.state;
    },
    pushState(state: unknown, _title: string, url: string) {
      if (refusing === 'throws') throw new Error('SecurityError');
      if (refusing === 'drops') return;
      entries.splice(at + 1);
      entries.push({ url, state });
      at++;
    },
    replaceState(state: unknown, _title: string, url?: string) {
      if (refusing === 'throws') throw new Error('SecurityError');
      if (refusing === 'drops') return;
      entries[at] = { url: url ?? entries[at]!.url, state };
    },
    back() {
      if (at > 0) at--;
      fire('popstate');
    },
    forward() {
      if (at < entries.length - 1) at++;
      fire('popstate');
    },
  };
  const document = {
    visibilityState: 'visible',
    readyState: 'complete',
    fonts: { status: 'loaded' },
    body: {},
    documentElement: {
      get scrollHeight() {
        return pageEnd === null ? undefined : pageEnd + 800;
      },
    },
    addEventListener(type: string, listener: () => void) {
      (listeners[`document ${type}`] ??= []).push({ listener, capture: false });
    },
    getElementById(id: string) {
      if (id !== 'cards' || listTop === null) return null;
      const top = listTop;
      return { getBoundingClientRect: () => ({ top: top - win.scrollY }) };
    },
  };
  const win = {
    location,
    history,
    document,
    navigator: {
      get languages() {
        return tab.asks ?? ['en'];
      },
    },
    sessionStorage: {
      getItem: (key: string) => tab.storage.get(key) ?? null,
      setItem: (key: string, value: string) => void tab.storage.set(key, value),
    },
    get localStorage() {
      const local = tab.local;
      if (!local) throw new Error('no storage in this browser');
      return { getItem: (key: string) => local.get(key) ?? null, setItem: (key: string, value: string) => void local.set(key, value) };
    },
    scrollY: 0,
    innerHeight: 800,
    scrollTo(_x: number, y: number) {
      win.scrollY = pageEnd === null ? y : Math.min(y, pageEnd);
    },
    matchMedia(query: string) {
      return {
        get matches() {
          return query === '(pointer: coarse)' && coarse;
        },
      };
    },
    ResizeObserver: class {
      private readonly callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
      }
      observe() {
        observers.push(this.callback);
      }
    },
    requestAnimationFrame(callback: () => void) {
      waiting.push(callback);
      return 0;
    },
    addEventListener(type: string, listener: (event: FakeEvent) => void, capture = false) {
      (listeners[type] ??= []).push({ listener, capture });
    },
    setTimeout(callback: () => void) {
      timers.set(nextTimer, callback);
      return nextTimer++;
    },
    clearTimeout(id: number) {
      timers.delete(id);
    },
  };
  return {
    win: win as unknown as Window,
    url: () => entries[at]!.url,
    length: () => entries.length,
    /** Which history entry is the current one, counted from 0. */
    index: () => at,
    /** The visitor scrolls the page. */
    scroll(y: number) {
      win.scrollY = y;
    },
    /** The page shows the list, beginning this far down from its top; null for a page without it. */
    list(top: number | null) {
      listTop = top;
    },
    /**
     * What stands above the list gets taller (or lower, by a negative number). A browser that keeps what
     * is on screen in place moves the page along ('kept'); Safari leaves the page where it is.
     */
    moveList(by: number, browser: 'kept' | 'left' = 'left') {
      listTop = listTop! + by;
      if (browser === 'kept') win.scrollY += by;
    },
    /** What the browser answers to "pointer: coarse" from now on. */
    pointer(answer: 'coarse' | 'fine') {
      coarse = answer === 'coarse';
    },
    /** The browser says that the page was scrolled (a frame after it was). */
    scrolled() {
      fire('scroll');
    },
    /** The browser says that the page changed its height. */
    resized() {
      observers.forEach((callback) => callback());
    },
    /** The page can stand this far down and no further (null: as far as anyone asks). A page that stood further down is cut off there. */
    end(max: number | null) {
      pageEnd = max;
      if (max !== null && win.scrollY > max) win.scrollY = max;
    },
    /** The fonts of the page are on their way, or in. */
    fonts(status: 'loading' | 'loaded') {
      document.fonts.status = status;
    },
    /** The browser draws this many frames. */
    frame(count = 1) {
      for (let i = 0; i < count; i++) {
        const now = waiting;
        waiting = [];
        now.forEach((callback) => callback());
      }
    },
    /** Whether anything still asks for the next frame. */
    busy: () => waiting.length > 0,
    /** The visitor reloads the page: the same tab, a new window at the top of the page. */
    reload() {
      fire('pagehide');
      return fakeWindow(start, { entries, at, storage: tab.storage, local: tab.local, asks: tab.asks });
    },
    /** The visitor follows a link to a place in this page: the browser adds an entry, says so, then moves the page. */
    followFragment(y: number) {
      entries.splice(at + 1);
      entries.push({ url: entries[at]!.url, state: null });
      at++;
      fire('popstate');
      fire('hashchange');
      win.scrollY = y;
    },
    /** The visitor goes on to another page in this tab (another site, say): this one is told that it is left. */
    leavePage() {
      fire('pagehide');
    },
    /** The visitor comes back to the page, and the browser shows it as it was kept in its back/forward cache. */
    comeBack() {
      fire('pageshow', { persisted: true });
    },
    /** The page is shown for the first time: every load says so, too. */
    show() {
      fire('pageshow', { persisted: false });
    },
    /** From now on the browser will not change the address ('throws' or 'drops'), or will again (null). */
    refuse(how: 'throws' | 'drops' | null) {
      refusing = how;
    },
    /** The visitor switches to another tab or app. */
    hide() {
      document.visibilityState = 'hidden';
      fire('document visibilitychange');
    },
    /** The browser drops the hidden tab from memory, and loads it again when the visitor returns. */
    dropAndReturn() {
      return fakeWindow(start, { entries, at, storage: tab.storage, local: tab.local, asks: tab.asks });
    },
    runTimers() {
      const pending = [...timers.values()];
      timers.clear();
      pending.forEach((callback) => callback());
    },
  };
}

test('the store reads the place from the address', () => {
  const fake = fakeWindow('/fixture/card/hammer/?kind=toy');
  const store = createStore(fixtureGame, fake.win);
  assert.deepEqual(store.get().route, { name: 'card', slug: 'hammer' });
  assert.deepEqual(store.get().view.chips, { kind: ['toy'] });
});

test('an address that calls the search text `q` is read as before, and rewritten in its entry before anything else', () => {
  const fake = fakeWindow('/fixture/?from=a%20friend&q=ham&kind=tool');
  const store = createStore(fixtureGame, fake.win);
  assert.equal(store.get().view.q, 'ham');
  assert.deepEqual(store.get().view.chips, { kind: ['tool'] });
  assert.equal(fake.url(), '/fixture/?from=a%20friend&find=ham&kind=tool', 'only the name changes');
  assert.equal(fake.length(), 1, 'no entry is added: Back leaves the site as it did');
  // A card's own address, the same.
  const card = fakeWindow('/fixture/card/hammer/?q=ham');
  assert.equal(createStore(fixtureGame, card.win).get().view.q, 'ham');
  assert.equal(card.url(), '/fixture/card/hammer/?find=ham');
  // An entry of the tab's history that still says `q` (the site moved onto this kit meanwhile) is
  // rewritten when the visitor steps back into it.
  store.go({ name: 'grid' }, EMPTY_VIEW);
  fake.win.history.replaceState(null, '', '/fixture/?q=drum');
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  fake.win.history.back();
  assert.equal(store.get().view.q, 'drum');
  assert.equal(fake.url(), '/fixture/?find=drum');
  assert.equal(fake.length(), 3);
  // An address that says `find` is left as it came, whatever else it holds.
  const now = fakeWindow('/fixture/?find=ham&x=%7E&kind=nothing');
  createStore(fixtureGame, now.win);
  assert.equal(now.url(), '/fixture/?find=ham&x=%7E&kind=nothing');
  // A place in the page that the address names stays in it.
  const place = fakeWindow('/fixture/?q=ham#cards');
  assert.equal(createStore(fixtureGame, place.win).get().view.q, 'ham');
  assert.equal(place.url(), '/fixture/?find=ham#cards');
});

for (const how of ['throws', 'drops'] as const) {
  test(`Back into an entry that still says \`q\` while the browser refuses to change the address: the view is read all the same (${how})`, () => {
    const fake = fakeWindow('/fixture/');
    const store = createStore(fixtureGame, fake.win);
    store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
    // The entry as a kit before 0.5.0 left it: named by the store, the search text under its old name.
    fake.win.history.replaceState(fake.win.history.state, '', '/fixture/?q=drum&kind=toy');
    store.go({ name: 'grid' }, EMPTY_VIEW);
    fake.refuse(how);
    fake.win.history.back();
    assert.equal(store.get().view.q, 'drum');
    assert.deepEqual(store.get().view.chips, { kind: ['toy'] });
    assert.equal(fake.url(), '/fixture/?q=drum&kind=toy', 'the address is as the browser left it');
    // Once the browser allows it again, the next step back into the entry rewrites it.
    fake.refuse(null);
    fake.win.history.forward();
    fake.win.history.back();
    assert.equal(fake.url(), '/fixture/?find=drum&kind=toy');
  });
}

test('a filter change adds a history entry, and Back undoes it', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  let calls = 0;
  store.subscribe(() => calls++);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  assert.equal(fake.url(), '/fixture/?kind=toy');
  assert.equal(fake.length(), 2);
  assert.equal(calls, 1);
  fake.win.history.back();
  assert.equal(fake.url(), '/fixture/');
  assert.deepEqual(store.get().view, EMPTY_VIEW);
  assert.equal(calls, 2);
});

test('typing shows at once, rewrites the address after a pause and adds no entries', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  for (const q of ['h', 'ha', 'ham']) store.type({ ...EMPTY_VIEW, q });
  assert.equal(store.get().view.q, 'ham');
  assert.equal(fake.url(), '/fixture/', 'the address waits');
  fake.runTimers();
  assert.equal(fake.url(), '/fixture/?find=ham');
  assert.equal(fake.length(), 1);
});

test('a pending word is written before the next history entry', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  store.type({ ...EMPTY_VIEW, q: 'ham' });
  store.openCard('hammer');
  assert.equal(fake.url(), '/fixture/card/hammer/?find=ham');
  fake.win.history.back();
  assert.equal(fake.url(), '/fixture/?find=ham', 'Back returns to the search, not to an empty box');
  assert.equal(store.get().view.q, 'ham');
});

test('closing a card the app opened goes Back; closing a card visited directly goes to the grid', () => {
  const opened = fakeWindow('/fixture/?rare=1');
  const store = createStore(fixtureGame, opened.win);
  store.openCard('rubber-ball');
  assert.equal(opened.length(), 2);
  assert.equal(opened.index(), 1);
  store.closeCard();
  assert.equal(opened.url(), '/fixture/?rare=1');
  assert.deepEqual(store.get().route, { name: 'grid' });
  // Really Back, not a rewrite of the card's entry: one more Back must leave the grid, not show it again.
  assert.equal(opened.index(), 0, 'the grid entry is the current one again');
  assert.equal(opened.length(), 2, 'the card stays ahead, for Forward');

  const direct = fakeWindow('/fixture/card/rubber-ball/?rare=1');
  const second = createStore(fixtureGame, direct.win);
  second.closeCard();
  assert.equal(direct.url(), '/fixture/?rare=1');
  assert.equal(direct.length(), 1, 'no entry was added');
  assert.deepEqual(second.get().route, { name: 'grid' });
});

test('stepping between cards rewrites the entry, so one Back still closes', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  store.openCard('hammer');
  store.go({ name: 'card', slug: 'drum' }, EMPTY_VIEW, 'replace');
  assert.equal(fake.url(), '/fixture/card/drum/');
  assert.equal(fake.length(), 2);
  store.closeCard();
  assert.equal(fake.url(), '/fixture/');
});

test('the store says when the address may have changed: at the start, after each of its writes, after Back and Forward', () => {
  // An entry the store has named before (a reload): nothing is written at the start.
  const fake = fakeWindow('/fixture/?find=ham', { entries: [{ url: '/fixture/?find=ham', state: { kitEntry: 'e1' } }], at: 0, storage: new Map() });
  const seen: string[] = [];
  /** The addresses the listener was called at since the last look, each once. */
  const heard = () => [...new Set(seen.splice(0))];
  const store = createStore(fixtureGame, fake.win, undefined, undefined, () => seen.push(fake.url()));
  assert.deepEqual(heard(), ['/fixture/?find=ham'], 'the address the visitor arrived at');
  // Typing: the address waits, and the listener hears of it when it is written.
  store.type({ ...EMPTY_VIEW, q: '' });
  assert.deepEqual(heard(), []);
  fake.runTimers();
  assert.deepEqual(heard(), ['/fixture/']);
  // A new entry, a card inside it, the next card in its place, Back, Forward.
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  assert.deepEqual(heard(), ['/fixture/?kind=toy']);
  store.openCard('hammer');
  assert.deepEqual(heard(), ['/fixture/card/hammer/?kind=toy']);
  store.go({ name: 'card', slug: 'drum' }, EMPTY_VIEW, 'replace');
  assert.deepEqual(heard(), ['/fixture/card/drum/']);
  fake.win.history.back();
  assert.deepEqual(heard(), ['/fixture/?kind=toy']);
  fake.win.history.back();
  assert.deepEqual(heard(), ['/fixture/']);
  fake.win.history.forward();
  assert.deepEqual(heard(), ['/fixture/?kind=toy']);

  // An address that still says `q`: heard of once it says `find`.
  const old = fakeWindow('/fixture/?q=ham', { entries: [{ url: '/fixture/?q=ham', state: { kitEntry: 'e1' } }], at: 0, storage: new Map() });
  const then: string[] = [];
  createStore(fixtureGame, old.win, undefined, undefined, () => then.push(old.url()));
  assert.equal(then.at(-1), '/fixture/?find=ham');
  // A store that is given no listener is as it was.
  createStore(fixtureGame, fakeWindow('/fixture/?find=ham').win).go({ name: 'grid' }, EMPTY_VIEW);
});

test('Back to the same question keeps the same view: nothing is worked out again', () => {
  const fake = fakeWindow('/fixture/?kind=toy');
  const store = createStore(fixtureGame, fake.win);
  const view = store.get().view;
  store.openCard('rubber-ball');
  fake.win.history.back();
  assert.equal(store.get().view, view, 'the very same object');
  assert.equal(store.cameBy(), 'history');

  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['tool'] } });
  assert.equal(store.cameBy(), 'here');
  fake.win.history.back();
  assert.notEqual(store.get().view, view);
  assert.deepEqual(store.get().view.chips, { kind: ['toy'] });
});

test('Back and Forward return to where the page was scrolled to in that entry', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  assert.equal(store.settle(), false, 'nothing to return to on arrival');
  fake.scroll(2400);
  store.go({ name: 'credits' }, EMPTY_VIEW);
  fake.scroll(0); // a new page starts at its top
  fake.scroll(150);

  fake.win.history.back();
  assert.equal(fake.win.scrollY, 150, 'the page is not moved before it shows the old place');
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 2400);
  assert.equal(store.settle(), false, 'only once');

  fake.win.history.forward();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 150);
});

test('the browser is told to leave the place on the page to the store', () => {
  const fake = fakeWindow('/fixture/');
  createStore(fixtureGame, fake.win);
  assert.equal(fake.win.history.scrollRestoration, 'manual');
});

test('Back twice in a row: the entry passed over keeps its place', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  fake.scroll(700);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  fake.scroll(300);
  store.go({ name: 'credits' }, EMPTY_VIEW);
  fake.scroll(90);

  fake.win.history.back();
  fake.win.history.back(); // before the page could settle at 300
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 700);
  fake.win.history.forward();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 300, 'not the 90 the page stood at while it was passed over');
});

test('a reload returns to the place on the page, and Back from there still finds the older ones', () => {
  const first = fakeWindow('/fixture/');
  const before = createStore(fixtureGame, first.win);
  first.scroll(1200);
  before.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  first.scroll(480);

  const second = first.reload();
  assert.equal(second.win.scrollY, 0, 'a new window starts at the top');
  const after = createStore(fixtureGame, second.win);
  assert.equal(after.cameBy(), 'history', 'so the page does not start at its top');
  assert.equal(after.settle(), true);
  assert.equal(second.win.scrollY, 480);

  second.win.history.back();
  assert.equal(after.settle(), true);
  assert.equal(second.win.scrollY, 1200);

  // An entry made after the reload does not take the name of one made before it.
  after.go({ name: 'credits' }, EMPTY_VIEW);
  assert.equal(after.settle(), false);
});

test('an entry made by a link to a place in the page keeps its place like any other', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  fake.scroll(10);
  fake.followFragment(260);
  assert.equal(store.settle(), false, 'the browser has moved the page, the store does not');
  fake.scroll(900);
  store.go({ name: 'credits' }, EMPTY_VIEW);
  fake.scroll(0);

  fake.win.history.back();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 900);
  fake.win.history.back();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 10);

  // The link once more, from the entry before it: a new entry, which has no place to return to yet.
  fake.followFragment(260);
  assert.equal(store.settle(), false, 'not the place of the entry the link made the first time');
  assert.equal(fake.win.scrollY, 260);
});

test('a tab dropped from memory while out of sight comes back at its place', () => {
  const first = fakeWindow('/fixture/');
  createStore(fixtureGame, first.win);
  first.scroll(830);
  first.hide();
  const second = first.dropAndReturn(); // no pagehide: the page was never told
  const store = createStore(fixtureGame, second.win);
  assert.equal(store.settle(), true);
  assert.equal(second.win.scrollY, 830);
});

test('only the last fifty entries keep their place over a reload, the one in use among them', () => {
  const first = fakeWindow('/fixture/');
  const before = createStore(fixtureGame, first.win);
  first.scroll(321);
  for (let i = 0; i < 60; i++) before.go({ name: i % 2 ? 'grid' : 'credits' }, EMPTY_VIEW);
  for (let i = 0; i < 60; i++) first.win.history.back();
  assert.equal(before.settle(), true);
  const second = first.reload();
  const after = createStore(fixtureGame, second.win);
  assert.equal(after.settle(), true, 'the oldest entry is the one in use');
  assert.equal(second.win.scrollY, 321);
  assert.equal(JSON.parse(second.win.sessionStorage.getItem('kit:/fixture/:scroll')!).length, 50);
});

test('two sites on one host, visited in one tab, each keep their own places', () => {
  // GitHub Pages serves every site of an account from one host, and a tab's session storage belongs to the host.
  const otherGame = { ...fixtureGame, site: { ...fixtureGame.site, basePath: '/another/' } };
  const tab = new Map<string, string>();
  const here = fakeWindow('/fixture/', { entries: [{ url: '/fixture/', state: null }], at: 0, storage: tab });
  createStore(fixtureGame, here.win);
  here.scroll(500);
  here.leavePage(); // a link to the other site; this page waits in the browser's back/forward cache

  const other = fakeWindow('/another/', { entries: [{ url: '/another/', state: null }], at: 0, storage: tab });
  createStore(otherGame, other.win);
  other.scroll(300);
  other.leavePage(); // Back

  here.scroll(700); // the first site again, as it was left: it knows nothing of the other's places
  here.leavePage(); // Forward

  const otherAgain = other.dropAndReturn(); // the other site again, loaded anew: it was not told once more
  const store = createStore(otherGame, otherAgain.win);
  assert.equal(store.settle(), true, 'the first site did not write over the place of the other');
  assert.equal(otherAgain.win.scrollY, 300);
  assert.deepEqual([...tab.keys()].sort(), ['kit:/another/:scroll', 'kit:/fixture/:scroll']);
});

test('without session storage the store works, and a reload starts at the top', () => {
  const fake = fakeWindow('/fixture/');
  Object.defineProperty(fake.win, 'sessionStorage', {
    get() {
      throw new Error('storage is off');
    },
  });
  const store = createStore(fixtureGame, fake.win);
  fake.scroll(500);
  store.go({ name: 'credits' }, EMPTY_VIEW);
  fake.win.history.back();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 500);
  fake.scroll(650);
  const again = createStore(fixtureGame, fake.reload().win);
  assert.equal(again.cameBy(), 'here');
  assert.equal(again.settle(), false, 'nothing could be kept');
});

test('an open card keeps the scroll position of the list under it', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  fake.scroll(900);
  store.openCard('hammer');
  store.closeCard();
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 900);
  fake.win.history.forward();
  assert.deepEqual(store.get().route, { name: 'card', slug: 'hammer' });
  assert.equal(store.settle(), true);
  assert.equal(fake.win.scrollY, 900);
});

/** A visit that was left 2000 px into a list that began 400 px down the page, loaded again. */
function reloadedInTheList() {
  const first = fakeWindow('/fixture/');
  first.list(400);
  createStore(fixtureGame, first.win);
  first.scroll(2400);
  return first.reload();
}

test('a place in the list is kept as a distance into the list, wherever the list begins on return', () => {
  const again = reloadedInTheList();
  again.list(460); // more stands above the list this time: a stand-in font wraps the header onto one more line
  const store = createStore(fixtureGame, again.win);
  assert.equal(store.settle(), true);
  assert.equal(again.win.scrollY, 2460, 'the same cards, 60 px further down the page');
  assert.deepEqual(JSON.parse(again.win.sessionStorage.getItem('kit:/fixture/:scroll')!)[0].slice(1), [2400, 2000]);
});

test('a place above the list, or on a page without one, is kept as a distance from the top of the page', () => {
  const first = fakeWindow('/fixture/');
  first.list(400);
  createStore(fixtureGame, first.win);
  first.scroll(150);
  const second = first.reload();
  second.list(460);
  const store = createStore(fixtureGame, second.win);
  assert.equal(store.settle(), true);
  assert.equal(second.win.scrollY, 150);
  // Kept as kit 0.2 kept every place: an entry and one number. Such a list is still read.
  assert.equal(JSON.parse(second.win.sessionStorage.getItem('kit:/fixture/:scroll')!)[0].length, 2);

  // The list is not in the page when the place is asked for (the credits page stands there): as it was.
  const third = reloadedInTheList();
  const other = createStore(fixtureGame, third.win);
  assert.equal(other.settle(), true);
  assert.equal(third.win.scrollY, 2400);
});

test('after a return the page stays with the list while what stands above it still changes', () => {
  const again = reloadedInTheList();
  again.list(400);
  const store = createStore(fixtureGame, again.win);
  store.settle();
  assert.equal(again.win.scrollY, 2400);

  // The site puts a note above the list after the first draw. Safari leaves the page where it is:
  again.moveList(71);
  again.frame();
  assert.equal(again.win.scrollY, 2471, 'the store moves the page with the list');
  // A browser that keeps what is on screen in place has moved it already, and nothing is added to that.
  again.moveList(-30, 'kept');
  again.frame();
  assert.equal(again.win.scrollY, 2441);

  // While a font is on its way the list is watched, however long that takes.
  again.fonts('loading');
  again.frame(200);
  again.moveList(-26);
  again.frame();
  assert.equal(again.win.scrollY, 2415, 'the header lost a line when the font came');
  again.fonts('loaded');
  again.frame(30);
  assert.equal(again.busy(), false, 'the fonts are in and nothing has moved for a while: the watch is over');
  again.moveList(50);
  again.frame();
  assert.equal(again.win.scrollY, 2415, 'what changes later is left to the browser');
});

test('a part that grows a frame after the fonts are in is still followed, however long the page was quiet before', () => {
  const again = reloadedInTheList();
  again.list(400);
  again.fonts('loading');
  const store = createStore(fixtureGame, again.win);
  store.settle();
  assert.equal(again.win.scrollY, 2400);
  // The fonts are slow, and nothing moves while they are on their way.
  again.frame(90);
  // They arrive and move nothing themselves. A part of the site that waited for them shows the rest
  // of itself a frame later, and a frame after that a line more.
  again.fonts('loaded');
  again.frame();
  again.moveList(76);
  again.frame();
  assert.equal(again.win.scrollY, 2476, 'the page goes with the list');
  again.frame(5);
  again.moveList(20);
  again.frame();
  assert.equal(again.win.scrollY, 2496);
  // From the last move on, the quiet is counted anew.
  again.frame(11);
  assert.equal(again.busy(), true);
  again.frame();
  assert.equal(again.busy(), false, 'twelve quiet frames with the fonts in: the watch is over');
});

test('the watch over the list gives up after ten seconds of frames, fonts or no fonts', () => {
  const again = reloadedInTheList();
  again.list(400);
  again.fonts('loading');
  createStore(fixtureGame, again.win).settle();
  again.frame(599);
  assert.equal(again.busy(), true);
  again.frame();
  assert.equal(again.busy(), false);
});

test('the place is the visitor\'s again as soon as they scroll, or go on', () => {
  const scrolled = reloadedInTheList();
  scrolled.list(400);
  createStore(fixtureGame, scrolled.win).settle();
  scrolled.frame();
  scrolled.scroll(3000);
  scrolled.moveList(71); // in the same frame, even
  scrolled.frame();
  assert.equal(scrolled.win.scrollY, 3000);
  assert.equal(scrolled.busy(), false);

  const gone = reloadedInTheList();
  gone.list(400);
  const store = createStore(fixtureGame, gone.win);
  store.settle();
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  gone.scroll(0); // the new answer starts at its top
  gone.moveList(71);
  gone.frame();
  assert.equal(gone.win.scrollY, 0);
  assert.equal(gone.busy(), false);

  // Back within the watch: the place noted for the entry left is where the page stood, and the watch starts anew.
  const back = reloadedInTheList();
  back.list(400);
  const third = createStore(fixtureGame, back.win);
  third.settle();
  third.openCard('hammer');
  third.closeCard();
  assert.equal(third.settle(), true);
  back.moveList(10);
  back.frame();
  assert.equal(back.win.scrollY, 2410);
});

test('a place above the list stays a distance from the top of the page while things go in above it', () => {
  const left = () => {
    const first = fakeWindow('/fixture/');
    first.list(400);
    createStore(fixtureGame, first.win);
    first.scroll(100);
    const again = first.reload();
    again.list(329); // the site's note is not in the page yet
    return again;
  };
  // A browser that keeps what is on screen in place moves the page along with the note that goes in
  // above it. The place was 100 px from the top, and is again.
  const kept = left();
  const store = createStore(fixtureGame, kept.win);
  assert.equal(store.settle(), true);
  assert.equal(kept.win.scrollY, 100);
  kept.moveList(71, 'kept');
  assert.equal(kept.win.scrollY, 171);
  kept.frame();
  assert.equal(kept.win.scrollY, 100, 'the page is put back');
  // Something that goes in below where the page stands moves the list and not the page: nothing to do.
  kept.moveList(20);
  kept.frame();
  assert.equal(kept.win.scrollY, 100);
  // The watch ends as the one over a place in the list does: after twelve quiet frames with the fonts in,
  kept.frame(11);
  assert.equal(kept.busy(), true);
  kept.frame();
  assert.equal(kept.busy(), false);
  kept.moveList(50, 'kept');
  kept.frame();
  assert.equal(kept.win.scrollY, 150, 'and what changes later is left to the browser');

  // A browser that leaves the page where it is: the page never moved.
  const safari = left();
  createStore(fixtureGame, safari.win).settle();
  safari.moveList(71);
  safari.frame();
  assert.equal(safari.win.scrollY, 100);
  // The visitor scrolls: the place is theirs, also when the list moves in the same frame.
  safari.scroll(300);
  safari.moveList(-10, 'kept');
  safari.frame();
  assert.equal(safari.win.scrollY, 290);
  assert.equal(safari.busy(), false);
});

test('a place at the foot of the page is found again when the page was shorter than it for a moment', () => {
  // The page is put at its place while the list is still drawn for one column, taller than it will be.
  // Then the grid finds its columns and the page ends 71 px above the place: the browser cuts it off
  // there. What the site sets under the list comes right after, and the page is as long as it was.
  const again = reloadedInTheList();
  again.list(400);
  const store = createStore(fixtureGame, again.win);
  assert.equal(store.settle(), true);
  assert.equal(again.win.scrollY, 2400);
  again.end(2329);
  assert.equal(again.win.scrollY, 2329);
  again.end(2400);
  again.frame();
  assert.equal(again.win.scrollY, 2400, 'at the first look the page is put back: nobody scrolls within a frame of a reload');

  // Later in the watch the same, seen while the page is still short: it stands at its end, cut off,
  again.frame(3);
  again.end(2329);
  again.frame(2);
  assert.equal(again.win.scrollY, 2329);
  assert.equal(again.busy(), true, 'which is not the visitor scrolling');
  // and goes back to its place once the page is long enough,
  again.end(2400);
  again.frame();
  assert.equal(again.win.scrollY, 2400);
  // with the list followed all the while (what moves the list down makes the page as much longer).
  again.end(2430);
  again.moveList(30);
  again.frame();
  assert.equal(again.win.scrollY, 2430);

  // A page that stays too short ends the watch like any other quiet page, where it stands.
  again.end(2100);
  again.frame(13);
  assert.equal(again.win.scrollY, 2100);
  assert.equal(again.busy(), false);

  // What the site sets above the list may come in the same frame as all that. A browser that keeps
  // what is on screen in place then moves the page along from where it was cut off: it stands neither
  // where it was put, nor there plus what the list moved by, and still short of where the place now is.
  const both = reloadedInTheList();
  both.list(400);
  createStore(fixtureGame, both.win).settle();
  both.end(2329);
  both.moveList(77, 'kept');
  both.end(2477);
  assert.equal(both.win.scrollY, 2406);
  both.frame();
  assert.equal(both.win.scrollY, 2477, 'at the first look');
  assert.equal(both.busy(), true);
  // The same later in the watch, seen while the page is still short: at its end, cut off and moved along.
  both.frame(3);
  both.end(2406);
  both.moveList(77, 'kept');
  both.end(2483);
  both.frame();
  assert.equal(both.win.scrollY, 2483);
  assert.equal(both.busy(), true, 'which is not the visitor scrolling either');
  both.end(2554);
  both.frame();
  assert.equal(both.win.scrollY, 2554, 'and the page goes to its place when it is long enough');

  // After the first look, a page that stands above its place and not at its end was scrolled there.
  const scrolled = reloadedInTheList();
  scrolled.list(400);
  createStore(fixtureGame, scrolled.win).settle();
  scrolled.end(5000);
  scrolled.frame();
  scrolled.scroll(2329);
  scrolled.frame();
  assert.equal(scrolled.win.scrollY, 2329);
  assert.equal(scrolled.busy(), false);
});

test('the place is noted as the visitor saw it, also when the list begins elsewhere at the moment the page is left', () => {
  const into = (fake: ReturnType<typeof fakeWindow>) => (JSON.parse(fake.win.sessionStorage.getItem('kit:/fixture/:scroll')!) as number[][])[0]!.slice(1);
  // The phone of the browser tests: as the page is left it stops answering "pointer: coarse", the
  // chips above the list are lower without it, and the list begins 176 px further up. A browser that
  // leaves the page where it is: the page did not move, and the list is where it was last seen.
  const first = fakeWindow('/fixture/');
  first.pointer('coarse');
  first.list(1601);
  createStore(fixtureGame, first.win);
  first.scroll(4001);
  first.scrolled();
  first.pointer('fine');
  first.moveList(-176);
  first.leavePage();
  assert.deepEqual(into(first), [4001, 2400]);
  // A browser that keeps what is on screen in place has moved the page with the list: as read now.
  const kept = fakeWindow('/fixture/');
  kept.pointer('coarse');
  kept.list(1601);
  createStore(fixtureGame, kept.win);
  kept.scroll(4001);
  kept.scrolled();
  kept.pointer('fine');
  kept.moveList(-176, 'kept');
  kept.leavePage();
  assert.deepEqual(into(kept), [3825, 2400]);

  // The browser may tell of the page's new height before it tells that the page is left, once or more
  // often: the place is still the one from before the pointer's answer changed.
  for (const looks of [1, 2, 3]) {
    const told = fakeWindow('/fixture/');
    told.pointer('coarse');
    told.list(1601);
    createStore(fixtureGame, told.win);
    told.scroll(4001);
    told.scrolled();
    told.pointer('fine');
    told.moveList(-176);
    for (let i = 0; i < looks; i++) told.resized();
    told.leavePage();
    assert.deepEqual(into(told), [4001, 2400], `${looks} looks after the pointer's answer changed`);
  }
  // And where the browser keeps what is on screen in place and says so: as read now.
  const keptTold = fakeWindow('/fixture/');
  keptTold.pointer('coarse');
  keptTold.list(1601);
  createStore(fixtureGame, keptTold.win);
  keptTold.scroll(4001);
  keptTold.scrolled();
  keptTold.pointer('fine');
  keptTold.moveList(-176, 'kept');
  keptTold.resized();
  keptTold.scrolled();
  keptTold.leavePage();
  assert.deepEqual(into(keptTold), [3825, 2400]);
  // A visitor whose pointer really changed, and who scrolled after that (away, and back to the same
  // place), chose the place with the page as it is now.
  const changed = fakeWindow('/fixture/');
  changed.pointer('coarse');
  changed.list(1601);
  createStore(fixtureGame, changed.win);
  changed.scroll(4001);
  changed.scrolled();
  changed.pointer('fine');
  changed.moveList(-176);
  changed.resized();
  changed.scroll(4100);
  changed.scrolled();
  changed.scroll(4001);
  changed.scrolled();
  changed.leavePage();
  assert.deepEqual(into(changed), [4001, 2576]);
  // So did one who looked at a page without the list in between (the credits) and came back to it.
  const away = fakeWindow('/fixture/');
  away.pointer('coarse');
  away.list(1601);
  createStore(fixtureGame, away.win);
  away.scroll(4001);
  away.scrolled();
  away.pointer('fine');
  away.moveList(-176);
  away.resized();
  away.list(null);
  away.resized();
  away.list(1725);
  away.resized();
  away.leavePage();
  assert.deepEqual(into(away), [4001, 2276]);
  // An answer that is taken back is no change: the last look counts, as ever.
  const back = fakeWindow('/fixture/');
  back.pointer('coarse');
  back.list(1601);
  createStore(fixtureGame, back.win);
  back.scroll(4001);
  back.scrolled();
  back.pointer('fine');
  back.moveList(-176);
  back.resized();
  back.pointer('coarse');
  back.moveList(176);
  back.resized();
  back.moveList(300);
  back.resized();
  back.leavePage();
  assert.deepEqual(into(back), [4001, 2100]);
  // After an answer that was taken back, the next change counts from the look before it, not from the
  // look before the first one.
  const thrice = fakeWindow('/fixture/');
  thrice.pointer('coarse');
  thrice.list(1601);
  createStore(fixtureGame, thrice.win);
  thrice.scroll(4001);
  thrice.scrolled();
  thrice.pointer('fine');
  thrice.moveList(-176);
  thrice.resized();
  thrice.pointer('coarse');
  thrice.moveList(176);
  thrice.resized();
  thrice.moveList(300);
  thrice.resized();
  thrice.pointer('fine');
  thrice.moveList(-176);
  thrice.resized();
  thrice.leavePage();
  assert.deepEqual(into(thrice), [4001, 2100]);

  // A browser whose answer about the pointer never changes notes the list as it is when the page is
  // left, as it always did: whatever moved the list since the last look, the visitor has seen it.
  const plain = fakeWindow('/fixture/');
  plain.list(1601);
  createStore(fixtureGame, plain.win);
  plain.scroll(4001);
  plain.scrolled();
  plain.moveList(-176);
  plain.leavePage();
  assert.deepEqual(into(plain), [4001, 2576]);

  // What moved the list while the page was whole counts: the visitor opened the filters above the
  // list and saw other cards from then on. The page changed its height, and was looked at again.
  const opened = fakeWindow('/fixture/');
  opened.list(400);
  createStore(fixtureGame, opened.win);
  opened.scroll(2400);
  opened.scrolled();
  opened.moveList(300);
  opened.resized();
  opened.leavePage();
  assert.deepEqual(into(opened), [2400, 1700]);
  // A scroll the browser has not told of yet (it tells a frame late) is read at the moment the page is left.
  const late = fakeWindow('/fixture/');
  late.list(400);
  createStore(fixtureGame, late.win);
  late.scroll(2400);
  late.scrolled();
  late.scroll(3000);
  late.moveList(-50);
  late.leavePage();
  assert.deepEqual(into(late), [3000, 2650]);
  // Only as the page is left: Back within the page reads the page as it is.
  const within = fakeWindow('/fixture/');
  within.pointer('coarse');
  within.list(400);
  const store = createStore(fixtureGame, within.win);
  within.scroll(2400);
  within.scrolled();
  within.pointer('fine');
  within.moveList(100);
  store.openCard('hammer');
  within.leavePage();
  assert.deepEqual(JSON.parse(within.win.sessionStorage.getItem('kit:/fixture/:scroll')!)[0].slice(1), [2400, 1900]);
});

test('a range in the address is cut to what the cards hold', () => {
  const bounds = { size: [1, 9] as const };
  const read = (query: string) => createStore(fixtureGame, fakeWindow(`/fixture/${query}`).win, bounds).get().view.ranges;
  assert.deepEqual(read('?size=2..400'), { size: [2, 9] });
  assert.deepEqual(read('?size=0..999'), {}, 'nothing left to narrow: the filter is off');
});

// ---- sections

const sections = sectionFacts(sectionedGame, fixtureCards);
const slugs: Record<string, string> = { hammer: 'tool', drum: 'toy', 'creme-brulee': 'treat' };
/** A store of the game with sections, as main.tsx makes it. */
const sectioned = (win: Window, game: AnyGame = sectionedGame) => createStore(game, win, (section) => sections[section], (slug) => slugs[slug]);
/** A visitor's tab at an address, in a browser that already keeps `local` for the host. */
const arrive = (url: string, local = new Map<string, string>()) => fakeWindow(url, { entries: [{ url, state: null }], at: 0, storage: new Map(), local });
const remembering: AnyGame = { ...sectionedGame, sections: { ...sectionedGame.sections!, remember: true } };

test('the plain address is the default section; an address that names one is in it; a card opens in its own', () => {
  assert.equal(sectioned(arrive('/fixture/').win).get().view.section, 'toy');
  assert.equal(sectioned(arrive('/fixture/?shelf=tool&tag=loud').win).get().view.section, 'tool');
  assert.deepEqual(sectioned(arrive('/fixture/?shelf=tool&tag=loud,red&rare=1').win).get().view.chips, { tag: ['loud'] }, 'read as the tools have it');
  assert.equal(sectioned(arrive('/fixture/card/hammer/').win).get().view.section, 'tool');
  // Closing a card that was opened by its address leads to the list it is in.
  const fake = arrive('/fixture/card/creme-brulee/');
  const store = sectioned(fake.win);
  store.closeCard();
  assert.equal(fake.url(), '/fixture/?shelf=treat');
  // Back and Forward read each entry in its own section.
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, section: 'tool' });
  assert.equal(fake.url(), '/fixture/?shelf=tool');
  fake.win.history.back();
  assert.equal(store.get().view.section, 'treat');
});

test('a game that does not ask for it remembers no section', () => {
  const local = new Map<string, string>();
  rememberSection(sectionedGame, 'tool', arrive('/fixture/', local).win);
  assert.equal(local.size, 0);
  local.set('kit:/fixture/:section', 'tool');
  const fake = arrive('/fixture/', local);
  assert.equal(sectioned(fake.win).get().view.section, 'toy');
  assert.equal(fake.url(), '/fixture/');
});

test("a remembered section: the next arrival at the site's own address starts there, and the address says so", () => {
  const local = new Map<string, string>();
  rememberSection(remembering, 'tool', arrive('/fixture/', local).win);
  assert.deepEqual([...local], [['kit:/fixture/:section', 'tool']], 'kept for this site alone, under its base path');

  const fake = arrive('/fixture/', local);
  const store = sectioned(fake.win, remembering);
  assert.equal(store.get().view.section, 'tool');
  assert.equal(fake.url(), '/fixture/?shelf=tool');
  assert.equal(fake.length(), 1, 'the entry is rewritten, none is added: Back leaves the site');
  // What the kit does not read from an address (a mark of where the visitor came from) asks nothing.
  const marked = arrive('/fixture/?from=newsletter', local);
  assert.equal(sectioned(marked.win, remembering).get().view.section, 'tool');
  assert.equal(marked.url(), '/fixture/?shelf=tool');
  // With nothing remembered the door leads to the default section, and says so as well.
  const first = arrive('/fixture/');
  assert.equal(sectioned(first.win, remembering).get().view.section, 'toy');
  assert.equal(first.url(), '/fixture/?shelf=toy');
  assert.equal(first.length(), 1);

  // What the address names is the visitor's word, and so is a card's own address.
  assert.equal(sectioned(arrive('/fixture/?shelf=treat', local).win, remembering).get().view.section, 'treat');
  const card = arrive('/fixture/card/drum/', local);
  assert.equal(sectioned(card.win, remembering).get().view.section, 'toy');
  assert.equal(card.url(), '/fixture/card/drum/');
  // Another site on the same host has its own.
  const other: AnyGame = { ...remembering, site: { ...remembering.site, basePath: '/another/' } };
  assert.equal(sectioned(arrive('/another/', local).win, other).get().view.section, 'toy');
});

test('a remembered section does not move an entry the visitor has been in: a reload and Back show what the address says', () => {
  const local = new Map<string, string>();
  const fake = arrive('/fixture/', local);
  const store = sectioned(fake.win, remembering);
  assert.equal(store.get().view.section, 'toy');
  // The visitor looks at the tools (the switch remembers it), then goes Back to the plain address.
  rememberSection(remembering, 'tool', fake.win);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, section: 'tool' });
  fake.win.history.back();
  assert.equal(store.get().view.section, 'toy');
  assert.equal(fake.url(), '/fixture/?shelf=toy');
  const again = fake.reload();
  assert.equal(sectioned(again.win, remembering).get().view.section, 'toy', 'a reload of the default section stays in it');
  assert.equal(again.url(), '/fixture/?shelf=toy');
  // The default section, chosen again, is remembered like any other.
  rememberSection(remembering, 'toy', fake.win);
  assert.equal(sectioned(arrive('/fixture/', local).win, remembering).get().view.section, 'toy');
});

test('an entry from before the site remembered sections is no new arrival: a reload there shows the list it showed', () => {
  const local = new Map<string, string>();
  // A tab open on the plain address while the site did not remember: the store of then gave the entry its name.
  const fake = arrive('/fixture/', local);
  const then = sectioned(fake.win);
  assert.equal(then.get().view.section, 'toy');
  assert.equal(fake.url(), '/fixture/');
  assert.ok((fake.win.history.state as { kitEntry?: string }).kitEntry, 'the entry has its name');
  // The site remembers now, and this visitor's last choice somewhere else was the tools.
  rememberSection(remembering, 'tool', fake.win);
  const again = fake.reload();
  assert.equal(sectioned(again.win, remembering).get().view.section, 'toy', 'the entry showed the default section, and its place in the list is that list\'s');
  assert.equal(again.url(), '/fixture/', 'and its address is left as it is');
  assert.equal(again.length(), 1);
  // The same address in a new tab is an arrival, and leads to the section chosen last.
  const tab = arrive('/fixture/', local);
  assert.equal(sectioned(tab.win, remembering).get().view.section, 'tool');
  assert.equal(tab.url(), '/fixture/?shelf=tool');
});

test('with another section remembered, the default section\'s own address leads to the default section, and a link with search words keeps its list', () => {
  const local = new Map<string, string>();
  rememberSection(remembering, 'tool', arrive('/fixture/', local).win);
  // The link of the default section in the row of sections, opened in a new tab.
  const tab = arrive(placeHref(remembering, { name: 'grid' }, { ...EMPTY_VIEW, section: 'toy' }), local);
  assert.equal(sectioned(tab.win, remembering).get().view.section, 'toy');
  assert.equal(tab.url(), '/fixture/?shelf=toy');
  // A link someone sent from the default section: the words, the filter and the list they had.
  const sent = placeHref(remembering, { name: 'grid' }, { ...EMPTY_VIEW, section: 'toy', q: 'ball', toggles: { rare: true } });
  const link = arrive(sent, local);
  const store = sectioned(link.win, remembering);
  assert.equal(store.get().view.section, 'toy');
  assert.deepEqual(store.get().view.toggles, { rare: true }, 'a filter the remembered section does not have is kept');
  assert.equal(link.url(), sent);
  // A link from before the site remembered (or had sections) names none. What it asks was asked of
  // the default list: words, a filter or an order, each keeps it there, and the address says so.
  for (const [old, now] of [
    ['/fixture/?find=ball&rare=1', '/fixture/?shelf=toy&find=ball&rare=1'],
    ['/fixture/?q=ball&rare=1', '/fixture/?shelf=toy&find=ball&rare=1'],
    ['/fixture/?tag=red', '/fixture/?shelf=toy&tag=red'],
    ['/fixture/?sort=size', '/fixture/?shelf=toy&sort=size'],
  ] as const) {
    const before = arrive(old, local);
    const read = sectioned(before.win, remembering).get().view;
    assert.equal(read.section, 'toy', old);
    assert.equal(before.url(), now);
    assert.equal(before.length(), 1);
  }
  // What the visitor does there stays in the address with its section: every list has an address of its own.
  store.go({ name: 'grid' }, { ...store.get().view, q: '' });
  assert.equal(link.url(), '/fixture/?shelf=toy&rare=1');
  // A link inside the app to the site's own address (its name in the header, the way back from the
  // credits) names no section: it leads where that address leads from outside.
  store.go({ name: 'credits' }, EMPTY_VIEW);
  store.go({ name: 'grid' }, EMPTY_VIEW);
  assert.equal(store.get().view.section, 'tool');
  assert.equal(link.url(), '/fixture/?shelf=tool');
  // A part of the site that asks something and names no section asks the default list, as in every game.
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, q: 'ball' });
  assert.equal(store.get().view.section, 'toy');
  assert.equal(link.url(), '/fixture/?shelf=toy&find=ball');
  rememberSection(remembering, 'toy', link.win);
  store.go({ name: 'grid' }, EMPTY_VIEW);
  assert.equal(store.get().view.section, 'toy');
  assert.equal(link.url(), '/fixture/?shelf=toy');
  // A game that does not remember: the plain address is the default section, inside the app as outside.
  const plain = arrive('/fixture/?shelf=tool', local);
  const other = sectioned(plain.win);
  other.go({ name: 'grid' }, EMPTY_VIEW);
  assert.equal(other.get().view.section ?? 'toy', 'toy');
  assert.equal(plain.url(), '/fixture/');
});

test('a remembered section that is no more, or a browser without storage: the default section, and nothing breaks', () => {
  const local = new Map([['kit:/fixture/:section', 'book']]);
  const fake = arrive('/fixture/', local);
  assert.equal(sectioned(fake.win, remembering).get().view.section, 'toy');
  assert.equal(fake.url(), '/fixture/?shelf=toy');
  const bare = fakeWindow('/fixture/');
  assert.doesNotThrow(() => rememberSection(remembering, 'tool', bare.win));
  assert.equal(sectioned(bare.win, remembering).get().view.section, 'toy');
});

test('Google Analytics: off without a config, never before a yes, never against the privacy signal', () => {
  const analytics = { provider: 'ga4', id: 'G-TEST123' } as const;
  assert.equal(consentState(null, 'granted', false), 'off');
  assert.equal(consentState(analytics, null, false), 'ask');
  assert.equal(consentState(analytics, 'granted', false), 'granted');
  assert.equal(consentState(analytics, 'denied', false), 'denied');
  assert.equal(consentState(analytics, 'something else', false), 'ask');
  assert.equal(consentState(analytics, 'granted', true), 'denied');
});

test('Google Analytics: a yes is a yes to one site, not to the others on the same host', () => {
  // GitHub Pages serves every site of an account from one host, and local storage belongs to the host.
  const analytics = { provider: 'ga4', id: 'G-TEST123' } as const;
  const otherGame = { ...fixtureGame, site: { ...fixtureGame.site, basePath: '/another/' } };
  const host = new Map<string, string>();
  const storage = {
    getItem: (key: string) => host.get(key) ?? null,
    setItem: (key: string, value: string) => void host.set(key, value),
  };
  storeConsent(fixtureGame, 'granted', storage);
  assert.equal(readConsent(fixtureGame, storage), 'granted');
  assert.equal(readConsent(otherGame, storage), null);
  assert.equal(consentState(analytics, readConsent(otherGame, storage), false), 'ask', 'the other site asks for itself');
  storeConsent(otherGame, 'denied', storage);
  assert.equal(readConsent(fixtureGame, storage), 'granted', 'a no there is no answer here');
  assert.deepEqual([...host.keys()].sort(), [
    'kit:/another/:consent',
    'kit:/another/:consent-date',
    'kit:/fixture/:consent',
    'kit:/fixture/:consent-date',
  ]);
  // An answer under the name that kit 0.1.0 used, with no site in it, is nobody's.
  host.clear();
  host.set('kit:consent', 'granted');
  assert.equal(consentState(analytics, readConsent(fixtureGame, storage), false), 'ask');
});

test('Google Analytics: without storage the answer is asked for again, and nothing breaks', () => {
  const broken = {
    getItem(): string | null {
      throw new Error('storage is off');
    },
    setItem(): void {
      throw new Error('storage is off');
    },
  };
  storeConsent(fixtureGame, 'granted', broken);
  assert.equal(readConsent(fixtureGame, broken), null);
  storeConsent(fixtureGame, 'granted', null);
  assert.equal(readConsent(fixtureGame, null), null);
});

// ---- what Google Analytics may learn of an address

const counting: AnyGame = { ...fixtureGame, analytics: { provider: 'ga4', id: 'G-TEST123' } };

/**
 * What Google's tag does on a page to learn of every address, played after the store has started:
 * it wraps the two methods that change the address, and listens for Back, Forward, a link to a place
 * in the page and a page shown again. `seen` is every address it was shown.
 */
function listening(fake: ReturnType<typeof fakeWindow>) {
  const seen: string[] = [];
  const history = fake.win.history as unknown as Record<string, (...args: unknown[]) => void>;
  for (const name of ['pushState', 'replaceState']) {
    const original = history[name]!;
    history[name] = function (this: unknown, ...args: unknown[]) {
      original.apply(this, args);
      seen.push(`${name} ${fake.url()}`);
    };
  }
  for (const name of ['popstate', 'hashchange', 'pageshow']) fake.win.addEventListener(name, () => seen.push(`${name} ${fake.url()}`));
  return seen;
}

test('Google Analytics is told the address without the view; what else the address held on arrival is passed on', () => {
  const fake = fakeWindow('/fixture/card/hammer/?utm_source=a%20b&find=ham&kind=tool&sort=size');
  const store = createStore(counting, fake.win);
  // Scheme, host name and path, as the tag puts an address together itself: no port.
  assert.equal(store.counted(), 'https://example.org/fixture/card/hammer/?utm_source=a%20b');
  // The store writes its own addresses without the mark; Google Analytics still learns where the visit came from.
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, q: 'drum' });
  assert.equal(fake.url(), '/fixture/?find=drum');
  assert.equal(store.counted(), 'https://example.org/fixture/?utm_source=a%20b');
  // The old name of the search text is the view as well, and so is the section of a game that has them.
  assert.equal(createStore(counting, fakeWindow('/fixture/?q=ham').win).counted(), 'https://example.org/fixture/');
  // A game that remembers the section rewrites the address of its door: the mark is gone from the
  // address bar, as before, and is told to Google Analytics all the same.
  const door = arrive('/fixture/?from=newsletter');
  const remembered = sectioned(door.win, { ...remembering, analytics: counting.analytics });
  assert.equal(door.url(), '/fixture/?shelf=toy');
  assert.equal(remembered.counted(), 'https://example.org/fixture/?from=newsletter');
  assert.equal(sectioned(arrive('/fixture/?shelf=tool&tag=loud').win, { ...sectionedGame, analytics: counting.analytics }).counted(), 'https://example.org/fixture/');
});

test("in a game with Google Analytics the address changes by the browser's own methods: what wraps them afterwards hears nothing", () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(counting, fake.win);
  const seen = listening(fake);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  store.type({ ...store.get().view, q: 'ball' });
  fake.runTimers();
  store.openCard('rubber-ball');
  store.go({ name: 'card', slug: 'drum' }, store.get().view, 'replace');
  assert.equal(fake.url(), '/fixture/card/drum/?find=ball&kind=toy');
  assert.equal(fake.length(), 3, 'the entries are the same as ever');
  assert.deepEqual(seen, []);
  // What is in `history.state` is as before: the name of the entry, and that a card was opened from the list.
  assert.equal(typeof (fake.win.history.state as { kitEntry?: string }).kitEntry, 'string');
  assert.equal((fake.win.history.state as { kitOpened?: boolean }).kitOpened, true);
  // The wrap does hear a change that goes through it.
  fake.win.history.replaceState(fake.win.history.state, '', '/fixture/?seen=yes');
  assert.deepEqual(seen, ['replaceState /fixture/?seen=yes']);
});

test('a game without Google Analytics calls the history as before: a wrap of the site hears every change', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  const seen = listening(fake);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  store.type({ ...store.get().view, q: 'ball' });
  fake.runTimers();
  fake.win.history.back();
  fake.followFragment(40);
  fake.comeBack();
  fake.runTimers();
  assert.deepEqual(seen, [
    'pushState /fixture/?kind=toy',
    'replaceState /fixture/?find=ball&kind=toy',
    'popstate /fixture/',
    // A link to a place in the page: the browser adds the entry, and the store, which hears of it first, gives it its name.
    'replaceState /fixture/',
    'popstate /fixture/',
    'hashchange /fixture/',
    'pageshow /fixture/',
  ]);
});

test('in a game with Google Analytics Back, Forward and a link to a place in the page stop at the store', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(counting, fake.win);
  const seen = listening(fake);
  let calls = 0;
  store.subscribe(() => calls++);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  fake.scroll(300);
  fake.win.history.back();
  assert.deepEqual(store.get().view, EMPTY_VIEW, 'the store follows as ever');
  fake.win.history.forward();
  assert.deepEqual(store.get().view.chips, { kind: ['toy'] });
  assert.equal(calls, 3);
  assert.equal(store.settle(), true, 'and the place on the page is found');
  assert.equal(fake.win.scrollY, 300);
  fake.followFragment(40);
  assert.equal(fake.length(), 3);
  assert.deepEqual(seen, []);
  // A script that listens in the capturing phase hears no more than one that does not: the store's
  // own listeners are of that phase, and were there first.
  const early: string[] = [];
  for (const name of ['popstate', 'hashchange']) fake.win.addEventListener(name, () => early.push(name), true);
  fake.win.history.back();
  fake.followFragment(40);
  assert.deepEqual(early, []);
  assert.deepEqual(seen, []);
});

test('a page shown again from the back/forward cache has the address without the view while the tag looks, and the view right after', () => {
  const fake = fakeWindow('/fixture/?from=a&find=ham&kind=tool');
  const store = createStore(counting, fake.win);
  const seen = listening(fake);
  // A script that looks in the capturing phase is shown the same: the store's listener is of that phase, and was there first.
  const early: string[] = [];
  fake.win.addEventListener('pageshow', () => early.push(fake.url()), true);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, q: 'drum', chips: { kind: ['toy'] } });
  const state = fake.win.history.state;
  fake.comeBack();
  // The event is shown, not stopped: the tag reports the return, with an address that says nothing.
  assert.deepEqual(seen, ['pageshow /fixture/']);
  assert.deepEqual(early, ['/fixture/']);
  assert.equal(fake.url(), '/fixture/');
  fake.runTimers();
  assert.equal(fake.url(), '/fixture/?find=drum&kind=toy', 'the view is back in the address');
  assert.equal(fake.win.history.state, state, 'in the same entry, with what it held');
  assert.equal(fake.length(), 2);
  assert.deepEqual(store.get().view.chips, { kind: ['toy'] }, 'the store was never told otherwise');
  // What is not the kit's stays through it, letter for letter.
  fake.win.history.back();
  fake.comeBack();
  assert.equal(fake.url(), '/fixture/?from=a');
  fake.runTimers();
  assert.equal(fake.url(), '/fixture/?from=a&find=ham&kind=tool');
  // The first showing of a page is no return, and an address without a view needs no change.
  fake.show();
  assert.equal(fake.url(), '/fixture/?from=a&find=ham&kind=tool');
  store.go({ name: 'grid' }, EMPTY_VIEW);
  const quiet = seen.length;
  fake.comeBack();
  fake.runTimers();
  assert.equal(fake.url(), '/fixture/');
  assert.deepEqual(seen.slice(quiet), ['pageshow /fixture/']);
});

for (const how of ['throws', 'drops'] as const) {
  test(`a page shown again while the browser refuses to change the address is not shown to the tag (${how})`, () => {
    const fake = fakeWindow('/fixture/?kind=tool');
    createStore(counting, fake.win);
    const seen = listening(fake);
    fake.refuse(how);
    fake.comeBack();
    fake.runTimers();
    assert.deepEqual(seen, []);
    assert.equal(fake.url(), '/fixture/?kind=tool');
    // Once the browser allows it again, a return is shown as above.
    fake.refuse(null);
    fake.comeBack();
    assert.deepEqual(seen, ['pageshow /fixture/']);
    // And when it refuses to put the view back, nothing breaks: the next step writes it.
    fake.refuse(how);
    fake.runTimers();
    assert.equal(fake.url(), '/fixture/');
  });
}

// ---- the language of the page

/** A visitor arrives: a new tab, with the host's storage (none for a browser that gives none) and the languages the browser asks for. */
function visit(url: string, asks: readonly string[] = ['en'], local: Map<string, string> | null = new Map()) {
  return fakeWindow(url, { entries: [{ url, state: null }], at: 0, storage: new Map(), ...(local ? { local } : {}), asks });
}
const LANGUAGE_KEY = 'kit:/fixture/:language';
const spokenCounting: AnyGame = { ...spokenGame, analytics: { provider: 'ga4', id: 'G-TEST123' } };

test('an address is read in the language it names, with a search text and no language in the first, else in the visitor\'s own', () => {
  // 1. `lang`: that language, whatever the visitor picked before and whatever the browser asks for.
  const kept = new Map([[LANGUAGE_KEY, 'qaa']]);
  const named = createStore(spokenGame, visit('/fixture/?lang=qab', ['qaa'], kept).win);
  assert.equal(named.language(), 'qab');
  assert.equal(named.languageCame(), 'address');
  assert.equal(kept.get(LANGUAGE_KEY), 'qaa', "a link's language never changes what the visitor picked");
  // 2. A search text and no `lang`: the first language. The link was made where the words were English.
  const searched = createStore(spokenGame, visit('/fixture/?find=drum', ['qaa'], new Map([[LANGUAGE_KEY, 'qab']])).win);
  assert.equal(searched.language(), 'en');
  assert.equal(searched.languageCame(), 'first');
  assert.equal(createStore(spokenGame, visit('/fixture/?q=drum', ['qaa']).win).language(), 'en', 'under its old name too');
  // 3. Neither: what the visitor picked,
  const own = createStore(spokenGame, visit('/fixture/?kind=toy', ['en'], new Map([[LANGUAGE_KEY, 'qab']])).win);
  assert.equal(own.language(), 'qab');
  assert.equal(own.languageCame(), 'choice');
  // else the browser's, for a language the site begins a visit in,
  const asked = createStore(spokenGame, visit('/fixture/', ['qaa-QM', 'en']).win);
  assert.equal(asked.language(), 'qaa');
  assert.equal(asked.languageCame(), 'browser');
  // and not for one it does not: the page is in the first language, and the store says what the browser asked for.
  const offered = createStore(spokenGame, visit('/fixture/', ['qab', 'en']).win);
  assert.equal(offered.language(), 'en');
  assert.equal(offered.languageCame(), 'first');
  assert.equal(offered.browserLanguage(), 'qab');
  // A language the game does not have is no language of the address.
  const unknown = visit('/fixture/?lang=xx&kind=toy');
  assert.equal(createStore(spokenGame, unknown.win).language(), 'en');
  assert.equal(unknown.url(), '/fixture/?lang=xx&kind=toy', 'and the address is left as it came');
});

test('the store says whether the visitor has picked a language: kept from an earlier visit, picked in this page load, or carried by the address', () => {
  // A first visit: nothing picked, whatever the browser asks for and whatever the address names.
  for (const [url, asks] of [['/fixture/', ['qaa']], ['/fixture/', ['qab', 'en']], ['/fixture/', ['en']], ['/fixture/?lang=qab', ['qaa']], ['/fixture/?find=drum', ['qaa']]] as const) {
    assert.equal(createStore(spokenGame, visit(url, asks).win).languageChosen(), false, `${url} ${asks.join()}`);
  }
  // A pick that was kept is one on every address: the list, a link in another language, a link with a search text.
  for (const url of ['/fixture/', '/fixture/?lang=qab', '/fixture/?find=drum']) {
    assert.equal(createStore(spokenGame, visit(url, ['qaa'], new Map([[LANGUAGE_KEY, 'qab']])).win).languageChosen(), true, url);
  }
  // The first language is a pick like any other.
  assert.equal(createStore(spokenGame, visit('/fixture/', ['qaa'], new Map([[LANGUAGE_KEY, 'en']])).win).languageChosen(), true);
  // Picked in this page load: the language the visit began in ("Keep"), the first, or another.
  for (const pick of ['qaa', 'en', 'qab']) {
    const store = createStore(spokenGame, visit('/fixture/', ['qaa']).win);
    const told: boolean[] = [];
    store.subscribe(() => told.push(store.languageChosen()));
    store.setLanguage(pick);
    assert.equal(store.languageChosen(), true, pick);
    assert.deepEqual(told, [true], 'and whoever listens is told');
  }
  // While the question about Google Analytics stands nothing is kept: a pick is one for this page load,
  const asking = visit('/fixture/', ['qab', 'en']);
  const unanswered = createStore(spokenCounting, asking.win);
  assert.equal(unanswered.languageChosen(), false);
  unanswered.setLanguage('qab');
  assert.equal(unanswered.languageChosen(), true);
  assert.equal(asking.win.localStorage.getItem(LANGUAGE_KEY), null);
  assert.equal(asking.url(), '/fixture/?lang=qab');
  // and after a reload where the address carries it. The first language is carried by no address: its pick is asked again.
  assert.equal(createStore(spokenCounting, fakeWindow('/fixture/?lang=qab', { entries: [{ url: '/fixture/?lang=qab', state: { kitPicked: 'qab' } }], at: 0, storage: new Map(), local: new Map(), asks: ['qab', 'en'] }).win).languageChosen(), true);
  assert.equal(createStore(spokenCounting, visit('/fixture/', ['qab', 'en']).win).languageChosen(), false);
  // A pick kept before the question was asked again is read once the question is answered.
  const again = visit('/fixture/', ['qab', 'en'], new Map([[LANGUAGE_KEY, 'qaa']]));
  const waiting = createStore(spokenCounting, again.win);
  assert.equal(waiting.languageChosen(), false);
  again.win.localStorage.setItem('kit:/fixture/:consent', 'denied');
  waiting.answered();
  assert.equal(waiting.languageChosen(), true);
  assert.equal(waiting.language(), 'qaa');
});

test('a game in one language reads no language, writes none, and leaves an address that names one alone', () => {
  const fake = visit('/fixture/?lang=en&kind=toy', ['qaa']);
  const store = createStore(fixtureGame, fake.win);
  assert.equal(store.language(), 'en');
  assert.equal(store.get().view.lang, undefined);
  assert.equal(fake.url(), '/fixture/?lang=en&kind=toy');
  store.setLanguage('qaa');
  assert.equal(store.language(), 'en');
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, q: 'drum', lang: 'qaa' });
  assert.equal(fake.url(), '/fixture/?find=drum');
});

test('the address names the language wherever it would be read as another without it, and nowhere else', () => {
  // The visitor's own language, nothing searched: no `lang`.
  const fake = visit('/fixture/', ['en'], new Map([[LANGUAGE_KEY, 'qaa']]));
  const store = createStore(spokenGame, fake.win);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  assert.equal(fake.url(), '/fixture/?kind=toy');
  // A search text would be read in the first language: the address says that it is not.
  store.type({ ...store.get().view, q: 'drum' });
  fake.runTimers();
  assert.equal(fake.url(), '/fixture/?find=drum&kind=toy&lang=qaa');
  assert.equal(store.get().view.lang, 'qaa', 'the view carries it, so every link made from the view says it');
  // A card over that list, and the way back to the plain list.
  store.openCard('hammer');
  assert.equal(fake.url(), '/fixture/card/hammer/?find=drum&kind=toy&lang=qaa');
  store.go({ name: 'grid' }, EMPTY_VIEW);
  assert.equal(fake.url(), '/fixture/');
  assert.deepEqual(store.speak({ ...EMPTY_VIEW, q: 'ball' }), { ...EMPTY_VIEW, q: 'ball', lang: 'qaa' }, 'a link made from nothing asks the store');
  assert.equal(store.speak(EMPTY_VIEW), EMPTY_VIEW, 'and a view that needs no language is handed back as it is');

  // A language that came with the address and is not the visitor's own: every address of the visit says it.
  const guest = visit('/fixture/?lang=qab');
  const linked = createStore(spokenGame, guest.win);
  linked.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  assert.equal(guest.url(), '/fixture/?kind=toy&lang=qab');
  linked.go({ name: 'credits' }, EMPTY_VIEW);
  assert.equal(guest.url(), '/fixture/credits/?lang=qab');
  // And one that says what the address would be read as anyway is taken out of it on arrival.
  const same = visit('/fixture/?lang=qaa&kind=toy', ['en'], new Map([[LANGUAGE_KEY, 'qaa']]));
  createStore(spokenGame, same.win);
  assert.equal(same.url(), '/fixture/?kind=toy');
  // A page the kit does not know keeps its path.
  const lost = visit('/fixture/nowhere/?lang=qaa', ['en'], new Map([[LANGUAGE_KEY, 'qaa']]));
  createStore(spokenGame, lost.win);
  assert.equal(lost.url(), '/fixture/nowhere/');
});

test('a pick is kept in the browser, rewrites the entry it was made in, and holds on Back, Forward and a reload', () => {
  const local = new Map<string, string>();
  const fake = visit('/fixture/', ['en'], local);
  const store = createStore(spokenGame, fake.win);
  let told = 0;
  store.subscribe(() => told++);
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, q: 'drum' });
  store.openCard('hammer');
  assert.equal(fake.length(), 3);
  store.setLanguage('qab');
  assert.equal(store.language(), 'qab');
  assert.equal(store.languageCame(), 'choice');
  assert.equal(local.get(LANGUAGE_KEY), 'qab');
  assert.equal(fake.length(), 3, 'a pick adds no entry: Back does not undo it');
  assert.equal(fake.url(), '/fixture/card/hammer/?find=drum&lang=qab', 'with a search text the address says the language');
  assert.equal(told, 3);
  // Back: the entry was written in English and says nothing of it. The page stays in the language picked,
  // and the entry says so from now on, so that a reload there does not go back to English.
  fake.win.history.back();
  assert.equal(store.language(), 'qab');
  assert.equal(fake.url(), '/fixture/?find=drum&lang=qab');
  fake.win.history.back();
  assert.equal(store.language(), 'qab');
  assert.equal(fake.url(), '/fixture/', 'the plain address is read in the language that was kept');
  fake.win.history.forward();
  assert.equal(fake.url(), '/fixture/?find=drum&lang=qab');
  const again = fake.reload();
  assert.equal(createStore(spokenGame, again.win).language(), 'qab');
  assert.equal(again.url(), '/fixture/?find=drum&lang=qab');
  // English is picked like any other language: it is kept, and "never picked" is another thing.
  const back = createStore(spokenGame, again.win);
  back.setLanguage('en');
  assert.equal(local.get(LANGUAGE_KEY), 'en');
  assert.equal(again.url(), '/fixture/?find=drum');
  // The first language, picked by someone whose browser asks for another, holds on the next visit.
  assert.equal(createStore(spokenGame, visit('/fixture/', ['qaa'], local).win).language(), 'en');
  // A language the game does not have is no pick.
  back.setLanguage('xx');
  assert.equal(back.language(), 'en');
});

test('while the question about Google Analytics stands, a pick rides in the address and nothing is kept; the answer keeps it, either way', () => {
  for (const answer of ['granted', 'denied'] as const) {
    const local = new Map<string, string>();
    // A browser that asks for a language the site begins in: the visit begins in it.
    const fake = visit('/fixture/', ['qaa'], local);
    const store = createStore(spokenCounting, fake.win);
    assert.equal(consentNow(spokenCounting, fake.win), 'ask');
    assert.equal(store.language(), 'qaa');
    // "English": the pick cannot be kept, so the address carries it, and the entry says that it is a pick.
    store.setLanguage('en');
    assert.equal(fake.url(), '/fixture/?lang=en');
    assert.equal(local.has(LANGUAGE_KEY), false, 'nothing is kept before the answer');
    store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
    assert.equal(fake.url(), '/fixture/?kind=toy&lang=en');
    // A reload: still English, from the address.
    const again = fake.reload();
    const reloaded = createStore(spokenCounting, again.win);
    assert.equal(reloaded.language(), 'en');
    assert.equal(reloaded.languageCame(), 'choice', 'the entry knows that the language was picked');
    assert.equal(again.url(), '/fixture/?kind=toy&lang=en');
    // The same language as the browser's, picked ("keep it"): the address says it all the same.
    reloaded.setLanguage('qaa');
    assert.equal(again.url(), '/fixture/?kind=toy&lang=qaa');
    assert.equal(createStore(spokenCounting, again.reload().win).languageCame(), 'choice');
    reloaded.setLanguage('en');
    // The answer, either way: the pick is kept and the address goes plain.
    storeConsent(spokenCounting, answer, again.win.localStorage);
    reloaded.answered();
    assert.equal(local.get(LANGUAGE_KEY), 'en');
    assert.equal(again.url(), '/fixture/?kind=toy');
    assert.equal(reloaded.language(), 'en');
    assert.equal(createStore(spokenCounting, again.reload().win).language(), 'en', 'from the browser now');
    // Answered first, picked after: kept at once, the address stays plain.
    reloaded.setLanguage('qab');
    assert.equal(local.get(LANGUAGE_KEY), 'qab');
    assert.equal(again.url(), '/fixture/?kind=toy');
  }
});

test('before the answer a kept language is not read, and a language that came with a link is no pick', () => {
  // Asked again after some days: what was picked then is in the browser, and is not read while the question stands.
  const local = new Map([[LANGUAGE_KEY, 'qab']]);
  const fake = visit('/fixture/', ['en'], local);
  const store = createStore(spokenCounting, fake.win);
  assert.equal(store.language(), 'en');
  storeConsent(spokenCounting, 'denied', fake.win.localStorage);
  store.answered();
  assert.equal(store.language(), 'qab', 'read once the question is answered');
  assert.equal(store.languageCame(), 'choice');
  assert.equal(fake.url(), '/fixture/');

  // A link with a language, opened before the answer: the page is in it, the address keeps it, and the
  // answer keeps nothing: nobody picked it.
  const other = new Map<string, string>();
  const guest = visit('/fixture/?lang=qab', ['en'], other);
  const linked = createStore(spokenCounting, guest.win);
  assert.equal(linked.languageCame(), 'address');
  storeConsent(spokenCounting, 'granted', guest.win.localStorage);
  linked.answered();
  assert.equal(other.has(LANGUAGE_KEY), false);
  assert.equal(guest.url(), '/fixture/?lang=qab');
  assert.equal(linked.language(), 'qab');

  // A browser that sends Global Privacy Control is never asked: a pick is kept at once.
  const signalled = visit('/fixture/', ['en']);
  (signalled.win.navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl = true;
  const quiet = createStore(spokenCounting, signalled.win);
  quiet.setLanguage('qaa');
  assert.equal(signalled.url(), '/fixture/');
});

test('a browser without storage: the pick lasts as long as the address carries it', () => {
  const fake = visit('/fixture/', ['en'], null);
  const store = createStore(spokenGame, fake.win);
  store.setLanguage('qab');
  assert.equal(fake.url(), '/fixture/?lang=qab');
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  assert.equal(fake.url(), '/fixture/?kind=toy&lang=qab');
  assert.equal(createStore(spokenGame, fake.reload().win).language(), 'qab');
  // Also a pick of the language the browser asks for anyway: the address says that someone picked it.
  const asked = visit('/fixture/', ['qaa'], null);
  const kept = createStore(spokenGame, asked.win);
  assert.equal(kept.languageCame(), 'browser');
  kept.setLanguage('qaa');
  assert.equal(asked.url(), '/fixture/?lang=qaa');
  const again = asked.reload();
  assert.equal(createStore(spokenGame, again.win).languageCame(), 'choice');
  assert.equal(again.url(), '/fixture/?lang=qaa');
});

test("a change of language is not heard by Google's tag: the entry is rewritten by the browser's own method", () => {
  const fake = visit('/fixture/?find=drum', ['en']);
  storeConsent(spokenCounting, 'granted', fake.win.localStorage);
  const store = createStore(spokenCounting, fake.win);
  const seen = listening(fake);
  store.setLanguage('qab');
  assert.equal(fake.url(), '/fixture/?find=drum&lang=qab');
  store.go({ name: 'grid' }, { ...EMPTY_VIEW, chips: { kind: ['toy'] } });
  fake.win.history.back();
  assert.deepEqual(seen, []);
  // What Google Analytics is told is the address without the view, and the language is part of the view.
  assert.equal(store.counted(), 'https://example.org/fixture/');
  assert.equal(createStore(spokenCounting, visit('/fixture/card/hammer/?lang=qab&utm_source=x').win).counted(), 'https://example.org/fixture/card/hammer/?utm_source=x');
});
