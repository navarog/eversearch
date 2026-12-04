import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnyGame } from '../core/define.ts';
import { fixtureCards, fixtureGame, sectionedGame } from '../core/fixture.ts';
import { placeHref } from '../core/url.ts';
import { EMPTY_VIEW, sectionFacts } from '../core/view.ts';
import { consentState, readConsent, storeConsent } from './consent.ts';
import { createStore, rememberSection } from './store.ts';

/** What a tab keeps over a reload: its history and its session storage; and what the browser keeps for every tab. */
interface FakeTab {
  entries: { url: string; state: unknown }[];
  at: number;
  storage: Map<string, string>;
  /** Local storage: one for the host, whichever tab asks. Left out: a browser that gives none. */
  local?: Map<string, string>;
}

/**
 * Just enough of a browser window: a history stack, session storage, a clock and frames that run when told
 * to, and a page that may hold the list of cards somewhere down from its top.
 */
function fakeWindow(start: string, tab: FakeTab = { entries: [{ url: start, state: null }], at: 0, storage: new Map() }) {
  const entries = tab.entries;
  let at = tab.at;
  const listeners: Record<string, (() => void)[]> = {};
  const timers = new Map<number, () => void>();
  let nextTimer = 1;
  /** What waits for the next frame. */
  let waiting: (() => void)[] = [];
  /** Where the list begins, from the top of the page; null on a page without it. */
  let listTop: number | null = null;
  const location = {
    get pathname() {
      return entries[at]!.url.split('?')[0]!;
    },
    get search() {
      const query = entries[at]!.url.split('?')[1];
      return query ? `?${query}` : '';
    },
  };
  const history = {
    get state() {
      return entries[at]!.state;
    },
    pushState(state: unknown, _title: string, url: string) {
      entries.splice(at + 1);
      entries.push({ url, state });
      at++;
    },
    replaceState(state: unknown, _title: string, url?: string) {
      entries[at] = { url: url ?? entries[at]!.url, state };
    },
    back() {
      if (at > 0) at--;
      listeners.popstate?.forEach((listener) => listener());
    },
    forward() {
      if (at < entries.length - 1) at++;
      listeners.popstate?.forEach((listener) => listener());
    },
  };
  const document = {
    visibilityState: 'visible',
    readyState: 'complete',
    fonts: { status: 'loaded' },
    addEventListener(type: string, listener: () => void) {
      (listeners[`document ${type}`] ??= []).push(listener);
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
    scrollTo(_x: number, y: number) {
      win.scrollY = y;
    },
    requestAnimationFrame(callback: () => void) {
      waiting.push(callback);
      return 0;
    },
    addEventListener(type: string, listener: () => void) {
      (listeners[type] ??= []).push(listener);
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
    /** The page shows the list, beginning this far down from its top. */
    list(top: number) {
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
      listeners.pagehide?.forEach((listener) => listener());
      return fakeWindow(start, { entries, at, storage: tab.storage, local: tab.local });
    },
    /** The visitor follows a link to a place in this page: the browser adds an entry, says so, then moves the page. */
    followFragment(y: number) {
      history.pushState(null, '', entries[at]!.url);
      listeners.popstate?.forEach((listener) => listener());
      win.scrollY = y;
    },
    /** The visitor goes on to another page in this tab (another site, say): this one is told that it is left. */
    leavePage() {
      listeners.pagehide?.forEach((listener) => listener());
    },
    /** The visitor switches to another tab or app. */
    hide() {
      document.visibilityState = 'hidden';
      listeners['document visibilitychange']?.forEach((listener) => listener());
    },
    /** The browser drops the hidden tab from memory, and loads it again when the visitor returns. */
    dropAndReturn() {
      return fakeWindow(start, { entries, at, storage: tab.storage, local: tab.local });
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
  assert.equal(fake.url(), '/fixture/?q=ham');
  assert.equal(fake.length(), 1);
});

test('a pending word is written before the next history entry', () => {
  const fake = fakeWindow('/fixture/');
  const store = createStore(fixtureGame, fake.win);
  store.type({ ...EMPTY_VIEW, q: 'ham' });
  store.openCard('hammer');
  assert.equal(fake.url(), '/fixture/card/hammer/?q=ham');
  fake.win.history.back();
  assert.equal(fake.url(), '/fixture/?q=ham', 'Back returns to the search, not to an empty box');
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
    ['/fixture/?q=ball&rare=1', '/fixture/?shelf=toy&q=ball&rare=1'],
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
  assert.equal(link.url(), '/fixture/?shelf=toy&q=ball');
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

test('visit counting: off without a config, never before a yes, never against the privacy signal', () => {
  const analytics = { provider: 'ga4', id: 'G-TEST123' } as const;
  assert.equal(consentState(null, 'granted', false), 'off');
  assert.equal(consentState(analytics, null, false), 'ask');
  assert.equal(consentState(analytics, 'granted', false), 'granted');
  assert.equal(consentState(analytics, 'denied', false), 'denied');
  assert.equal(consentState(analytics, 'something else', false), 'ask');
  assert.equal(consentState(analytics, 'granted', true), 'denied');
});

test('visit counting: a yes is a yes to one site, not to the others on the same host', () => {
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

test('visit counting: without storage the answer is asked for again, and nothing breaks', () => {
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
