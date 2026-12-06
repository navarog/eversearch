import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AnalyticsConfig, OldAnswer } from '../core/define.ts';
import { fixtureGame } from '../core/fixture.ts';
import { analyticsCookies, consentNow, consentState, keptConsent, loadAnalytics, stopAnalytics, storeConsent } from './consent.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-04T10:00:00Z');
const analytics: AnalyticsConfig = { provider: 'ga4', id: 'G-TEST123' };

/** The storage of a host, as a browser gives it. */
function hostStorage(start: Record<string, string> = {}) {
  const kept = new Map(Object.entries(start));
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

/** Just enough of a window for the tag: a place for Google's switch and a head to put the script in. */
function fakeWindow() {
  const scripts: { src: string; async: boolean }[] = [];
  const win = {
    document: {
      createElement: () => ({ src: '', async: false }),
      head: { append: (script: { src: string; async: boolean }) => void scripts.push(script) },
    },
  };
  return { win: win as unknown as Window, flags: win as unknown as Record<string, unknown>, scripts };
}

/** A window with cookies: what the page reads back, and every line it wrote. */
function windowWithCookies(hostname: string, cookies: Record<string, string>) {
  const written: string[] = [];
  const win = {
    location: { hostname },
    document: {
      get cookie() {
        return Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; ');
      },
      set cookie(line: string) {
        written.push(line);
      },
    },
  };
  return { win: win as unknown as Window, written };
}

test("a no deletes the cookies that Google Analytics left: the site's own, and the shared one when no other site of the host has one", () => {
  // This site's cookie, and the one every counting site of the host shares.
  assert.deepEqual(analyticsCookies(['theme', '_ga', '_ga_TEST123', 'other'], analytics), ['_ga', '_ga_TEST123']);
  // Another site of the host counts as well: `_ga` is not this site's to delete, nor is the other's own.
  assert.deepEqual(analyticsCookies(['_ga', '_ga_TEST123', '_ga_OTHER456'], analytics), ['_ga_TEST123']);
  assert.deepEqual(analyticsCookies(['_ga', '_ga_OTHER456', '_gat'], analytics), []);
  assert.deepEqual(analyticsCookies([''], analytics), []);

  // Each is deleted on the path of the whole host, for the host and for every domain above it.
  const { win, written } = windowWithCookies('cards.example.org', { theme: 'dark', _ga: 'GA1.1.1.2', _ga_TEST123: 'GS1.1.3' });
  stopAnalytics(analytics, win);
  const gone = (name: string, domain: string) => `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
  const everywhere = ['', '; domain=cards.example.org', '; domain=.cards.example.org', '; domain=example.org', '; domain=.example.org'];
  assert.deepEqual(written, [...everywhere.map((domain) => gone('_ga', domain)), ...everywhere.map((domain) => gone('_ga_TEST123', domain))]);
  assert.equal((win as unknown as Record<string, unknown>)['ga-disable-G-TEST123'], true, 'and the switch is set as before');

  // Nothing of Google Analytics in the browser: nothing is written. A browser without cookies is no error.
  const none = windowWithCookies('example.org', { theme: 'dark' });
  stopAnalytics(analytics, none.win);
  assert.deepEqual(none.written, []);
  const { win: bare, flags } = fakeWindow();
  stopAnalytics(analytics, bare);
  assert.equal(flags['ga-disable-G-TEST123'], true);
});

test('a yes after a no in the same visit counts from then on: the switch a no set is taken off', () => {
  const { win, flags, scripts } = fakeWindow();
  stopAnalytics(analytics, win);
  assert.equal(flags['ga-disable-G-TEST123'], true, 'a no sets the switch that stops the tag on this page');
  loadAnalytics(analytics, win);
  assert.equal(flags['ga-disable-G-TEST123'], false, 'a yes takes it off again');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0]!.src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST123');

  // And round again: the tag is loaded once, the switch follows the last answer.
  stopAnalytics(analytics, win);
  assert.equal(flags['ga-disable-G-TEST123'], true);
  loadAnalytics(analytics, win);
  assert.equal(flags['ga-disable-G-TEST123'], false);
  assert.equal(scripts.length, 1, 'the tag is not loaded a second time');
});

test('the tag is told the address of the page with its first command, before its script is asked for', () => {
  const { win, flags, scripts } = fakeWindow();
  loadAnalytics(analytics, win, 'https://example.org/fixture/?utm_source=a');
  const commands = (flags.dataLayer as ArrayLike<unknown>[]).map((args) => Array.from(args));
  assert.equal(commands[0]![0], 'js');
  assert.deepEqual(commands.slice(1), [['config', 'G-TEST123', { page_location: 'https://example.org/fixture/?utm_source=a' }]]);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0]!.src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST123', 'the request for the tag names the id and nothing else');
  // Told no address, the tag is configured as before and reads the address bar itself.
  const bare = fakeWindow();
  loadAnalytics(analytics, bare.win);
  assert.deepEqual(
    (bare.flags.dataLayer as ArrayLike<unknown>[]).map((args) => Array.from(args)).slice(1),
    [['config', 'G-TEST123']],
  );
});

test('the day of the answer is kept beside it, under the base path', () => {
  const storage = hostStorage();
  storeConsent(fixtureGame, 'denied', storage, NOW);
  assert.deepEqual([...storage.kept], [
    ['kit:/fixture/:consent', 'denied'],
    ['kit:/fixture/:consent-date', '2026-12-04T10:00:00.000Z'],
  ]);
  assert.deepEqual(keptConsent(fixtureGame, storage, NOW + 3 * DAY), { answer: 'denied', daysAgo: 3 });
});

test('ask again after the days the game names; without the setting an answer holds', () => {
  const again: AnalyticsConfig = { ...analytics, askAgainAfterDays: 180 };
  assert.equal(consentState(again, 'granted', false, 179.9), 'granted');
  assert.equal(consentState(again, 'granted', false, 180), 'ask', 'an old yes is no yes: nothing is counted until a new answer');
  assert.equal(consentState(again, 'denied', false, 400), 'ask');
  assert.equal(consentState(again, null, false, 0), 'ask');
  assert.equal(consentState(again, 'granted', true, 1), 'denied', 'the privacy signal still decides');
  assert.equal(consentState(analytics, 'granted', false, 4000), 'granted');
  assert.equal(consentState(null, 'granted', false, 4000), 'off');

  // From the storage: an answer given 181 days ago is asked for again, and the new answer starts the days anew.
  const game = { ...fixtureGame, analytics: again };
  const storage = hostStorage();
  storeConsent(game, 'granted', storage, NOW - 181 * DAY);
  const old = keptConsent(game, storage, NOW);
  assert.equal(consentState(again, old.answer, false, old.daysAgo), 'ask');
  storeConsent(game, 'denied', storage, NOW);
  const fresh = keptConsent(game, storage, NOW + DAY);
  assert.equal(consentState(again, fresh.answer, false, fresh.daysAgo), 'denied');
});

test('an answer kept without its day counts from the day it is read', () => {
  // What kit 0.2.0 kept, and what a test that sets the answer ahead writes.
  const storage = hostStorage({ 'kit:/fixture/:consent': 'granted' });
  assert.deepEqual(keptConsent(fixtureGame, storage, NOW), { answer: 'granted', daysAgo: 0 });
  assert.equal(storage.kept.get('kit:/fixture/:consent-date'), '2026-12-04T10:00:00.000Z');
  assert.deepEqual(keptConsent(fixtureGame, storage, NOW + 10 * DAY), { answer: 'granted', daysAgo: 10 });
});

test('an answer the site kept before the kit is carried over once, with its day', () => {
  // The site's own reader: it knows the old name and the old shape, and tidies up after itself.
  const calls: string[] = [];
  const oldAnswer = (storage: Pick<Storage, 'getItem' | 'removeItem'>): OldAnswer | null => {
    calls.push('read');
    const raw = storage.getItem('old-site.choice');
    storage.removeItem('old-site.choice');
    if (raw === null) return null;
    const saved = JSON.parse(raw) as { choice: 'granted' | 'denied'; date: string };
    return { answer: saved.choice, at: Date.parse(saved.date) };
  };
  const game = { ...fixtureGame, analytics: { ...analytics, askAgainAfterDays: 180, oldAnswer } };

  const storage = hostStorage({ 'old-site.choice': JSON.stringify({ choice: 'denied', date: '2026-11-04T10:00:00Z' }) });
  assert.deepEqual(keptConsent(game, storage, NOW), { answer: 'denied', daysAgo: 30 });
  assert.deepEqual([...storage.kept], [
    ['kit:/fixture/:consent', 'denied'],
    ['kit:/fixture/:consent-date', '2026-11-04T10:00:00.000Z'],
  ]);
  // From now on the kit has its own answer and does not ask the site's reader again.
  keptConsent(game, storage, NOW + DAY);
  assert.deepEqual(calls, ['read']);

  // An old answer past its days is carried over all the same, and asked for again: it is not looked for a second time.
  const stale = hostStorage({ 'old-site.choice': JSON.stringify({ choice: 'granted', date: '2026-01-01T00:00:00Z' }) });
  const carried = keptConsent(game, stale, NOW);
  assert.equal(consentState(game.analytics, carried.answer, false, carried.daysAgo), 'ask');
  assert.equal(stale.kept.get('kit:/fixture/:consent'), 'granted');

  // No day with the old answer: it counts from the day it is carried over. Nothing kept: the question is asked.
  const undated = { ...fixtureGame, analytics: { ...analytics, oldAnswer: () => ({ answer: 'granted' as const }) } };
  assert.deepEqual(keptConsent(undated, hostStorage(), NOW), { answer: 'granted', daysAgo: 0 });
  assert.deepEqual(keptConsent(game, hostStorage(), NOW), { answer: null, daysAgo: 0 });
});

test('a reader of old answers that fails, or gives something else, leaves the question to be asked', () => {
  const broken = { ...fixtureGame, analytics: { ...analytics, oldAnswer: (): OldAnswer | null => { throw new Error('not JSON'); } } };
  assert.deepEqual(keptConsent(broken, hostStorage(), NOW), { answer: null, daysAgo: 0 });
  const odd = { ...fixtureGame, analytics: { ...analytics, oldAnswer: () => ({ answer: 'maybe' }) as unknown as OldAnswer } };
  const storage = hostStorage();
  assert.deepEqual(keptConsent(odd, storage, NOW), { answer: null, daysAgo: 0 });
  assert.equal(storage.kept.size, 0, 'nothing is kept that the visitor did not say');
  assert.deepEqual(keptConsent(fixtureGame, null, NOW), { answer: null, daysAgo: 0 }, 'no storage at all');
});

test('the question as it stands in a browser: off, to be answered, answered; never asked of a browser that sends the signal', () => {
  const counting = { ...fixtureGame, analytics };
  const browser = (storage: ReturnType<typeof hostStorage> | null, signal = false) =>
    ({
      get localStorage() {
        if (!storage) throw new Error('no storage in this browser');
        return storage;
      },
      navigator: { globalPrivacyControl: signal },
    }) as unknown as Window;
  assert.equal(consentNow(fixtureGame, browser(hostStorage())), 'off');
  const storage = hostStorage();
  assert.equal(consentNow(counting, browser(storage)), 'ask');
  storeConsent(counting, 'denied', storage);
  assert.equal(consentNow(counting, browser(storage)), 'denied');
  storeConsent(counting, 'granted', storage);
  assert.equal(consentNow(counting, browser(storage)), 'granted');
  assert.equal(consentNow(counting, browser(storage, true)), 'denied');
  assert.equal(consentNow(counting, browser(hostStorage(), true)), 'denied');
  // No storage: nothing was answered that the browser knows of.
  assert.equal(consentNow(counting, browser(null)), 'ask');
  // An answer older than the game allows is no answer.
  const old = hostStorage();
  storeConsent(counting, 'granted', old, Date.now() - 200 * DAY);
  assert.equal(consentNow({ ...fixtureGame, analytics: { ...analytics, askAgainAfterDays: 180 } }, browser(old)), 'ask');
});
