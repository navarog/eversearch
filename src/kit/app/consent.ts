/**
 * Google Analytics is off unless a game switches it on, and even then nothing
 * is loaded or sent before the visitor agrees. The answer is remembered for
 * this site alone (sites on one host share its storage: core/storage.ts),
 * with the day it was given; a browser that sends the Global Privacy Control
 * signal is taken as "no" without asking.
 */
import type { AnalyticsConfig, AnyGame } from '../core/define.ts';
import { siteKey } from '../core/storage.ts';

export type Consent = 'granted' | 'denied';
type AnswerStorage = Pick<Storage, 'getItem' | 'setItem'>;

const DAY = 24 * 60 * 60 * 1000;

/**
 * What to do on arrival, from the config, the stored answer, the browser's
 * signal and how many days ago the answer was given.
 */
export function consentState(
  analytics: AnalyticsConfig | null,
  stored: string | null,
  globalPrivacyControl: boolean,
  daysAgo = 0,
): 'off' | 'ask' | 'granted' | 'denied' {
  if (!analytics) return 'off';
  if (globalPrivacyControl) return 'denied';
  if (stored !== 'granted' && stored !== 'denied') return 'ask';
  // An answer older than the game allows is asked for again. Until then it is no "yes".
  if (analytics.askAgainAfterDays !== undefined && daysAgo >= analytics.askAgainAfterDays) return 'ask';
  return stored;
}

/** The browser's storage for this host, or none (private mode, storage switched off). */
function hostStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** The answer given to this site. One given to another site on the same host is not read. */
export function readConsent(game: Pick<AnyGame, 'site'>, storage: AnswerStorage | null = hostStorage()): string | null {
  try {
    return storage?.getItem(siteKey(game, 'consent')) ?? null;
  } catch {
    return null;
  }
}

/** Keeps the answer, and the day it was given beside it. */
export function storeConsent(
  game: Pick<AnyGame, 'site'>,
  answer: Consent,
  storage: AnswerStorage | null = hostStorage(),
  at: number = Date.now(),
): void {
  try {
    storage?.setItem(siteKey(game, 'consent'), answer);
    storage?.setItem(siteKey(game, 'consent-date'), new Date(at).toISOString());
  } catch {
    // Private mode: the answer lasts for this visit only.
  }
}

const NO_ANSWER = { answer: null, daysAgo: 0 } as const;

/**
 * The answer kept for this site and how many days ago it was given.
 *
 * Where the kit has none, the game may know of one the site kept before it
 * moved onto the kit (`analytics.oldAnswer`): that one is kept under the kit's
 * names from then on, with its day, and is not looked for again. An answer
 * without a day (an older kit kept none) counts from today.
 */
export function keptConsent(
  game: Pick<AnyGame, 'site' | 'analytics'>,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = hostStorage(),
  now: number = Date.now(),
): { readonly answer: string | null; readonly daysAgo: number } {
  if (!storage) return NO_ANSWER;
  try {
    const answer = storage.getItem(siteKey(game, 'consent'));
    if (answer === null) {
      const old = game.analytics?.oldAnswer?.(storage) ?? null;
      if (old?.answer !== 'granted' && old?.answer !== 'denied') return NO_ANSWER;
      // A day that cannot be (none, or one still to come) is today.
      const at = typeof old.at === 'number' && old.at <= now ? old.at : now;
      storeConsent(game, old.answer, storage, at);
      return { answer: old.answer, daysAgo: (now - at) / DAY };
    }
    const at = Date.parse(storage.getItem(siteKey(game, 'consent-date')) ?? '');
    if (Number.isNaN(at)) {
      storage.setItem(siteKey(game, 'consent-date'), new Date(now).toISOString());
      return { answer, daysAgo: 0 };
    }
    return { answer, daysAgo: Math.max(0, (now - at) / DAY) };
  } catch {
    return NO_ANSWER; // no storage, or the game's reader failed: the question is asked
  }
}

/**
 * The question as it stands in this browser at this moment: not asked at all (a game that counts
 * nothing), still to be answered, or answered one way or the other.
 */
export function consentNow(game: Pick<AnyGame, 'site' | 'analytics'>, win: Window = window): 'off' | 'ask' | 'granted' | 'denied' {
  if (!game.analytics) return 'off';
  let storage: Storage | null = null;
  try {
    storage = win.localStorage;
  } catch {
    // no storage: nothing was answered that this browser knows of
  }
  const kept = keptConsent(game, storage);
  const signal = (win as { navigator?: { globalPrivacyControl?: boolean } }).navigator?.globalPrivacyControl === true;
  return consentState(game.analytics, kept.answer, signal, kept.daysAgo);
}

/** Google's own switch for one measurement id: while it is `true` on a page, the tag sends nothing. */
const offSwitch = (analytics: AnalyticsConfig) => `ga-disable-${analytics.id}`;

const loadedIn = new WeakSet<object>();

/**
 * Loads Google Analytics. Called only after the visitor agreed.
 *
 * `address` is the page's address without the view (`counted()` of the store). Told nothing, the tag
 * reads the address bar for every hit it sends, and with it what the visitor searched for and
 * filtered by. Given an address with `config`, once, before it starts, it uses that one for every hit
 * that names none of its own.
 */
export function loadAnalytics(analytics: AnalyticsConfig, win: Window = window, address?: string): void {
  // A "no" earlier in this visit set the switch (stopAnalytics). A "yes" takes it off again:
  // left standing, nothing would be counted until the next page.
  (win as unknown as Record<string, boolean>)[offSwitch(analytics)] = false;
  if (loadedIn.has(win)) return;
  loadedIn.add(win);
  const w = win as unknown as { dataLayer: unknown[] };
  w.dataLayer = w.dataLayer || [];
  // gtag.js only understands the `arguments` object itself, not a copy of it.
  function gtag(..._args: unknown[]) {
    // oxlint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  }
  gtag('js', new Date());
  if (address === undefined) gtag('config', analytics.id);
  else gtag('config', analytics.id, { page_location: address });
  const script = win.document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics.id)}`;
  win.document.head.append(script);
}

/**
 * The names of this site's Google Analytics cookies among `names`. `_ga_<id>` is the site's own.
 * `_ga` is shared by every site of the host with Google Analytics, so it is the site's to delete only
 * when no other site's `_ga_<id>` is left beside it.
 */
export function analyticsCookies(names: readonly string[], analytics: AnalyticsConfig): string[] {
  const own = `_ga_${analytics.id.replace(/^G-/, '')}`;
  const others = names.some((name) => name.startsWith('_ga_') && name !== own);
  return names.filter((name) => name === own || (name === '_ga' && !others));
}

/**
 * After a "no": stops a tag that an earlier "yes" already loaded on this page, and deletes the
 * cookies that Google Analytics left in the browser, on this visit or an earlier one. The tag keeps them
 * for the widest domain it may (the host, or a domain above it), so each is deleted for the host and
 * for every domain above it; the browser ignores the ones the page has no say over.
 */
export function stopAnalytics(analytics: AnalyticsConfig, win: Window = window): void {
  (win as unknown as Record<string, boolean>)[offSwitch(analytics)] = true;
  try {
    const names = win.document.cookie.split(';').map((cookie) => cookie.split('=')[0]!.trim());
    const labels = win.location.hostname.split('.');
    const domains = labels.map((_, at) => labels.slice(at).join('.')).filter((above) => above.includes('.'));
    const where = ['', ...domains.flatMap((above) => [`; domain=${above}`, `; domain=.${above}`])];
    for (const name of analyticsCookies(names, analytics)) {
      for (const domain of where) win.document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  } catch {
    // A browser that keeps no cookies has none to delete.
  }
}
